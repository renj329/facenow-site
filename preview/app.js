'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.2,.7,.2,1)';

function rise(el, y = 12, duration = 700, delay = 0) {
  if (reduced.matches) return;
  el.getAnimations().filter(a => a.id === 'rise').forEach(a => a.cancel());
  el.animate([{opacity: 0, translate: '0 ' + y + 'px'}, {opacity: 1, translate: '0 0'}],
    {id: 'rise', duration, delay, easing: ease, fill: 'backwards'});
}

function bindNavigation() {
  const header = one('.navigation');
  const toggle = one('.toggle');
  const menus = all('details', header);
  function showMenu(expanded) {
    header.classList.toggle('open', expanded);
    toggle.setAttribute('aria-expanded', expanded);
    if (!expanded) menus.forEach(menu => menu.open = false);
  }
  toggle.onclick = () => showMenu(!header.classList.contains('open'));
  menus.forEach(menu => {
    menu.addEventListener('toggle', () => {
      if (menu.open) menus.filter(other => other !== menu).forEach(other => other.open = false);
    });
  });
  document.addEventListener('click', e => {
    if (!header.contains(e.target) || e.target.closest('a')) showMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const opened = menus.find(menu => menu.open);
    if (opened && !header.classList.contains('open')) one('summary', opened).focus();
    else if (header.classList.contains('open')) toggle.focus();
    showMenu(false);
  });
  matchMedia('(max-width: 840px)').addEventListener('change', () => showMenu(false));
  new IntersectionObserver(([entry]) => {
    header.classList.toggle('fixed', !entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
  }).observe(one('.hero'));
}

function bindScenes() {
  const tabs = all('.tabs [role=tab]');
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  function select(index) {
    if (!panels[index].hidden) return;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    // Keep tab-switch animations on the children so they don't override scroll motion.
    for (const child of all('.scene-copy > *', panels[index])) rise(child, 12, 850);
    rise(one('.call', panels[index]), 20, 1100);
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => select(i);
    tab.onkeydown = event => {
      const next = {
        ArrowLeft: (i + tabs.length - 1) % tabs.length,
        ArrowRight: (i + 1) % tabs.length,
        Home: 0, End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next);
      tabs[next].focus();
    };
  });
}

// Share the visibility and pause state across both sides of a comparison.
function bindPlayback(frame, update) {
  let button = one('.playback', frame);
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'playback';
    button.setAttribute('aria-label', 'Pause video');
    frame.append(button);
  }
  let visible = false;
  let paused = reduced.matches;
  button.hidden = false;
  function refresh() {
    button.setAttribute('aria-pressed', paused);
    update(visible && !document.hidden && !paused);
  }
  button.onclick = () => {
    paused = !paused;
    refresh();
  };
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    refresh();
  });
  document.addEventListener('visibilitychange', refresh);
  new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    refresh();
  }).observe(frame);
  refresh();
  return () => {
    paused = true;
    refresh();
  };
}

function playVideo(video, pause) {
  video.play().catch(error => {
    if (error.name !== 'AbortError') pause();
  });
}

