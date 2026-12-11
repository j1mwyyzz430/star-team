'use strict';
(() => {
 const toggle = document.getElementById('manage-menu-toggle');
 const menu = document.getElementById('manage-menu');
 const dot = document.getElementById('manage-status-dot');
 const syncMirror = document.getElementById('manage-sync-text');
 const savebar = document.querySelector('.savebar');
 const syncEl = document.getElementById('sync');
 const retryEl = document.getElementById('retry');
 const reloadEl = document.getElementById('reload');
 const studentsGrid = document.getElementById('students');

 let lastTrigger = null;

 function isMotionReduced() {
  if (typeof motionReduced === 'function') return motionReduced();
  return document.documentElement.classList.contains('calm')
   || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 }

 function isOpen() {
  return menu?.dataset.open === 'true';
 }

 function setOpen(open, {restoreFocus = false} = {}) {
  if (!menu || !toggle) return;
  const next = Boolean(open);
  if (next === isOpen()) return;
  if (next) lastTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : toggle;
  menu.dataset.open = String(next);
  menu.setAttribute('aria-hidden', String(!next));
  toggle.setAttribute('aria-expanded', String(next));
  if (!next && restoreFocus) {
   const target = lastTrigger && lastTrigger.isConnected ? lastTrigger : toggle;
   target.focus({preventScroll: true});
  }
 }

 if (toggle && menu) {
  toggle.addEventListener('click', e => {
   e.stopPropagation();
   setOpen(!isOpen());
  });

  // Close menu after triggering modal-opening actions; keep open for quick toggles.
  const modalActionIds = new Set([
   'add-grade', 'manage-class', 'add-student', 'batch-add',
   'delete-students', 'settings', 'help', 'fullscreen'
  ]);
  menu.addEventListener('click', e => {
   const btn = e.target.closest('button');
   if (btn && modalActionIds.has(btn.id)) setOpen(false);
  });

  document.addEventListener('click', e => {
   if (!isOpen()) return;
   if (menu.contains(e.target) || toggle.contains(e.target)) return;
   setOpen(false);
  });

  document.addEventListener('keydown', e => {
   if (e.key === 'Escape' && isOpen()) {
    e.preventDefault();
    setOpen(false, {restoreFocus: true});
   }
  });
 }

 // Mirror sync status into the management menu and surface the alert bar immediately on error/conflict.
 function updateSyncPresentation() {
  if (!syncEl) return;
  const text = (syncEl.textContent || '').trim();
  if (syncMirror) syncMirror.textContent = text || '雲端同步就緒';

  const hasRetry = retryEl ? !retryEl.hidden : false;
  const hasReload = reloadEl ? !reloadEl.hidden : false;
  const isErrorText = /失敗|衝突|未能/.test(text);
  const isBusyText = /正在|尚未|未儲存/.test(text);
  const showAlert = hasRetry || hasReload || isErrorText;

  if (savebar) savebar.dataset.alert = String(showAlert);
  if (dot) dot.dataset.state = showAlert ? 'error' : isBusyText ? 'busy' : 'ok';
 }

 if (syncEl) {
  const observer = new MutationObserver(updateSyncPresentation);
  observer.observe(syncEl, {childList: true, characterData: true, subtree: true});
  if (retryEl) observer.observe(retryEl, {attributes: true, attributeFilter: ['hidden']});
  if (reloadEl) observer.observe(reloadEl, {attributes: true, attributeFilter: ['hidden']});
  updateSyncPresentation();
 }

 // Short-lived golden star-burst canvas effect on +1 star (auto-destroys, leaves artwork center clear).
 function drawFourPointStar(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
   const a = (i * Math.PI) / 4;
   const len = i % 2 === 0 ? r : r * 0.34;
   if (i === 0) ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
   else ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
 }

 function spawnCardStarBurst(card) {
  if (!card || isMotionReduced() || card.classList.contains('absent')) return;
  const rect = card.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;

  card.querySelectorAll('.glass-star-burst').forEach(el => el.remove());
  const canvas = document.createElement('canvas');
  canvas.className = 'glass-star-burst';
  canvas.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  card.append(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
   canvas.remove();
   return;
  }

  // Anchor burst around the top-right "+" gem so the center remains unobstructed for artwork.
  const ox = rect.width - 29;
  const oy = 29;
  const palette = ['#ffe478', '#ffc43b', '#fff5cc', '#ffab5e', '#ffffff'];
  const particles = Array.from({length: 14}, (_, i) => {
   const angle = (Math.PI * 2 * i) / 14 + (i % 3) * 0.14;
   const speed = 46 + (i % 4) * 24;
   return {
    x: ox,
    y: oy,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - 14,
    size: 3.4 + (i % 3) * 1.9,
    rot: angle,
    spin: (i % 2 === 0 ? 1 : -1) * 4.5,
    color: palette[i % palette.length],
    star: i % 2 === 0
   };
  });

  const start = performance.now();
  const duration = 620;
  let last = start;

  function step(now) {
   if (!canvas.isConnected || isMotionReduced()) {
    canvas.remove();
    return;
   }
   const elapsed = now - start;
   if (elapsed >= duration) {
    canvas.remove();
    return;
   }
   const dt = Math.min(0.05, (now - last) / 1000);
   last = now;
   const progress = elapsed / duration;
   const alpha = Math.max(0, 1 - progress * progress);

   ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   ctx.clearRect(0, 0, rect.width, rect.height);

   // Brief expanding golden halo around the "+" gem
   const ringRadius = 10 + progress * 44;
   ctx.save();
   ctx.globalAlpha = Math.max(0, (1 - progress) * 0.55);
   ctx.strokeStyle = '#ffe588';
   ctx.lineWidth = Math.max(1, 2.6 * (1 - progress));
   ctx.beginPath();
   ctx.arc(ox, oy, ringRadius, 0, Math.PI * 2);
   ctx.stroke();
   ctx.restore();

   for (const p of particles) {
    // Damped velocity + gentle gravity
    p.vx *= Math.pow(0.18, dt);
    p.vy = p.vy * Math.pow(0.22, dt) + 52 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    const s = p.size * (1 - progress * 0.45);
    if (p.star) {
     drawFourPointStar(ctx, p.x, p.y, s * 1.35, p.rot);
    } else {
     ctx.beginPath();
     ctx.arc(p.x, p.y, s * 0.65, 0, Math.PI * 2);
     ctx.fill();
    }
    ctx.restore();
   }
   requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
 }

 if (studentsGrid) {
  // Capture before #students.onclick replaces card DOM, then animate on the refreshed card.
  studentsGrid.addEventListener('click', e => {
   const btn = e.target.closest('button.add-student[data-add]');
   if (!btn || btn.disabled || isMotionReduced()) return;
   const id = btn.dataset.add;
   if (!id) return;
   requestAnimationFrame(() => {
    const freshCard = document.getElementById('card-' + id);
    if (freshCard) spawnCardStarBurst(freshCard);
   });
  }, true);

  // Subtle 3D tilt for fine mouse pointers only (iPad touch uses clean press feedback).
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let activeTiltCard = null;

  function resetTilt(card) {
   if (!card) return;
   card.style.removeProperty('--tilt-x');
   card.style.removeProperty('--tilt-y');
  }

  studentsGrid.addEventListener('pointermove', e => {
   if (e.pointerType !== 'mouse' || !finePointer.matches || isMotionReduced()) {
    if (activeTiltCard) {
     resetTilt(activeTiltCard);
     activeTiltCard = null;
    }
    return;
   }
   const card = e.target.closest('.card:not(.absent)');
   if (card !== activeTiltCard) {
    resetTilt(activeTiltCard);
    activeTiltCard = card;
   }
   if (!card) return;
   const r = card.getBoundingClientRect();
   if (!r.width || !r.height) return;
   const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
   const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
   card.style.setProperty('--tilt-x', (-ny * 2.8).toFixed(2) + 'deg');
   card.style.setProperty('--tilt-y', (nx * 2.8).toFixed(2) + 'deg');
  });

  studentsGrid.addEventListener('pointerleave', () => {
   resetTilt(activeTiltCard);
   activeTiltCard = null;
  });
 }

 window.glassUI = {
  openManage: () => setOpen(true),
  closeManage: () => setOpen(false),
  syncState: updateSyncPresentation,
  burstCard: spawnCardStarBurst
 };
})();
