'use strict';
(() => {
 const CACHE_NAME = 'star-media-v1';
 const CACHE_PREFIX = 'star-media-';
 const blobs = new Map();
 const pending = new Map();
 const revalidated = new Set();
 let cachePromise = null;
 let started = false;
 let running = false;
 let queue = [];
 let doneCount = 0;

 function resolveUrl(url) {
  if (!url) return '';
  try {
   return new URL(url, document.baseURI).href;
  } catch {
   return url;
  }
 }

 function openCache() {
  if (cachePromise) return cachePromise;
  if (typeof caches === 'undefined' || !window.isSecureContext) {
   cachePromise = Promise.resolve(null);
   return cachePromise;
  }
  cachePromise = caches.open(CACHE_NAME).then(cache => {
   caches.keys().then(keys => {
    for (const key of keys) {
     if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
      caches.delete(key).catch(() => {});
     }
    }
   }).catch(() => {});
   return cache;
  }).catch(() => null);
  return cachePromise;
 }

 function headerChanged(cachedHeaders, headHeaders) {
  for (const name of ['etag', 'last-modified', 'content-length']) {
   const a = cachedHeaders.get(name);
   const b = headHeaders.get(name);
   if (a && b) return a !== b;
  }
  return false;
 }

 function revalidateInBackground(abs, cachedRes) {
  if (revalidated.has(abs)) return;
  revalidated.add(abs);
  fetch(abs, {method: 'HEAD', cache: 'no-cache'}).then(headRes => {
   if (!headRes.ok || !headerChanged(cachedRes.headers, headRes.headers)) return;
   return fetch(abs, {cache: 'reload'}).then(async fresh => {
    if (!fresh.ok) return;
    const cache = await openCache();
    if (cache) await cache.put(abs, fresh.clone()).catch(() => {});
    const blob = await fresh.blob();
    if (blob.size > 0) blobs.set(abs, URL.createObjectURL(blob));
   });
  }).catch(() => {});
 }

 function warm(url) {
  const abs = resolveUrl(url);
  if (!abs) return Promise.resolve('');
  if (blobs.has(abs)) return Promise.resolve(blobs.get(abs));
  if (pending.has(abs)) return pending.get(abs);
  const task = (async () => {
   try {
    const cache = await openCache();
    if (cache) {
     const hit = await cache.match(abs).catch(() => null);
     if (hit && hit.ok) {
      const blob = await hit.blob();
      if (blob.size > 0) {
       const objUrl = URL.createObjectURL(blob);
       blobs.set(abs, objUrl);
       revalidateInBackground(abs, hit);
       return objUrl;
      }
     }
    }
    const res = await fetch(abs);
    if (!res.ok) return url;
    if (cache) await cache.put(abs, res.clone()).catch(() => {});
    const blob = await res.blob();
    if (blob.size <= 0) return url;
    const objUrl = URL.createObjectURL(blob);
    blobs.set(abs, objUrl);
    return objUrl;
   } catch {
    return url;
   } finally {
    pending.delete(abs);
   }
  })();
  pending.set(abs, task);
  return task;
 }

 function src(url) {
  const abs = resolveUrl(url);
  return (abs && blobs.get(abs)) || url;
 }

 function has(url) {
  const abs = resolveUrl(url);
  return !!abs && blobs.has(abs);
 }

 function buildQueue() {
  const urls = [];
  const seen = new Set();
  const push = u => {
   if (!u) return;
   const abs = resolveUrl(u);
   if (!abs || seen.has(abs)) return;
   seen.add(abs);
   urls.push(u);
  };

  // 1. Gacha reveal clips (SR / SSR / SSSR)
  if (Array.isArray(window.poolGachaClips)) {
   for (const clip of window.poolGachaClips) push(clip);
  }

  // 2. Ultimate clips for cards currently equipped by students
  if (typeof students !== 'undefined' && Array.isArray(students) && typeof poolCatalog !== 'undefined') {
   for (const s of students) {
    const card = s?.poolEquipped && poolCatalog.get(s.poolEquipped);
    if (card?.clips?.includes('ultimate')) push('./skins/motion/' + card.id + '-ultimate.mp4');
   }
  }

  // 3. All SSSR gacha-chain clips (-gacha.mp4 preferred, else -ultimate.mp4)
  if (typeof poolCatalog !== 'undefined') {
   for (const card of poolCatalog.values()) {
    if (card?.clips?.includes('gacha')) push('./skins/motion/' + card.id + '-gacha.mp4');
    else if (card?.clips?.includes('ultimate')) push('./skins/motion/' + card.id + '-ultimate.mp4');
   }
   // 4. All remaining -ultimate.mp4 clips
   for (const card of poolCatalog.values()) {
    if (card?.clips?.includes('ultimate')) push('./skins/motion/' + card.id + '-ultimate.mp4');
   }
  }

  return urls;
 }

 function shouldSkipAuto() {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
 }

 async function drainQueue() {
  if (running) return;
  running = true;
  try {
   while (queue.length) {
    const next = queue.shift();
    if (!has(next)) await warm(next);
    doneCount++;
   }
  } finally {
   running = false;
  }
 }

 function start() {
  if (shouldSkipAuto()) return;
  started = true;
  const fresh = buildQueue().filter(u => !has(u) && !queue.includes(u));
  if (fresh.length) queue.push(...fresh);
  drainQueue();
 }

 // If a blob URL ever fails to load, transparently fall back to the original source URL.
 document.addEventListener('error', e => {
  const el = e.target;
  if (!el || (el.tagName !== 'VIDEO' && el.tagName !== 'AUDIO')) return;
  const cur = el.getAttribute('src') || '';
  const orig = el.dataset?.source;
  if (!orig || !cur.startsWith('blob:')) return;
  e.stopImmediatePropagation();
  blobs.delete(resolveUrl(orig));
  el.src = orig;
  el.load();
  el.play().catch(() => {});
 }, true);

 window.mediaCache = {
  src,
  warm,
  has,
  start,
  status: () => ({started, running, cached: blobs.size, remaining: queue.length, done: doneCount})
 };

 function scheduleStart() {
  setTimeout(() => {
   if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => start(), {timeout: 2500});
   } else {
    start();
   }
  }, 1200);
 }

 if (document.readyState === 'complete') scheduleStart();
 else window.addEventListener('load', scheduleStart, {once: true});
})();
