'use strict';
(() => {
 const section = $('#pools');
 const hero = $('#pool-hero');
 const select = $('#pool-student');
 const list = $('#pool-list');
 const dialog = $('#pool-dialog');
 const preview = $('#pool-preview');
 if (!preview) return;
 const cover = {image: $('#pool-cover'), video: $('#pool-cover-motion')};
 const prize = {image: $('#pool-prize'), video: $('#pool-prize-motion')};
 const cinema = $('#pool-cinema'), gachaVideo = $('#pool-gacha-video'), whiteout = $('#pool-whiteout');
 const gachaClips = ['./skins/motion/gacha-sr-original.mp4', './skins/motion/gacha-ssr-original.mp4', './skins/motion/gacha-sssr-original.mp4'];
 window.poolGachaClips = gachaClips;
 const rankColors = ['#c7a8ff', '#ffda80', '#ff92c8'];
 const drawCost = 10;
 const revealDelay = 1900;
 let index = 0, selectedClass, pending = null, previewId, revealTimer, cinemaWatch = 0;

 const pool = () => cardPools[index];
 const student = () => students.find(s => s.id === select.value);
 const remaining = s => pool().cards.filter(c => !s?.poolCards?.includes(c.id));
 const weight = c => poolWeights[c.rank];
 const canPay = s => starsPerRainbow() === 30 && s?.score >= drawCost;

 function setArt({image, video}, card) {
  if (image.dataset.card === card.id) return;
  image.dataset.card = card.id;
  image.src = card.artwork;
  video.pause();
  video.classList.remove('is-playing');
  video.dataset.clip = card.clips?.includes('idle') ? './skins/motion/' + card.id + '-idle.mp4' + (card.id.startsWith('naruto-') ? '?v=idle14' : '') : '';
  if (video.hasAttribute('src')) {
   video.removeAttribute('src');
   video.load();
  }
 }
 function syncVideo(video, visible) {
  if (!visible || document.hidden || motionReduced() || !video.dataset.clip) {
   video.pause();
   return;
  }
  if (video.getAttribute('src') !== video.dataset.clip) video.src = video.dataset.clip;
  if (video.paused) video.play().catch(() => {});
 }
 function syncMedia() {
  const box = hero.getBoundingClientRect();
  syncVideo(cover.video, !section.hidden && !dialog.open && !preview.open && box.bottom > 0 && box.top < innerHeight);
  syncVideo(prize.video, dialog.open && dialog.dataset.phase === 'result');
 }
 for (const {video} of [cover, prize]) {
  video.addEventListener('playing', () => {
   if (!video.paused) video.classList.add('is-playing');
  });
  video.addEventListener('error', () => video.classList.remove('is-playing'));
 }
 if (window.IntersectionObserver) new IntersectionObserver(syncMedia).observe(hero);
 document.addEventListener('visibilitychange', syncMedia);
 $('#motion').addEventListener('click', syncMedia);
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
  if (dialog.dataset.phase === 'opening' && motionReduced()) reveal();
  syncMedia();
 });

 const themes = $('#pool-themes');
 themes.innerHTML = cardPools.map((theme, i) =>
  '<button type="button" data-pool-index="'+i+'">'+esc(theme.name)+'</button>'
 ).join('');
 const themeButtons = [...themes.children];
 function renderPool() {
  if (section.hidden) {
   syncMedia();
   return;
  }
  const old = selectedClass === grade ? select.value : '';
  selectedClass = grade;
  select.replaceChildren(...students.map(s => new Option(s.name, s.id)));
  select.disabled = !students.length;
  if (students.some(s => s.id === old)) select.value = old;

  const s = student(), theme = pool(), left = remaining(s);
  const top = poolCatalog.get(theme.cards.find(c => c.rank === 2).id);
  const total = left.reduce((sum,c) => sum + weight(c), 0);
  section.style.setProperty('--pool-accent', theme.color);
  $('#pool-name').textContent = theme.name;
  $('#pool-subtitle').textContent = theme.subtitle || '';
  $('#pool-badge').textContent = top.clips ? 'SSSR · 動態名片' : 'SSSR 名片';
  $('#pool-feature').textContent = '特選大獎：' + top.name;
  hero.classList.toggle('duo-cover', !!theme.cover);
  if (theme.cover) {
   $('#pool-badge').textContent = 'SSSR · 雙大獎';
   $('#pool-feature').textContent = '漩渦鳴人 × 宇智波佐助';
  }
  setArt(cover, theme.cover || top);
  themeButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));

  const avatarEl = $('#pool-student-avatar');
  if (avatarEl) avatarEl.innerHTML = s ? avatar(s) : '<span class="avatar">★</span>';
  const drawsEl = $('#pool-draws-count');
  if (drawsEl) drawsEl.textContent = s && starsPerRainbow() === 30 ? String(Math.floor(s.score / drawCost)) : '0';

  $('#pool-wallet').textContent = s
   ? '大星星 '+bigStarBalance(s)+' 顆 · 彩色星星 '+rainbowBalance(s)+' 顆 · 已收藏 '+(theme.cards.length-left.length)+'/'+theme.cards.length
   : '此班尚未有學生';
  let hint = '每抽必得新卡。點選下方卡片可預覽。';
  if (s) {
   if (!left.length) hint = '已集齊此系列，可免費換裝。';
   else if (!s.present) hint = '這位學生今天缺席。';
   else if (starsPerRainbow() !== 30) hint = '此班的兌換規則沒有大星星。';
   else if (!canPay(s)) hint = '再集 '+(drawCost-s.score)+' 顆小星星即可抽卡。';
   else if (!bigStarBalance(s)) hint = '今次會拆開 1 顆彩色星星，抽卡後退回 2 顆大星星。';
  }
  $('#pool-hint').textContent = hint;
  $('#pool-draw').disabled = dialog.open || !loaded || conflict || syncError || !s?.present || !canPay(s) || !left.length;
  list.innerHTML = [...theme.cards].sort((a,b) => b.rank-a.rank).map(c => {
   const owned = s?.poolCards?.includes(c.id), equipped = s?.poolEquipped === c.id;
   const card = poolCatalog.get(c.id);
   const chance = owned ? equipped ? '使用中' : '已收藏' : Number((weight(c)*100/total).toFixed(1))+'%';
   return `<article class="pool-item rank-${c.rank}">
    <button class="pool-art-button" data-pool-preview="${c.id}" aria-label="預覽${esc(c.name)}">
      <img src="${card.artwork}" loading="lazy" alt="">
      ${card.clips?'<span class="pool-motion-tag">動態</span>':''}
    </button>
    <div class="pool-item-details">
      <small>${poolRanks[c.rank]} · ${chance}</small><strong>${esc(c.name)}</strong>
      <div class="pool-item-actions">
        <button data-pool-preview="${c.id}">預覽裝備</button>
        ${owned&&!equipped?'<button data-pool-equip="'+c.id+'" '+(!loaded||conflict||syncError?'disabled':'')+'>免費裝備</button>':''}
      </div>
    </div>
   </article>`;
  }).join('');
  syncMedia();
 }
 window.renderCardPools = renderPool;
 $$('[data-tab]').forEach(button => button.addEventListener('click', renderPool));
 select.onchange = renderPool;
 function move(step) {
  index = (index + step + cardPools.length) % cardPools.length;
  renderPool();
 }
 $('#pool-prev').onclick = () => move(-1);
 $('#pool-next').onclick = () => move(1);
 themes.onclick = e => {
  const button = e.target.closest('[data-pool-index]');
  if (!button) return;
  index = Number(button.dataset.poolIndex);
  renderPool();
 };
 hero.addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  move(e.key === 'ArrowLeft' ? -1 : 1);
 });

 let touchStart;
 hero.addEventListener('touchstart', e => { touchStart = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
 hero.addEventListener('touchend', e => {
  if (!touchStart) return;
  const end = e.changedTouches[0], dx = end.clientX-touchStart.clientX, dy = end.clientY-touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)*1.4) move(dx < 0 ? 1 : -1);
 }, {passive:true});
 hero.addEventListener('touchcancel', () => { touchStart = null; });

 function equip(s, id) {
  if (!s?.poolCards?.includes(id) || !rewardReady()) return false;
  if (s.poolEquipped === id) return true;
  if (!commit(() => {
   rememberEquippedMecha(s);
   s.theme = 'default';
   s.poolEquipped = id;
  })) return false;
  drawWheel();
  if (winner === s.id) showWinnerSkin(s);
  toast(s.name+' 已裝備「'+poolCatalog.get(id).name+'」。');
  return true;
 }

 function openPreview(id) {
  const card = poolCatalog.get(id);
  const s = student() || {id:'preview',name:'學生',score:0,xp:0,present:true,photo:''};
  const owned = s.poolCards?.includes(id), equipped = s.poolEquipped === id;
  previewId = id;
  $('#pool-preview-title').textContent = card.name;
  $('#pool-preview-status').textContent = poolRanks[card.rank]+(card.clips?' · 動態名片':'')+' · '+
   (equipped?'使用中':owned?'已收藏':'抽中後可裝備');
  $('#pool-preview-equip').hidden = !owned || equipped || conflict || !loaded;
  $('#pool-preview-stage').innerHTML = studentCardMarkup({...s,theme:'default',poolEquipped:id},students.indexOf(s),true);
  preview.showModal();
  window.mechaCardMotion?.refresh();
  syncMedia();
 }
 list.onclick = e => {
  const show = e.target.closest('[data-pool-preview]'), apply = e.target.closest('[data-pool-equip]');
  if (show) openPreview(show.dataset.poolPreview);
  if (apply) equip(student(), apply.dataset.poolEquip);
 };
 $('#pool-preview-equip').onclick = () => {
  if (preview.open && equip(student(), previewId)) preview.close();
 };
 preview.addEventListener('close', () => {
  $('#pool-preview-stage').replaceChildren();
  syncMedia();
 });

 function showActions(close, confirm, again = false) {
  $('#pool-close').textContent = close;
  $('#pool-confirm').textContent = confirm;
  $('#pool-close').hidden = !close;
  $('#pool-confirm').hidden = !confirm;
  const againBtn = $('#pool-again');
  if (againBtn) againBtn.hidden = !again;
 }
 $('#pool-draw').onclick = () => {
  if (dialog.open || !rewardReady()) return;
  const s = student();
  if (!s?.present || !canPay(s) || !remaining(s).length) return;
  pending = {grade, studentId:s.id, index};
  dialog.dataset.phase = 'confirm';
  dialog.style.setProperty('--reveal', '#efd5a3');
  $('#pool-reward-art').hidden = true;
  $('#pool-result-rank').hidden = true;
  $('#pool-title').textContent = pool().name;
  const exchange = bigStarBalance(s) ? '' : ' 將把 1 顆彩色星星拆成 3 顆大星星，扣除後退回 2 顆。';
  $('#pool-message').textContent = s.name+'將花費 1 顆大星星抽一張新卡。'+exchange;
  showActions('取消','確定抽卡');
  dialog.showModal();
  syncMedia();
 };

 let cinemaStage = '', whiteoutAt = 0, whiteoutTimer = 0;
 const ultimateClipOf = card => card?.clips?.includes('gacha')
  ? './skins/motion/' + card.id + '-gacha.mp4'
  : card?.clips?.includes('ultimate')
   ? './skins/motion/' + card.id + '-ultimate.mp4'
   : '';

 function resetWhiteout() {
  clearTimeout(whiteoutTimer);
  whiteoutTimer = 0;
  whiteoutAt = 0;
  whiteout?.classList.remove('to-white', 'flash', 'flash-bridge');
 }
 function startFadeToWhite() {
  if (!whiteout || motionReduced() || whiteoutAt) return;
  whiteoutAt = performance.now();
  whiteout.classList.remove('flash', 'flash-bridge');
  whiteout.classList.add('to-white');
 }
 function stopCinemaWatch() {
  clearInterval(cinemaWatch);
  cinemaWatch = 0;
 }
 function startCinemaWatch() {
  stopCinemaWatch();
  let lastTime = -1, lastMove = performance.now(), started = false;
  cinemaWatch = setInterval(() => {
   if (!dialog.open || dialog.dataset.phase !== 'opening' || !dialog.classList.contains('cinema-active') || !gachaVideo) {
    stopCinemaWatch();
    return;
   }
   if (document.hidden) {
    lastMove = performance.now();
    return;
   }
   const t = gachaVideo.currentTime || 0;
   if (t > 0.05) started = true;
   if (Math.abs(t - lastTime) > 0.01) {
    lastTime = t;
    lastMove = performance.now();
    return;
   }
   const limit = started ? 8000 : 10000;
   if (performance.now() - lastMove >= limit) {
    stopCinemaWatch();
    reveal(true);
   }
  }, 400);
 }
 function stopCinema() {
  clearTimeout(revealTimer);
  stopCinemaWatch();
  clearTimeout(whiteoutTimer);
  whiteoutTimer = 0;
  whiteoutAt = 0;
  cinemaStage = '';
  dialog.classList.remove('cinema-active');
  if (cinema) cinema.hidden = true;
  if (gachaVideo) {
   gachaVideo.pause();
   delete gachaVideo.dataset.source;
   if (gachaVideo.hasAttribute('src')) {
    gachaVideo.removeAttribute('src');
    gachaVideo.load();
   }
  }
 }
 function triggerWhiteout(cls = 'flash') {
  if (!whiteout || motionReduced()) return;
  whiteout.classList.remove('to-white', 'flash', 'flash-bridge');
  void whiteout.offsetWidth;
  whiteout.classList.add(cls);
 }
 function showSaveFailure() {
  stopCinema();
  resetWhiteout();
  dialog.dataset.phase = conflict ? 'error' : 'retry';
  $('#pool-reward-art').hidden = true;
  $('#pool-result-rank').hidden = true;
  $('#pool-title').textContent = pool().name;
  $('#pool-message').textContent = conflict
   ? '另一部裝置已更新，請關閉視窗並處理同步提示。'
   : '暫未儲存成功。重試會儲存同一張卡。';
  showActions('關閉', conflict ? '' : '重試儲存');
  $('#pool-close').focus();
 }
 function showResult(fromCinema = false) {
  if (!dialog.open || !pending) return;
  if (syncError || conflict) {
   showSaveFailure();
   return;
  }
  stopCinema();
  if (fromCinema) triggerWhiteout('flash');
  else resetWhiteout();
  const {card, name} = pending;
  const s = student();
  const canAgain = !!s?.present && canPay(s) && remaining(s).length > 0 && loaded && !conflict && !syncError;
  dialog.dataset.phase = 'result';
  $('#pool-reward-art').hidden = false;
  $('#pool-result-rank').textContent = poolRanks[card.rank]+(card.clips?' · 動態名片':'');
  $('#pool-result-rank').hidden = false;
  $('#pool-title').textContent = card.name;
  $('#pool-message').textContent = '已加入'+name+'的收藏'+(dirty||saving?'（背景儲存中…）':'。');
  showActions('完成','立即裝備', canAgain);
  $('#pool-close').focus();
  syncMedia();
  if (drawSound) tone(card.rank >= 1 ? 1 : 0);
 }
 function reveal(fromCinema = false) {
  if (!dialog.open || dialog.dataset.phase !== 'opening') return;
  showResult(fromCinema);
 }
 dialog.style.setProperty('--opening-duration', revealDelay+'ms');

 function playUltimateCinema(ultSrc) {
  if (!dialog.open || dialog.dataset.phase !== 'opening' || !gachaVideo || !ultSrc) {
   reveal(true);
   return;
  }
  clearTimeout(revealTimer);
  stopCinemaWatch();
  clearTimeout(whiteoutTimer);
  whiteoutTimer = 0;
  whiteoutAt = 0;
  cinemaStage = 'ultimate';
  triggerWhiteout('flash-bridge');
  const playSrc = window.mediaCache ? window.mediaCache.src(ultSrc) : ultSrc;
  gachaVideo.dataset.source = ultSrc;
  gachaVideo.src = playSrc;
  gachaVideo.currentTime = 0;
  playMovie('ultimate').catch(() => {
   if (dialog.open && dialog.dataset.phase === 'opening' && cinemaStage === 'ultimate') reveal(true);
  });
  startCinemaWatch();
 }

 if (gachaVideo) {
  gachaVideo.addEventListener('timeupdate', () => {
   if (dialog.open && dialog.dataset.phase === 'opening' && cinemaStage === 'ultimate' && Number.isFinite(gachaVideo.duration) && gachaVideo.duration > 0 && gachaVideo.duration - gachaVideo.currentTime <= 0.24) {
    startFadeToWhite();
   }
  });
  gachaVideo.addEventListener('ended', () => {
   if (!dialog.open || dialog.dataset.phase !== 'opening') return;
   if (cinemaStage === 'gacha') {
    const ultSrc = ultimateClipOf(pending?.card);
    if (ultSrc) {
     playUltimateCinema(ultSrc);
     return;
    }
    reveal(true);
    return;
   }
   if (cinemaStage === 'ultimate') {
    if (motionReduced()) {
     reveal(true);
     return;
    }
    startFadeToWhite();
    const wait = Math.max(0, 200 - (performance.now() - whiteoutAt));
    clearTimeout(whiteoutTimer);
    whiteoutTimer = setTimeout(() => reveal(true), wait);
   }
  });
  gachaVideo.addEventListener('error', () => {
   if (!dialog.open || dialog.dataset.phase !== 'opening' || !dialog.classList.contains('cinema-active')) return;
   if (cinemaStage === 'ultimate') {
    reveal(true);
    return;
   }
   stopCinema();
   revealTimer = setTimeout(reveal, revealDelay);
  });
 }
 const soundButtons = [$('#pool-audio'), $('#cinema-audio')];
 let drawSound = true;
 try { drawSound = localStorage.getItem('pool.sound') !== 'off'; } catch {}
 function syncDrawSound() {
  const enabled = audioEnabled && drawSound;
  gachaVideo.muted = !enabled;
  for (const button of soundButtons) {
   button.textContent = '抽卡音效：' + (enabled ? '開' : '關');
   button.setAttribute('aria-pressed', String(enabled));
   button.title = audioEnabled ? '切換抽卡音效' : '總音效已關閉，點按會同時開啟總音效';
  }
 }
 for (const button of soundButtons) button.onclick = () => {
  drawSound = !(audioEnabled && drawSound);
  if (!audioEnabled) $('#sound').click();
  try { localStorage.setItem('pool.sound', drawSound ? 'on' : 'off'); } catch {}
  syncDrawSound();
  if (dialog.open && cinemaStage && gachaVideo.paused) gachaVideo.play().catch(()=>{});
 };
 $('#sound').addEventListener('click', () => queueMicrotask(syncDrawSound));
 syncDrawSound();
 function playMovie(stage) {
  syncDrawSound();
  const record = pending;
  return gachaVideo.play().catch(error => {
   if (pending !== record || cinemaStage !== stage || !dialog.open) return;
   if (error.name !== 'NotAllowedError' || gachaVideo.muted) throw error;
   drawSound = false;
   syncDrawSound();
   return gachaVideo.play();
  });
 }
 const skipCinemaBtn = $('#pool-skip-cinema');
 if (skipCinemaBtn) skipCinemaBtn.onclick = () => {
  if (dialog.dataset.phase === 'opening') reveal(true);
 };

 function startOpening() {
  const {card} = pending;
  setArt(prize, card);
  dialog.style.setProperty('--reveal', rankColors[card.rank]);
  dialog.dataset.phase = 'opening';
  $('#pool-title').textContent = '星紋解封';
  $('#pool-message').textContent = '';
  showActions('跳過動畫','');
  if (motionReduced()) {
   reveal();
   return;
  }
  const clipSrc = gachaClips[card.rank] || gachaClips[0];
  if (cinema && gachaVideo && clipSrc) {
   resetWhiteout();
   cinemaStage = 'gacha';
   dialog.classList.add('cinema-active');
   cinema.hidden = false;
   const playSrc = window.mediaCache ? window.mediaCache.src(clipSrc) : clipSrc;
   gachaVideo.dataset.source = clipSrc;
   if (gachaVideo.getAttribute('src') !== playSrc) gachaVideo.src = playSrc;
   gachaVideo.currentTime = 0;
   skipCinemaBtn?.focus();
   playMovie('gacha').catch(() => {
    if (!dialog.open || dialog.dataset.phase !== 'opening') return;
    stopCinema();
    revealTimer = setTimeout(reveal, revealDelay);
   });
   startCinemaWatch();
  } else {
   $('#pool-close').focus();
   revealTimer = setTimeout(reveal, revealDelay);
  }
 }

 async function retrySave() {
  dialog.dataset.phase = 'saving';
  showActions('','');
  $('#pool-message').textContent = '正在重試儲存…';
  clearTimeout(saveTimer);
  await flush();
  if (syncError || conflict) {
   showSaveFailure();
   return;
  }
  if (dialog.open && pending) startOpening();
 }

 function executeDraw(s) {
  const left = remaining(s);
  if (!s?.present || !canPay(s) || !left.length) {
   dialog.close();
   return;
  }
  let ticket = Math.random()*left.reduce((sum,c) => sum + weight(c), 0);
  const chosen = left.find(c => (ticket -= weight(c)) < 0) || left.at(-1);
  const drawRecord = {grade, studentId:s.id, index, card:poolCatalog.get(chosen.id), name:s.name};
  pending = drawRecord;
  $('#pool-reward-art').hidden = true;
  $('#pool-result-rank').hidden = true;
  $('#pool-title').textContent = pool().name;
  if (!commit(() => {
   // The score already includes all rainbow stars, so one draw costs exactly ten small stars.
   s.xp ??= s.score;
   s.score -= drawCost;
   (s.poolCards ??= []).push(chosen.id);
  })) return;
  // Save in parallel while the fullscreen reveal plays immediately inside this user gesture.
  clearTimeout(saveTimer);
  const saveP = flush();
  startOpening();
  saveP.then(() => {
   if (!dialog.open || pending !== drawRecord) return;
   if (syncError || conflict) {
    if (dialog.dataset.phase === 'result') showSaveFailure();
   } else if (dialog.dataset.phase === 'result') {
    $('#pool-message').textContent = '已加入'+drawRecord.name+'的收藏。';
    const cur = student();
    const againBtn = $('#pool-again');
    if (againBtn) againBtn.hidden = !(cur?.present && canPay(cur) && remaining(cur).length > 0 && loaded && !conflict && !syncError);
   }
  });
 }
 $('#pool-confirm').onclick = () => {
  if (!dialog.open || !pending) return;
  const s = student();
  if (pending.grade !== grade || pending.index !== index || pending.studentId !== s?.id) return;
  const phase = dialog.dataset.phase;
  if (phase === 'result') {
   if (equip(s, pending.card.id)) dialog.close();
   return;
  }
  if (phase === 'retry') {
   retrySave();
   return;
  }
  if (phase !== 'confirm' || !rewardReady()) return;
  executeDraw(s);
 };
 const againBtn = $('#pool-again');
 if (againBtn) againBtn.onclick = () => {
  if (!dialog.open || dialog.dataset.phase !== 'result' || !pending || !rewardReady()) return;
  const s = student();
  if (pending.grade !== grade || pending.index !== index || pending.studentId !== s?.id) return;
  executeDraw(s);
 };
 $('#pool-stage').onclick = () => {
  if (!dialog.open) return;
  const phase = dialog.dataset.phase;
  if (phase === 'confirm') $('#pool-confirm').click();
  else if (phase === 'opening') reveal(true);
 };
 $('#pool-close').onclick = () => {
  if (dialog.dataset.phase === 'opening') reveal(true);
  else dialog.close();
 };
 dialog.addEventListener('cancel', e => {
  const phase = dialog.dataset.phase;
  if (phase === 'saving' || phase === 'opening') e.preventDefault();
  if (phase === 'opening') reveal(true);
 });
 dialog.addEventListener('close', () => {
  stopCinema();
  resetWhiteout();
  pending = null;
  renderPool();
 });
})();
