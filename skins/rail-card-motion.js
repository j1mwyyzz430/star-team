'use strict';

(() => {
  if (!window.IntersectionObserver) return;

  const grid = document.getElementById('students');
  const wardrobe = document.getElementById('skin-dialog');
  const railCard = '.card.fx-rail.awakened';
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const observed = new Set();
  const players = new Map();
  const observer = new IntersectionObserver(() => updatePlayback());
  const maxPlayingCards = 4;
  let renderedClass = grade;

  function clip(name, loop) {
    const video = document.createElement('video');
    video.className = `rail-card-${name}`;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.loop = loop;
    video.src = `./skins/motion/m1-rail-${name}.mp4`;
    return video;
  }

  function createPlayer(card) {
    const idle = clip('idle', true);
    const score = clip('score', false);
    const media = document.createElement('div');
    media.className = 'rail-card-motion';
    media.setAttribute('aria-hidden', 'true');
    media.append(idle, score);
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
    score.addEventListener('playing', () => {
      if (!firing) return;
      score.classList.add('is-visible');
      idle.pause();
      clearTimeout(timeout);
      timeout = setTimeout(finish, 2600);
    });
    score.addEventListener('ended', finish);
    score.addEventListener('error', finish);
    playIdle();

    return {
      play() {
        if (firing) return true;
        if (score.error) return false;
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
        for (const video of [idle, score]) {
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
    const eligible = new Set(document.hidden || motionReduced() ? [] : [...observed].filter(card =>
      (wardrobe.open ? card.id === 'skin-preview-card' : card.parentElement === grid) && inViewport(card)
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
    const next = new Set(grid.querySelectorAll(railCard));
    const preview = wardrobe.open && wardrobe.querySelector(`#skin-preview-card${railCard}`);
    if (preview) next.add(preview);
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
          if (!players.has(card) || !replacement.matches(railCard)) {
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
  document.addEventListener('visibilitychange', () => updatePlayback());
  motionPreference.addEventListener('change', () => updatePlayback());
  document.getElementById('motion').addEventListener('click', () => updatePlayback());
  window.railCardMotion = { renderRoster, refresh, playAwards };
  refresh();
})();
