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
  function reveal(panel) {
    rise(one('.scene-copy p', panel), 12, 850);
    rise(one('.call', panel), 20, 1100);
  }
  function select(index) {
    if (!panels[index].hidden) return;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    firstView.unobserve(one('.scene-art', panels[index]));
    reveal(panels[index]);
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
  // Observe the media itself so the animation cannot finish above the fold.
  const firstView = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      firstView.unobserve(entry.target);
      reveal(entry.target.closest('.scene'));
    }
  });
  panels.forEach(panel => firstView.observe(one('.scene-art', panel)));
}

function bindComparisons() {
  for (const frame of all('.compare')) {
    const slider = one('input', frame);
    slider.oninput = () => frame.style.setProperty('--split', slider.value + '%');
  }
}

function bindApiCarousel() {
  const section = one('.api-examples');
  const items = all('.api-list details', section);
  const images = all('.api-preview img', section);
  const playback = one('.api-playback', section);
  let active = items.findIndex(item => item.open);
  let inView = false;
  let timer;

  function schedule() {
    clearTimeout(timer);
    playback.hidden = reduced.matches;
    if (!inView || document.hidden || reduced.matches || playback.ariaPressed === 'true') return;
    timer = setTimeout(() => select((active + 1) % items.length), 5000);
  }

  function select(index) {
    const item = items[index];
    const id = one('summary', item).getAttribute('aria-controls');
    items.forEach(other => other.open = other === item);
    images.forEach(image => image.setAttribute('aria-hidden', image.id !== id));
    active = index;
    schedule();
  }

  items.forEach((item, index) => {
    one('summary', item).onclick = event => {
      event.preventDefault();
      select(index);
    };
  });
  playback.onclick = () => {
    playback.ariaPressed = playback.ariaPressed === 'true' ? 'false' : 'true';
    schedule();
  };
  const observer = new IntersectionObserver(entries => {
    inView = entries.at(-1).intersectionRatio >= .2;
    schedule();
  }, {threshold: .2});
  observer.observe(section);
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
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

function bindMotion() {
  // Titles and the surfaces beneath them follow the same scroll curve.
  // Move a row as a unit. On narrow screens each stacked card has its own start.
  const stacked = matchMedia('(max-width: 680px)');
  const groups = all('.hero-copy, .heading, .pair, .pair article, .steps, #faq h2, .questions details, .download-copy, #developers header, .api-examples')
    .map(el => ({
      el, offset: 0, opacity: 1,
      row: el.matches('.pair'), card: el.matches('.pair article')
    }));

  const smooth = t => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  };
  let pending = 0, last = 0, started = false;
  function schedule() {
    if (pending || document.hidden) return;
    last = performance.now() - 16;
    pending = requestAnimationFrame(update);
  }
  function update(now) {
    pending = 0;
    if (document.hidden) return;
    const height = innerHeight;
    const progress = !started || reduced.matches ? 1 : 1 - Math.exp(-Math.min(now - last, 64) / 160);
    last = now;
    started = true;
    const positions = groups.map(({el, row, card, offset}) => {
      if (reduced.matches || (row && stacked.matches) || (card && !stacked.matches)
          || el.matches(':has(:focus-visible)')) return [1, 0];
      const rect = el.getBoundingClientRect();
      // Remove our own translation before measuring the natural scroll position.
      const enter = smooth((height * .94 - rect.top + offset) / (height * .46));
      const exit = smooth((rect.bottom - offset + height * .12) / (height * .24));
      return [enter * exit, 32 * (exit - enter)];
    });
    let moving = false;
    groups.forEach((state, i) => {
      const [opacity, offset] = positions[i];
      if (state.opacity === opacity && state.offset === offset) return;
      state.opacity += (opacity - state.opacity) * progress;
      state.offset += (offset - state.offset) * progress;
      if (Math.abs(opacity - state.opacity) < .001 && Math.abs(offset - state.offset) < .05) {
        state.opacity = opacity;
        state.offset = offset;
      } else moving = true;
      state.el.style.opacity = state.opacity === 1 ? '' : state.opacity;
      state.el.style.translate = state.offset ? '0 ' + state.offset + 'px' : '';
    });
    if (moving) pending = requestAnimationFrame(update);
  }

  const sizes = new ResizeObserver(schedule);
  groups.forEach(({el}) => sizes.observe(el));
  sizes.observe(one('.demo'));
  for (const type of ['scroll', 'resize', 'focusin', 'focusout', 'pageshow']) {
    window.addEventListener(type, schedule, {passive: true});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(pending);
      pending = 0;
    } else schedule();
  });
  reduced.addEventListener('change', schedule);
  document.fonts.ready.then(schedule);
  update(performance.now());

  // The tab strip and its supporting copy enter once, like the reference site.
  const intro = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < .1) continue;
      intro.unobserve(entry.target);
      entry.target.classList.remove('waiting');
      rise(entry.target, 12, 1000);
    }
  }, {threshold: .1});
  all('.demo .heading p, .tabs').forEach(el => {
    if (!reduced.matches) el.classList.add('waiting');
    intro.observe(el);
  });
}

bindNavigation();
bindScenes();
bindComparisons();
bindApiCarousel();
bindDetails();
bindMotion();