// Individual decoders may present on different refreshes even with identical
// playback clocks. Show matching frames together, retaining native playback
// when frame capture isn't available or the device can't keep up.
function pairFrames(videos, frameTime, originalStart) {
  if (!window.VideoFrame || !videos[0].requestVideoFrameCallback) return;
  const views = videos.map(video => {
    const canvas = document.createElement('canvas');
    canvas.hidden = true;
    canvas.setAttribute('aria-hidden', 'true');
    video.after(canvas);
    return canvas.getContext('2d', { alpha: false });
  });
  const pending = [new Map(), new Map()];
  let enabled = true;
  let missed = 0;
  function discardThrough(key) {
    for (const queue of pending) {
      for (const [index, frame] of queue) {
        if (index > key) continue;
        frame.close();
        queue.delete(index);
      }
    }
  }
  function clear() {
    missed = 0;
    discardThrough(Infinity);
  }
  function fallback() {
    enabled = false;
    clear();
    views.forEach(ctx => ctx?.canvas.remove());
  }
  videos.forEach((video, i) => {
    video.addEventListener('seeking', clear);
    video.addEventListener('pause', clear);
    function capture() {
      if (!enabled) return;
      video.requestVideoFrameCallback(capture);
      if (video.seeking || video.paused || video.readyState < 2) return;
      try {
        const frame = new VideoFrame(video);
        const key = Math.round((frame.timestamp / 1e6 - (i ? 0 : originalStart)) / frameTime);
        const queue = pending[i];
        queue.get(key)?.close();
        queue.set(key, frame);
        if (queue.size > 3) {
          const oldest = queue.keys().next().value;
          queue.get(oldest).close();
          queue.delete(oldest);
        }
        if (!pending[1 - i].has(key)) {
          if (++missed > 20) fallback();
          return;
        }
        missed = 0;
        views.forEach((ctx, j) => {
          const image = pending[j].get(key);
          const { canvas } = ctx;
          if (canvas.hidden) {
            const scale = Math.min(1, canvas.parentElement.clientWidth * devicePixelRatio / image.displayWidth);
            canvas.width = Math.round(image.displayWidth * scale);
            canvas.height = Math.round(image.displayHeight * scale);
            canvas.hidden = false;
          }
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        });
        // The faster decoder may already have supplied the next frame.
        discardThrough(key);
      } catch {
        fallback();
      }
    }
    video.requestVideoFrameCallback(capture);
  });
}

function bindVideos() {
  for (const frame of all('.hero, .call')) {
    const video = one('video', frame);
    const pause = bindPlayback(frame, active => {
      if (active) playVideo(video, pause);
      else video.pause();
    });
  }

  for (const frame of all('.compare')) {
    const slider = one('input', frame);
    slider.oninput = () => frame.style.setProperty('--split', slider.value + '%');
    const videos = all('video', frame);
    const [original, result] = videos;
    // In both 30 fps pairs, result frame 0 matches original frame 2.
    const frameTime = 1 / 30;
    const originalStart = 2 * frameTime;
    pairFrames(videos, frameTime, originalStart);
    let active = false;
    const stop = () => videos.forEach(video => video.pause());
    original.addEventListener('loadedmetadata', () => {
      original.currentTime = originalStart;
    });
    function playPair() {
      if (!active || videos.some(video => video.readyState < 3 || video.seeking)) return;
      videos.forEach(video => playVideo(video, pause));
    }
    const pause = bindPlayback(frame, enabled => {
      active = enabled;
      if (!active) return stop();
      videos.forEach(video => video.preload = 'auto');
      playPair();
    });
    for (const video of videos) {
      video.addEventListener('canplay', playPair);
      video.addEventListener('seeked', playPair);
      video.addEventListener('waiting', () => {
        if (video.readyState < 3) stop();
      });
      // Loop only the shared part of the two clips.
      video.addEventListener('ended', () => {
        if (!video.ended) return;
        stop();
        original.currentTime = originalStart;
        result.currentTime = 0;
      });
    }
    original.addEventListener('timeupdate', () => {
      if (!active || original.paused || result.paused || original.seeking || result.seeking) return;
      const target = Math.max(0, original.currentTime - originalStart);
      if (Math.abs(result.currentTime - target) > frameTime / 2) {
        stop();
        result.currentTime = target;
      }
    });
  }
}

function bindApiCarousel() {
  const section = one('.api-examples');
  const items = all('.api-list details', section);
  const preview = one('.api-preview', section);
  const videos = all('video', preview);
  let active = items.findIndex(item => item.open);
  let playing = false;
  let timer;

  function update() {
    clearTimeout(timer);
    timer = 0;
    videos.forEach((video, i) => {
      if (playing && i === active) playVideo(video, pause);
      else video.pause();
    });
  }

  function select(index) {
    const item = items[index];
    if (index === active) return;
    items.forEach(other => other.open = other === item);
    videos.forEach((video, i) => video.setAttribute('aria-hidden', i !== index));
    active = index;
    if (videos[active].readyState) videos[active].currentTime = 0;
    update();
  }

  const pause = bindPlayback(preview, enabled => {
    playing = enabled;
    update();
  });
  videos.forEach((video, i) => {
    video.addEventListener('playing', () => {
      if (playing && i === active && !timer) {
        timer = setTimeout(() => select((active + 1) % items.length), 5000);
      }
    });
  });
  items.forEach((item, index) => {
    one('summary', item).onclick = event => {
      event.preventDefault();
      select(index);
    };
  });
}

