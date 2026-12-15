function bindNavigation() {
  const nav = document.querySelector('.home-navigation');
  const header = nav.closest('.home-header');
  const toggle = document.querySelector('.home-menu-toggle');
  const backdrop = document.querySelector('.home-menu-backdrop');
  const mobile = matchMedia('(max-width: 900px)');
  let active;

  function showMenu(menu) {
    if (active) {
      active.firstElementChild.setAttribute('aria-expanded', 'false');
      active.lastElementChild.hidden = true;
    }
    active = menu;
    if (active) {
      active.firstElementChild.setAttribute('aria-expanded', 'true');
      active.lastElementChild.hidden = false;
    }
  }

  function showDrawer(open) {
    showMenu();
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    toggle.querySelector('path').setAttribute('d', open ? 'M5 5l14 14M5 19 19 5' : 'M4 6h16M4 12h16M4 18h16');
    backdrop.hidden = !open;
    if (open) nav.querySelector('button').focus();
  }

  header.querySelectorAll('.home-product-menu').forEach(menu => {
    const inDrawer = nav.contains(menu);
    menu.firstElementChild.addEventListener('click', () => {
      if (!inDrawer && nav.classList.contains('is-open')) showDrawer(false);
      showMenu(active === menu ? undefined : menu);
    });
    menu.addEventListener('focusout', event => {
      const focusScope = mobile.matches && inDrawer ? nav : menu;
      if (active === menu && !focusScope.contains(event.relatedTarget)) showMenu();
    });
  });
  toggle.addEventListener('click', () => showDrawer(!nav.classList.contains('is-open')));
  backdrop.addEventListener('click', () => {
    showDrawer(false);
    toggle.focus();
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) showDrawer(false);
  });
  header.querySelector('.lp-header-actions > a').addEventListener('click', () => showDrawer(false));
  mobile.addEventListener('change', () => showDrawer(false));
  document.addEventListener('click', event => {
    if (active && !active.contains(event.target)) showMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (nav.classList.contains('is-open')) {
      showDrawer(false);
      toggle.focus();
    } else if (active) {
      const trigger = active.firstElementChild;
      showMenu();
      trigger.focus();
    }
  });
}

function bindPresets(root, choose) {
  const buttons = [...root.querySelectorAll('[data-preset]')];
  buttons.forEach(button => button.addEventListener('click', () => {
    buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    choose(button.dataset);
  }));
}

function loadVideo(video, src, poster, label) {
  video.pause();
  if (src) video.src = src;
  else video.removeAttribute('src');
  video.poster = poster;
  video.setAttribute('aria-label', label);
  video.load();
}

function bindMotion(root) {
  const stage = root.querySelector('[data-path]');
  const subject = stage.querySelector('[data-subject]');
  const portrait = subject.querySelector('img');
  const track = stage.querySelector('polyline');
  const recorded = root.querySelector('[data-recorded]');
  const recording = recorded.querySelector('video');
  const switcher = root.querySelector('[data-switch-preview]');
  const status = root.querySelector('[data-demo-status]');
  const initial = [50, 56];
  const arrows = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] };
  let pointer;
  let point = initial;
  let trail = [initial];

  function render() {
    subject.style.setProperty('--point-x', point[0] + '%');
    subject.style.setProperty('--point-y', point[1] + '%');
    track.setAttribute('points', trail.map(item => item.join(',')).join(' '));
  }

  function reset() {
    point = initial;
    trail = [initial];
    render();
  }

  function move(x, y) {
    const marginX = 50 * subject.offsetWidth / stage.clientWidth;
    const marginY = 50 * subject.offsetHeight / stage.clientHeight;
    point = [
      Math.min(100 - marginX, Math.max(marginX, x)),
      Math.min(100 - marginY, Math.max(marginY, y))
    ];
    trail.push(point);
    if (trail.length > 100) trail.shift();
    render();
  }

  function showRecording(show) {
    stage.hidden = show;
    recorded.hidden = !show;
    switcher.setAttribute('aria-pressed', String(show));
    switcher.textContent = show ? 'Back to Drag Preview' : 'View Scene Example';
    status.textContent = show ? 'Recorded Xmax scene example' : 'Drag-path simulation with recorded Xmax scene examples';
    if (!show) recording.pause();
  }

  subject.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    subject.setPointerCapture(pointer);
    trail = [point];
    render();
  });
  subject.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const bounds = stage.getBoundingClientRect();
    move(100 * (event.clientX - bounds.left) / bounds.width, 100 * (event.clientY - bounds.top) / bounds.height);
  });
  subject.addEventListener('lostpointercapture', () => { pointer = undefined; });
  subject.addEventListener('keydown', event => {
    const delta = arrows[event.key];
    if (!delta) return;
    event.preventDefault();
    move(point[0] + delta[0], point[1] + delta[1]);
  });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    showRecording(false);
    reset();
    subject.focus({ preventScroll: true });
  });
  switcher.addEventListener('click', () => showRecording(recorded.hidden));
  bindPresets(root, example => {
    portrait.src = example.reference;
    subject.setAttribute('aria-label', 'Move the ' + example.label);
    loadVideo(recording, example.video, example.poster, example.label + ' scene example');
    showRecording(false);
    reset();
  });
  reset();
}

