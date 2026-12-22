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
    // The first scroll reveal handles panels that haven't entered yet.
    const copy = one('.scene-copy', panels[index]);
    const art = one('.scene-art', panels[index]);
    if (!copy.classList.contains('waiting')) rise(copy, 12, 850);
    if (!art.classList.contains('waiting')) rise(art, 20, 1100);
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
  // Only the trigger follows the viewport. A small scroll reversal must not
  // reverse a heading or leave it half transparent when scrolling stops.
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, boundingClientRect} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.classList.remove('waiting');
      if (boundingClientRect.top < 0 || target.matches(':focus-within')) continue;

      if (target.matches('.heading, #faq h2, #download h2, #api-title')) {
        rise(target, 12, 850);
      } else if (target.matches('.scene-art')) {
        rise(target, 20, 1100, 100);
      } else if (target.matches('.tabs, .scene-copy, .api-intro, #download .actions')) {
        rise(target, 12, 1000, 100);
      } else {
        rise(target, 20, 850, 100);
      }
    }
  }, {rootMargin: '0px 0px -' + Math.round(innerHeight * .06) + 'px 0px'});

  const targets = all('.heading, .tabs, .scene:not([hidden]) .scene-copy, .scene:not([hidden]) .scene-art, ' +
    '.pair article, .steps, #faq h2, .questions details, #download h2, #download .actions, #api-title, .api-intro, .api-examples');
  if (!reduced.matches) {
    for (const target of targets) {
      target.classList.add('waiting');
      observer.observe(target);
    }
  }

  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    observer.disconnect();
    targets.forEach(target => target.classList.remove('waiting'));
    document.getAnimations().filter(animation => animation.id === 'rise').forEach(animation => animation.finish());
  });
}

bindNavigation();
bindScenes();
bindComparisons();
bindApiCarousel();
bindDetails();
bindMotion();
