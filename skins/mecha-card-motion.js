'use strict';

(() => {
  if (!window.IntersectionObserver) return;

  const grid = document.getElementById('students');
  const wardrobe = document.getElementById('skin-dialog');
  const poolPreview = document.getElementById('pool-preview');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const observed = new Set();
  const players = new Map();
  const observer = new IntersectionObserver(() => updatePlayback());
  const maxPlayingCards = 4;
  let renderedClass = grade;

  function animatedSkin(card) {
    if (!card.classList.contains('card-motion-ready')) return null;
    const id = card.querySelector('.skin-fx')?.dataset.skin;
    const skin = skins.find(k => k.id === id) ?? (typeof poolCatalog === 'undefined' ? null : poolCatalog.get(id));
    return skin?.clips?.includes('idle') ? skin : null;
  }

  function clip(skin, name, loop) {
    const video = document.createElement('video');
    video.className = `mecha-card-${name}`;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.loop = loop;
    video.src = `./skins/motion/${skin}-${name}.mp4` + (skin.startsWith('naruto-') ? '?v=idle14' : '');
    return video;
  }

  function createPlayer(card) {
    const skin = animatedSkin(card);
    const idle = clip(skin.id, 'idle', true);
    const score = skin.clips.includes('score') ? clip(skin.id, 'score', false) : null;
    const media = document.createElement('div');
    const framing = skin.pool ? 'pool-card-motion' : skin.series !== 'mecha' ? 'beast-card-motion' : '';
    media.className = 'mecha-card-motion ' + framing;
    media.setAttribute('aria-hidden', 'true');
    media.append(idle);
    if (score) media.append(score);
    card.querySelector('.art-shade').before(media);

    let firing = false;
    let timeout;
    function playIdle() {
      idle.play().catch(() => idle.classList.remove('is-visible'));
    }
    function finish() {
      if (!firing) return;
      firing = false;
      clearTimeout(timeout);
      score.pause();
      score.classList.remove('is-visible');
      playIdle();
    }

    idle.addEventListener('playing', () => idle.classList.add('is-visible'));
    idle.addEventListener('error', () => idle.classList.remove('is-visible'));
    if (score) {
      score.addEventListener('playing', () => {
        if (!firing) return;
        score.classList.add('is-visible');
        idle.pause();
        clearTimeout(timeout);
        timeout = setTimeout(finish, (score.duration - score.currentTime) * 1000 + 650);
      });
      score.addEventListener('ended', finish);
      score.addEventListener('error', finish);
    }
    playIdle();

    return {
      play() {
        if (firing) return true;
        if (!score || score.error) return false;
        firing = true;
        if (score.readyState) score.currentTime = 0;
        timeout = setTimeout(finish, 1250);
        score.play().catch(finish);
        return true;
      },
      release() {
        firing = false;
        clearTimeout(timeout);
        media.remove();
        for (const video of media.querySelectorAll('video')) {
          video.pause();
          video.removeAttribute('src');
          video.load();
        }
      }
    };
  }

  function inViewport(card) {
    const box = card.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight &&
      box.right > 0 && box.left < innerWidth;
  }

  function updatePlayback(preferred = []) {
    const preview = poolPreview?.open ? poolPreview : wardrobe.open ? wardrobe : null;
    const eligible = new Set(document.hidden || motionReduced() ? [] : [...observed].filter(card =>
      (!preview || preview.contains(card)) && inViewport(card)
    ));
    const ordered = [...new Set([...preferred, ...players.keys(), ...eligible])];
    const active = new Set(ordered.filter(card => eligible.has(card)).slice(0, maxPlayingCards));
    for (const [card, player] of players) {
      if (active.has(card)) continue;
      player.release();
      players.delete(card);
    }
    for (const card of active) {
      if (!players.has(card)) players.set(card, createPlayer(card));
    }
  }

  function refresh() {
    const next = new Set([...grid.children].filter(animatedSkin));
    for (const card of document.querySelectorAll('#skin-dialog[open] #skin-preview-card, #pool-preview[open] #pool-preview-card, #winner-card.pool-equipped')) {
      if (animatedSkin(card)) next.add(card);
    }
    for (const card of observed) {
      if (next.has(card)) continue;
      observer.unobserve(card);
      observed.delete(card);
    }
    for (const card of next) {
      if (observed.has(card)) continue;
      observer.observe(card);
      observed.add(card);
    }
    updatePlayback();
  }

  function renderRoster(markup, classId) {
    const current = [...grid.children];
    if (classId !== renderedClass || !current.some(card => players.has(card))) {
      grid.innerHTML = markup;
    } else {
      const template = document.createElement('template');
      template.innerHTML = markup;
      const next = [...template.content.children];
      if (current.length !== next.length || current.some((card, i) => card.id !== next[i].id)) {
        grid.replaceChildren(template.content);
      } else {
        next.forEach((replacement, i) => {
          const card = current[i];
          if (!players.has(card) || animatedSkin(replacement) !== animatedSkin(card)) {
            card.replaceWith(replacement);
            return;
          }
          // Keep the video and scoring button mounted through scoring and cloud saves.
          card.className = replacement.className;
          card.setAttribute('style', replacement.getAttribute('style'));
          const button = card.querySelector('.add-student');
          const nextButton = replacement.querySelector('.add-student');
          button.disabled = nextButton.disabled;
          button.setAttribute('aria-label', nextButton.getAttribute('aria-label'));
          button.replaceChildren(...nextButton.childNodes);
          card.querySelector('.rewards').replaceWith(replacement.querySelector('.rewards'));
        });
      }
    }
    renderedClass = classId;
    refresh();
  }

  function playAwards(cards) {
    if (!cards.some(card => observed.has(card))) return false;
    updatePlayback(cards);
    let handled = false;
    for (const card of cards) {
      if (players.get(card)?.play()) handled = true;
    }
    return handled;
  }

  wardrobe.addEventListener('close', refresh);
  poolPreview?.addEventListener('close', refresh);
  document.addEventListener('visibilitychange', () => updatePlayback());
  motionPreference.addEventListener('change', () => updatePlayback());
  document.getElementById('motion').addEventListener('click', () => updatePlayback());
  window.mechaCardMotion = { renderRoster, refresh, playAwards };
  refresh();
})();