function bindDetails() {
  for (const item of all('.questions details')) {
    const title = one('summary', item);
    let transition;
    let expanded = item.open;
    title.onclick = event => {
      event.preventDefault();
      expanded = !expanded;
      const from = item.offsetHeight;
      transition?.cancel();
      if (reduced.matches) {
        item.open = expanded;
        return;
      }
      item.open = true;
      const to = expanded ? item.offsetHeight : title.offsetHeight + 1;
      item.style.overflow = 'hidden';
      transition = item.animate([{height: from + 'px'}, {height: to + 'px'}], {duration: 300, easing: ease});
      transition.onfinish = () => {
        item.open = expanded;
        item.style.overflow = '';
      };
      if (expanded) rise(one('p', item), 6, 260);
    };
  }
}

function bindScrollMotion() {
  const stacked = matchMedia('(max-width: 840px)');
  const targets = all('.hero-copy, .heading, .tabs, .scene-copy, .scene-art, .pair article, .steps, ' +
    '#faq h2, .questions details, #download h2, #download .actions, #api-title, .api-intro, .api-list, .api-preview')
    .map(el => ({el, opacity: 1, y: 0}));
  let frame = 0, lastTime = 0, started = false;

  // Use layout coordinates, never the position produced by the animation.
  function measure() {
    for (const state of targets) {
      const {el} = state;
      state.hidden = !el.offsetParent;
      if (state.hidden) continue;
      // The API text and image form one row on desktop, but enter separately on phones.
      const anchor = !stacked.matches && el.matches('.api-list, .api-preview') ? el.parentElement : el;
      let top = 0;
      for (let node = anchor; node; node = node.offsetParent) top += node.offsetTop;
      state.top = top;
      state.bottom = top + anchor.offsetHeight;
    }
    schedule();
  }

  function smooth(value) {
    const t = Math.max(0, Math.min(value, 1));
    return t * t * (3 - 2 * t);
  }

  function update(now) {
    frame = 0;
    if (document.hidden) return;
    const height = innerHeight;
    const scroll = scrollY;
    const dt = Math.max(0, Math.min(64, now - lastTime));
    const blend = started ? 1 - Math.exp(-dt / 160) : 1;
    lastTime = now;
    started = true;
    let moving = false;
    const focus = document.querySelector(':focus-visible');
    for (const state of targets) {
      if (state.hidden) continue;
      const {el, top, bottom} = state;
      const show = reduced.matches || el.contains(focus);
      // Try&Buy fades up between 94% and 48% of the viewport and out at the top.
      const enter = show ? 1 : smooth((height * .94 - (top - scroll)) / (height * .46));
      const exit = show ? 1 : smooth((bottom - scroll + height * .12) / (height * .24));
      const opacity = enter * exit;
      const y = 32 * (exit - enter);
      if (state.opacity === opacity && state.y === y) continue;
      state.opacity += (opacity - state.opacity) * blend;
      state.y += (y - state.y) * blend;
      if (show || (Math.abs(opacity - state.opacity) < .001 && Math.abs(y - state.y) < .05)) {
        state.opacity = opacity;
        state.y = y;
      } else moving = true;
      el.style.opacity = state.opacity === 1 ? '' : state.opacity;
      el.style.translate = state.y ? '0 ' + state.y + 'px' : '';
    }
    if (moving) frame = requestAnimationFrame(update);
  }

  function schedule() {
    if (frame || document.hidden) return;
    lastTime = performance.now() - 16;
    frame = requestAnimationFrame(update);
  }

  const sizes = new ResizeObserver(measure);
  all('main > section').forEach(section => sizes.observe(section));
  targets.forEach(({el}) => sizes.observe(el));
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else measure();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      document.getAnimations().filter(animation => animation.id === 'rise').forEach(animation => animation.finish());
    }
    schedule();
  });
  document.fonts.ready.then(measure);
  measure();
}

bindNavigation();
bindScenes();
bindVideos();
bindApiCarousel();
bindDetails();
bindScrollMotion();
