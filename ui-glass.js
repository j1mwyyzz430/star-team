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
   'delete-students', 'settings', 'help', 'fullscreen', 'theme-customizer-btn'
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

 function spawnCardStarBurst(card, originX, originY) {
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

  // Anchor burst at the tap/click location (or upper-right fallback for keyboard triggers).
  const ox = Number.isFinite(originX) ? Math.min(Math.max(originX, 24), rect.width - 24) : rect.width * 0.82;
  const oy = Number.isFinite(originY) ? Math.min(Math.max(originY, 24), rect.height - 52) : 34;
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
   const oldCard = btn.closest('.card');
   let relX;
   let relY;
   if (oldCard && e.detail > 0) {
    const r = oldCard.getBoundingClientRect();
    relX = e.clientX - r.left;
    relY = e.clientY - r.top;
   }
   requestAnimationFrame(() => {
    const freshCard = document.getElementById('card-' + id);
    if (freshCard) spawnCardStarBurst(freshCard, relX, relY);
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

 // ==========================================================================
 // Live Full-Site Color Customizer (#theme-panel)
 // ==========================================================================
 const THEME_STORAGE_KEY = 'star-team-theme-colors-v1';

 const THEME_DEFAULTS = {
  '--bg-mist-top': '#f2f4f9',
  '--bg-mist-bottom': '#e7ecf5',
  '--bg-glow-color': '#a8c2f0',
  '--nav-bg-color': '#ffffff',
  '--tab-track-color': '#e8eef9',
  '--tab-active-bg': '#ffffff',
  '--tab-active-ink': '#3844c7',
  '--btn-primary': '#4f5ce8',
  '--btn-primary-ink': '#ffffff',
  '--btn-bg': '#ffffff',
  '--btn-ink': '#1a2742',
  '--danger-ink': '#b3263e',
  '--ink': '#1a2742',
  '--ink-soft': '#4e5f7d',
  '--surface-bg': '#ffffff',
  '--star-fill': '#f3a900'
 };

 const THEME_SECTIONS = [
  {
   title: '網頁背景',
   fields: [
    ['--bg-mist-top', '背景頂部顏色'],
    ['--bg-mist-bottom', '背景底部顏色'],
    ['--bg-glow-color', '背景柔光暈色']
   ]
  },
  {
   title: '導覽列與分頁',
   fields: [
    ['--nav-bg-color', '懸浮導覽列底色'],
    ['--tab-track-color', '分頁膠囊底槽'],
    ['--tab-active-bg', '目前分頁底色'],
    ['--tab-active-ink', '目前分頁文字']
   ]
  },
  {
   title: '按鈕與互動',
   fields: [
    ['--btn-primary', '主要按鈕底色'],
    ['--btn-primary-ink', '主要按鈕文字'],
    ['--btn-bg', '一般按鈕底色'],
    ['--btn-ink', '一般按鈕文字'],
    ['--danger-ink', '扣分／危險按鈕色']
   ]
  },
  {
   title: '文字、面板與星星',
   fields: [
    ['--ink', '主要文字顏色'],
    ['--ink-soft', '次要說明文字'],
    ['--surface-bg', '面板／卡片底色'],
    ['--star-fill', '星星發光顏色']
   ]
  }
 ];

 const THEME_PRESETS = [
  {
   id: 'mist',
   name: '冷霧珠光',
   dots: ['#f2f4f9', '#a8c2f0', '#4f5ce8'],
   colors: {...THEME_DEFAULTS}
  },
  {
   id: 'dream',
   name: '原版夢幻紫',
   dots: ['#e5d5ff', '#f7d0e5', '#6242ce'],
   colors: {
    '--bg-mist-top': '#e7daff',
    '--bg-mist-bottom': '#ffe6be',
    '--bg-glow-color': '#f5a9d0',
    '--nav-bg-color': '#faf5ff',
    '--tab-track-color': '#ece1ff',
    '--tab-active-bg': '#6242ce',
    '--tab-active-ink': '#ffffff',
    '--btn-primary': '#6242ce',
    '--btn-primary-ink': '#ffffff',
    '--btn-bg': '#fffaff',
    '--btn-ink': '#2e2258',
    '--danger-ink': '#a82246',
    '--ink': '#24325c',
    '--ink-soft': '#55547a',
    '--surface-bg': '#fffaf2',
    '--star-fill': '#f0a500'
   }
  },
  {
   id: 'cream',
   name: '暖陽奶油',
   dots: ['#fff8eb', '#ffe4b8', '#d97706'],
   colors: {
    '--bg-mist-top': '#fffaf0',
    '--bg-mist-bottom': '#f6ead6',
    '--bg-glow-color': '#ffd591',
    '--nav-bg-color': '#fffdf8',
    '--tab-track-color': '#f5ebd8',
    '--tab-active-bg': '#ffffff',
    '--tab-active-ink': '#b45309',
    '--btn-primary': '#d97706',
    '--btn-primary-ink': '#ffffff',
    '--btn-bg': '#fffcf5',
    '--btn-ink': '#3b2814',
    '--danger-ink': '#b91c1c',
    '--ink': '#362413',
    '--ink-soft': '#735b43',
    '--surface-bg': '#fffdf9',
    '--star-fill': '#ea9600'
   }
  },
  {
   id: 'mint',
   name: '薄荷晴空',
   dots: ['#ecfdf7', '#b7ece1', '#0d9488'],
   colors: {
    '--bg-mist-top': '#eefcf8',
    '--bg-mist-bottom': '#dff1f7',
    '--bg-glow-color': '#9ae6d8',
    '--nav-bg-color': '#f9fffe',
    '--tab-track-color': '#dff3ef',
    '--tab-active-bg': '#ffffff',
    '--tab-active-ink': '#0f766e',
    '--btn-primary': '#0d9488',
    '--btn-primary-ink': '#ffffff',
    '--btn-bg': '#ffffff',
    '--btn-ink': '#133a3a',
    '--danger-ink': '#be123c',
    '--ink': '#133638',
    '--ink-soft': '#44686b',
    '--surface-bg': '#ffffff',
    '--star-fill': '#f59e0b'
   }
  },
  {
   id: 'sakura',
   name: '櫻花柔粉',
   dots: ['#fff2f6', '#fbcfe8', '#db2777'],
   colors: {
    '--bg-mist-top': '#fff4f8',
    '--bg-mist-bottom': '#fae5ef',
    '--bg-glow-color': '#f9b4d4',
    '--nav-bg-color': '#fffafc',
    '--tab-track-color': '#f9e2ed',
    '--tab-active-bg': '#ffffff',
    '--tab-active-ink': '#be185d',
    '--btn-primary': '#db2777',
    '--btn-primary-ink': '#ffffff',
    '--btn-bg': '#fffafd',
    '--btn-ink': '#4a1d35',
    '--danger-ink': '#b91c1c',
    '--ink': '#451a30',
    '--ink-soft': '#7e4a65',
    '--surface-bg': '#fffcfe',
    '--star-fill': '#f59e0b'
   }
  },
  {
   id: 'night',
   name: '星夜深色',
   dots: ['#0f172a', '#1e293b', '#6366f1'],
   colors: {
    '--bg-mist-top': '#0f172a',
    '--bg-mist-bottom': '#1b2642',
    '--bg-glow-color': '#4f46e5',
    '--nav-bg-color': '#18233d',
    '--tab-track-color': '#111a2e',
    '--tab-active-bg': '#273659',
    '--tab-active-ink': '#a5b4fc',
    '--btn-primary': '#6366f1',
    '--btn-primary-ink': '#ffffff',
    '--btn-bg': '#1f2d4d',
    '--btn-ink': '#eef3ff',
    '--danger-ink': '#fb7185',
    '--ink': '#f1f5ff',
    '--ink-soft': '#9fb0d0',
    '--surface-bg': '#18233d',
    '--star-fill': '#fbbf24'
   }
  }
 ];

 function normalizeHex(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return '#' + cleaned.toLowerCase();
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
   return '#' + cleaned.split('').map(c => c + c).join('').toLowerCase();
  }
  return null;
 }

 const currentTheme = {...THEME_DEFAULTS};

 function notifyTheme(msg) {
  if (typeof toast === 'function') toast(msg);
 }

 function loadSavedTheme() {
  try {
   const raw = localStorage.getItem(THEME_STORAGE_KEY);
   if (!raw) return;
   const parsed = JSON.parse(raw);
   if (!parsed || typeof parsed !== 'object') return;
   for (const key of Object.keys(THEME_DEFAULTS)) {
    const hex = normalizeHex(parsed[key]);
    if (hex) currentTheme[key] = hex;
   }
  } catch (_) {
   // Ignore malformed local storage
  }
 }

 function saveThemeToStorage() {
  try {
   const diff = {};
   let hasDiff = false;
   for (const key of Object.keys(THEME_DEFAULTS)) {
    if (currentTheme[key] !== THEME_DEFAULTS[key]) {
     diff[key] = currentTheme[key];
     hasDiff = true;
    }
   }
   if (hasDiff) localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(diff));
   else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch (_) {
   // Ignore storage quota / private mode failures
  }
 }

 function applyThemeVars() {
  const root = document.documentElement;
  for (const key of Object.keys(THEME_DEFAULTS)) {
   if (currentTheme[key] === THEME_DEFAULTS[key]) {
    root.style.removeProperty(key);
   } else {
    root.style.setProperty(key, currentTheme[key]);
   }
  }
 }

 // Apply saved colors synchronously as soon as script loads.
 loadSavedTheme();
 applyThemeVars();

 const themePanel = document.getElementById('theme-panel');
 const themeBtn = document.getElementById('theme-customizer-btn');
 const rowControls = new Map();
 const presetButtons = new Map();
 let themeBuilt = false;
 let themeTrigger = null;

 function isThemeOpen() {
  return themePanel?.dataset.open === 'true';
 }

 function syncThemeControls() {
  for (const [key, pair] of rowControls.entries()) {
   const val = currentTheme[key];
   pair.swatch.value = val;
   if (document.activeElement !== pair.hex) {
    pair.hex.value = val.toUpperCase();
   }
   pair.hex.dataset.invalid = 'false';
  }
  for (const preset of THEME_PRESETS) {
   const btn = presetButtons.get(preset.id);
   if (!btn) continue;
   const matched = Object.keys(THEME_DEFAULTS).every(k => currentTheme[k] === preset.colors[k]);
   btn.setAttribute('aria-pressed', String(matched));
  }
 }

 function setSingleColor(key, hex, {syncHexInput = true} = {}) {
  const normalized = normalizeHex(hex);
  if (!normalized || !(key in THEME_DEFAULTS)) return false;
  currentTheme[key] = normalized;
  applyThemeVars();
  saveThemeToStorage();
  const pair = rowControls.get(key);
  if (pair) {
   pair.swatch.value = normalized;
   if (syncHexInput) pair.hex.value = normalized.toUpperCase();
   pair.hex.dataset.invalid = 'false';
  }
  for (const preset of THEME_PRESETS) {
   const btn = presetButtons.get(preset.id);
   if (!btn) continue;
   const matched = Object.keys(THEME_DEFAULTS).every(k => currentTheme[k] === preset.colors[k]);
   btn.setAttribute('aria-pressed', String(matched));
  }
  return true;
 }

 function applyThemeObject(obj, {save = true} = {}) {
  if (!obj || typeof obj !== 'object') return 0;
  let applied = 0;
  for (const key of Object.keys(THEME_DEFAULTS)) {
   const hex = normalizeHex(obj[key]);
   if (hex) {
    currentTheme[key] = hex;
    applied++;
   }
  }
  if (applied > 0) {
   applyThemeVars();
   if (save) saveThemeToStorage();
   if (themeBuilt) syncThemeControls();
  }
  return applied;
 }

 function resetTheme() {
  Object.assign(currentTheme, THEME_DEFAULTS);
  applyThemeVars();
  saveThemeToStorage();
  if (themeBuilt) syncThemeControls();
  notifyTheme('已恢復預設配色');
 }

 function buildThemePanel() {
  if (!themePanel || themeBuilt) return;
  themeBuilt = true;

  const head = document.createElement('div');
  head.className = 'theme-panel-head';
  head.innerHTML = '<div><h2>🎨 自訂網站配色</h2><p class="theme-panel-sub">點色塊或直接輸入 #色號，畫面即時套用並自動儲存</p></div>';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'theme-panel-close';
  closeBtn.setAttribute('aria-label', '關閉配色面板');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => setThemeOpen(false, {restoreFocus: true}));
  head.append(closeBtn);

  const body = document.createElement('div');
  body.className = 'theme-panel-body';

  // Preset selector section
  const presetSection = document.createElement('div');
  presetSection.className = 'theme-section';
  const presetTitle = document.createElement('div');
  presetTitle.className = 'theme-section-title';
  presetTitle.textContent = '一鍵套用主題';
  const presetGrid = document.createElement('div');
  presetGrid.className = 'theme-presets';

  for (const preset of THEME_PRESETS) {
   const btn = document.createElement('button');
   btn.type = 'button';
   btn.className = 'theme-preset-btn';
   btn.dataset.preset = preset.id;
   btn.setAttribute('aria-pressed', 'false');
   const dots = document.createElement('span');
   dots.className = 'theme-preset-dots';
   dots.setAttribute('aria-hidden', 'true');
   for (const c of preset.dots) {
    const dotEl = document.createElement('i');
    dotEl.style.background = c;
    dots.append(dotEl);
   }
   const label = document.createElement('span');
   label.textContent = preset.name;
   btn.append(dots, label);
   btn.addEventListener('click', () => {
    applyThemeObject(preset.colors);
    notifyTheme('已套用「' + preset.name + '」配色');
   });
   presetGrid.append(btn);
   presetButtons.set(preset.id, btn);
  }
  presetSection.append(presetTitle, presetGrid);
  body.append(presetSection);

  // Per-element color rows
  for (const group of THEME_SECTIONS) {
   const section = document.createElement('div');
   section.className = 'theme-section';
   const title = document.createElement('div');
   title.className = 'theme-section-title';
   title.textContent = group.title;
   const list = document.createElement('div');
   list.className = 'theme-field-list';

   for (const [varName, labelText] of group.fields) {
    const row = document.createElement('div');
    row.className = 'theme-color-row';
    const inputId = 'theme-hex-' + varName.slice(2);

    const lbl = document.createElement('label');
    lbl.className = 'theme-color-label';
    lbl.setAttribute('for', inputId);
    lbl.textContent = labelText;

    const swatch = document.createElement('input');
    swatch.type = 'color';
    swatch.className = 'theme-color-swatch';
    swatch.setAttribute('aria-label', labelText + ' 選色器');
    swatch.dataset.var = varName;
    swatch.value = currentTheme[varName];

    const hex = document.createElement('input');
    hex.type = 'text';
    hex.id = inputId;
    hex.className = 'theme-color-hex';
    hex.setAttribute('aria-label', labelText + ' 色號');
    hex.setAttribute('spellcheck', 'false');
    hex.setAttribute('autocomplete', 'off');
    hex.maxLength = 7;
    hex.placeholder = THEME_DEFAULTS[varName].toUpperCase();
    hex.dataset.var = varName;
    hex.value = currentTheme[varName].toUpperCase();

    swatch.addEventListener('input', () => {
     setSingleColor(varName, swatch.value, {syncHexInput: true});
    });

    hex.addEventListener('input', () => {
     const parsed = normalizeHex(hex.value);
     if (parsed) {
      setSingleColor(varName, parsed, {syncHexInput: false});
     } else {
      hex.dataset.invalid = 'true';
     }
    });

    hex.addEventListener('blur', () => {
     const parsed = normalizeHex(hex.value);
     if (parsed) {
      setSingleColor(varName, parsed, {syncHexInput: true});
     } else {
      hex.value = currentTheme[varName].toUpperCase();
      hex.dataset.invalid = 'false';
     }
    });

    hex.addEventListener('keydown', e => {
     if (e.key === 'Enter') {
      e.preventDefault();
      hex.blur();
     }
    });

    row.append(lbl, swatch, hex);
    list.append(row);
    rowControls.set(varName, {swatch, hex});
   }
   section.append(title, list);
   body.append(section);
  }

  // Footer with Copy / Import / Reset
  const foot = document.createElement('div');
  foot.className = 'theme-panel-foot';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.id = 'theme-copy-btn';
  copyBtn.textContent = '複製色碼';
  copyBtn.addEventListener('click', () => {
   const text = JSON.stringify(currentTheme);
   if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
     () => notifyTheme('已複製配色代碼，可貼到其他 iPad 匯入'),
     () => window.prompt('請複製以下配色代碼：', text)
    );
   } else {
    window.prompt('請複製以下配色代碼：', text);
   }
  });

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.id = 'theme-import-btn';
  importBtn.textContent = '匯入色碼';
  importBtn.addEventListener('click', () => {
   const pasted = window.prompt('請貼上配色代碼（JSON 格式）：');
   if (!pasted) return;
   try {
    const parsed = JSON.parse(pasted);
    const count = applyThemeObject(parsed);
    if (count > 0) notifyTheme('已成功匯入 ' + count + ' 項配色');
    else notifyTheme('未找到有效的色號設定');
   } catch (_) {
    notifyTheme('配色代碼格式不正確，請重新複製');
   }
  });

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.id = 'theme-reset-btn';
  resetBtn.className = 'theme-reset-btn';
  resetBtn.textContent = '恢復預設';
  resetBtn.addEventListener('click', resetTheme);

  foot.append(copyBtn, importBtn, resetBtn);
  themePanel.append(head, body, foot);
  syncThemeControls();
 }

 function setThemeOpen(open, {restoreFocus = false} = {}) {
  if (!themePanel) return;
  const next = Boolean(open);
  if (next) {
   buildThemePanel();
   syncThemeControls();
   themeTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : toggle;
   setOpen(false);
  }
  themePanel.dataset.open = String(next);
  themePanel.setAttribute('aria-hidden', String(!next));
  if (!next && restoreFocus) {
   const target = themeTrigger && themeTrigger.isConnected ? themeTrigger : toggle;
   if (target) target.focus({preventScroll: true});
  }
 }

 if (themeBtn && themePanel) {
  themeBtn.addEventListener('click', () => {
   setThemeOpen(true);
  });

  document.addEventListener('keydown', e => {
   if (e.key === 'Escape' && isThemeOpen()) {
    e.preventDefault();
    setThemeOpen(false, {restoreFocus: true});
   }
  });
 }

 window.glassUI = {
  openManage: () => setOpen(true),
  closeManage: () => setOpen(false),
  syncState: updateSyncPresentation,
  burstCard: spawnCardStarBurst,
  openTheme: () => setThemeOpen(true),
  closeTheme: () => setThemeOpen(false),
  applyTheme: applyThemeObject,
  resetTheme,
  getTheme: () => ({...currentTheme})
 };
})();