function bindHubPreviews() {
  const playback = matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
  for (const card of document.querySelectorAll('[data-hub-preview]')) {
    const video = card.querySelector('video');
    const reset = () => {
      video.pause();
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = 0;
    };
    card.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || !playback.matches) return;
      // The poster remains available when autoplay or the media is unavailable.
      void video.play().catch(() => {});
    });
    card.addEventListener('pointerleave', reset);
    playback.addEventListener('change', event => {
      if (!event.matches) reset();
    });
  }
}

function bindProductDownload() {
  const actions = document.querySelectorAll('[data-download-windows][data-download-mac]');
  if (!actions.length) return;

  const platform = (navigator.userAgentData?.platform || navigator.platform).toLowerCase();
  const key = platform.startsWith('win') ? 'downloadWindows'
    : platform.startsWith('mac') && navigator.maxTouchPoints < 2 ? 'downloadMac' : undefined;
  if (!key) return;

  actions.forEach(link => {
    link.href = link.dataset[key];
  });
}

// Shared stage: options switch the clip on the same timeline; scene tabs swap the option set.
function bindLiveDemo(root) {
  const section = root.closest('section');
  const video = root.querySelector('.lp-live-stage video');
  const toast = root.querySelector('[data-live-toast]');
  const options = [...root.querySelectorAll('[data-gift]')];
  const tabs = [...section.querySelectorAll('[data-scene]')];
  const panels = [...root.querySelectorAll('[data-scene-panel]')];
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let timer;

  const play = () => { if (motion.matches) video.play().catch(() => {}); };
  new IntersectionObserver(entries => {
    entries.forEach(entry => entry.isIntersecting ? play() : video.pause());
  }, { threshold: 0.4 }).observe(video);

  const select = (button, keepTime) => {
    const { video: src, poster, alt, who, says } = button.dataset;
    const time = keepTime ? video.currentTime : 0;
    options.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    video.poster = poster;
    video.src = src;
    video.setAttribute('aria-label', alt);
    video.addEventListener('loadedmetadata', () => {
      video.currentTime = Math.min(time, Math.max(0, video.duration - 0.1));
      video.play().catch(() => {});
    }, { once: true });
    clearTimeout(timer);
    if (!who) { toast.hidden = true; return; }
    toast.hidden = false;
    toast.innerHTML = '';
    const name = document.createElement('strong');
    name.textContent = who;
    toast.append(name, document.createTextNode(says));
    toast.style.animation = 'none';
    void toast.offsetWidth;
    toast.style.animation = '';
    timer = setTimeout(() => { toast.hidden = true; }, 3200);
  };

  options.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') !== 'true') select(button, true);
  }));

  tabs.forEach((tab, index) => tab.addEventListener('click', () => {
    if (tab.getAttribute('aria-pressed') === 'true') return;
    const visible = panels.find(panel => !panel.hidden);
    const position = [...visible.querySelectorAll('[data-gift]')].findIndex(item => item.getAttribute('aria-pressed') === 'true');
    tabs.forEach(item => item.setAttribute('aria-pressed', String(item === tab)));
    panels.forEach((panel, panelIndex) => { panel.hidden = panelIndex !== index; });
    const choices = panels[index].querySelectorAll('[data-gift]');
    select(choices[Math.max(0, position)] ?? choices[0], false);
  }));
}

// Use-case player: drag to wipe between original and result; example chips swap both clips.
function bindCase(root) {
  const compare = root.querySelector('[data-compare]');
  const result = compare.querySelector('.lp-compare-result');
  const original = compare.querySelector('.lp-compare-original');
  const range = compare.querySelector('input[type="range"]');
  const examples = [...root.querySelectorAll('[data-example]')];
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const videos = () => [result, original].filter(Boolean);
  const play = () => videos().forEach(video => video.play().catch(() => {}));

  new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting && motion.matches) play();
    else if (!entry.isIntersecting) videos().forEach(video => video.pause());
  }), { threshold: 0.35 }).observe(compare);

  if (original) {
    result.addEventListener('timeupdate', () => {
      if (Math.abs(original.currentTime - result.currentTime) > 0.15) original.currentTime = result.currentTime;
    });
  }
  if (range) range.addEventListener('input', () => compare.style.setProperty('--split', range.value + '%'));

  examples.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    examples.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    const data = button.dataset;
    result.poster = data.resultPoster;
    result.src = data.result;
    if (original && data.original) {
      original.poster = data.originalPoster;
      original.src = data.original;
    }
    play();
  }));
}

bindNavigation();
bindProductDownload();
bindHubPreviews();
const motion = document.querySelector('[data-motion]');
if (motion) bindMotion(motion);
const live = document.querySelector('[data-live-demo]');
if (live) bindLiveDemo(live);
document.querySelectorAll('[data-case]').forEach(bindCase);

function bindDeveloperExamples(section) {
  const rows = section.querySelectorAll('.api-list details');
  const playback = section.querySelector('.api-playback');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let video = section.querySelector('video');
  let autoPlay = !reducedMotion.matches;
  let visible = false;

  function updateButton() {
    playback.classList.toggle('playing', !video.paused);
    playback.setAttribute('aria-label', video.paused ? 'Play preview' : 'Pause preview');
  }

  function updatePlayback() {
    if (autoPlay && visible && !document.hidden) video.play().catch(updateButton);
    else video.pause();
    updateButton();
  }

  for (const clip of section.querySelectorAll('video')) {
    clip.addEventListener('play', updateButton);
    clip.addEventListener('pause', updateButton);
  }
  for (const row of rows) {
    row.addEventListener('toggle', () => {
      if (!row.open) return;
      for (const other of rows) if (other !== row) other.open = false;
      const next = document.getElementById(row.querySelector('summary').getAttribute('aria-controls'));
      if (next === video) return;
      video.pause();
      video.hidden = true;
      video = next;
      video.hidden = false;
      updatePlayback();
    });
  }
  playback.addEventListener('click', () => {
    autoPlay = video.paused;
    updatePlayback();
  });
  reducedMotion.addEventListener('change', () => {
    autoPlay = !reducedMotion.matches;
    updatePlayback();
  });
  document.addEventListener('visibilitychange', updatePlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(section.querySelector('.api-preview'));
}

bindDeveloperExamples(document.querySelector('.lp-api'));

function bindHero(hero) {
  const header = document.querySelector('.home-header');
  const video = hero.querySelector('video');
  const controls = hero.querySelector('.hero-controls');
  const play = controls.querySelector('.hero-play');
  const expand = controls.querySelector('.hero-expand');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let shouldPlay = !reduce.matches;

  function reflectPlayback() {
    play.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
    play.querySelector('path').setAttribute('d', video.paused ? 'M7 4v16l13-8z' : 'M5 4h5v16H5zm9 0h5v16h-5z');
  }
  function update() {
    if (shouldPlay && visible && !document.hidden) video.play().catch(reflectPlayback);
    else video.pause();
  }
  function headerStyle() {
    header.classList.toggle('over-video', window.scrollY < 16);
  }
  headerStyle();
  window.addEventListener('scroll', headerStyle, { passive: true });
  play.addEventListener('click', () => {
    shouldPlay = video.paused;
    update();
  });
  video.addEventListener('play', reflectPlayback);
  video.addEventListener('pause', reflectPlayback);
  expand.hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
  expand.addEventListener('click', async () => {
    if (video.requestFullscreen) {
      try { await video.requestFullscreen(); return; } catch { /* Use the native iOS player if available. */ }
    }
    video.webkitEnterFullscreen?.();
  });
  document.addEventListener('fullscreenchange', () => {
    video.controls = document.fullscreenElement === video;
  });
  reduce.addEventListener('change', () => {
    shouldPlay = !reduce.matches;
    update();
  });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(hero);
  video.controls = false;
  controls.hidden = false;
}

bindHero(document.querySelector('.lp-hero'));
