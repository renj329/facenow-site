'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.2,.7,.2,1)';

function rise(el, y = 12, duration = 700, delay = 0) {
  if (reduced.matches) return;
  el.animate([{opacity: 0, translate: '0 ' + y + 'px'}, {opacity: 1, translate: '0 0'}],
    {duration, delay, easing: ease, fill: 'backwards'});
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
    rise(one('.inset', panel), 20, 1100, 180);
  }
  function select(index) {
    if (!panels[index].hidden) return;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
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
    const panel = panels[i];
    const inset = one('.inset', panel);
    const call = one('.call', panel);
    const camera = one('img', inset);
    const result = one('img', call);
    const description = result.alt;
    inset.onclick = () => {
      const original = inset.getAttribute('aria-pressed') === 'false';
      // Move the loaded images without fetching them again.
      call.append(original ? camera : result);
      inset.prepend(original ? result : camera);
      camera.alt = original ? 'Original camera' : '';
      result.alt = original ? '' : description;
      one('.badge', inset).textContent = original ? 'FaceNow' : 'Original';
      inset.setAttribute('aria-pressed', original);
      rise(call, 8, 380);
      rise(inset, 10, 420, 60);
    };
  });
  const firstView = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    firstView.disconnect();
    panels.forEach(panel => all('img', panel).forEach(img => img.loading = 'eager'));
    reveal(panels.find(panel => !panel.hidden));
  }, {threshold: .15});
  firstView.observe(one('.demo'));
}

function bindComparisons() {
  for (const frame of all('.compare')) {
    const slider = one('input', frame);
    slider.oninput = () => frame.style.setProperty('--split', slider.value + '%');
  }
}

function bindDetails() {
  for (const item of all('.api-list details')) {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      for (const other of all('.api-list details')) {
        if (other !== item) other.open = false;
      }
      const id = one('summary', item).getAttribute('aria-controls');
      all('.api-preview img').forEach(image => image.hidden = image.id !== id);
      rise(one('p', item), 6, 260);
    });
  }
  for (const item of all('.questions details')) {
    const title = one('summary', item);
    let transition;
    let expanded = false;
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
      transition = item.animate([{height: from + 'px'}, {height: to + 'px'}], {duration: 320, easing: ease});
      transition.onfinish = () => {
        item.open = expanded;
        item.style.overflow = '';
      };
      if (expanded) rise(one('p', item), 6, 260);
    };
  }
}

function bindMotion() {
  const once = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      once.unobserve(target);
      if (target.matches('.steps, .pair')) {
        Array.from(target.children).forEach((el, i) => rise(el, 20, 850, i * 120));
      } else {
        rise(target, 12, 1000);
      }
    }
  }, {rootMargin: '0px 0px -6% 0px'});
  all('.tabs,.steps,.pair,#download .actions').forEach(el => once.observe(el));

  // Follow the Try&Buy reveal from 94% to 48% of the viewport.
  const targets = all('.hero-copy,.heading,.scene-art,.wrap > h2,.api-intro,.api-examples,.questions details')
    .map(el => ({el, offset: 0, opacity: 1}));
  const smooth = t => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  };
  let pending = 0, last = 0;
  function schedule() {
    if (!pending && !document.hidden) pending = requestAnimationFrame(update);
  }
  function update(now) {
    pending = 0;
    const height = innerHeight;
    const progress = !last || reduced.matches ? 1 : 1 - Math.exp(-Math.min(now - last, 64) / 160);
    last = now;
    // Read all positions before updating transforms to avoid forced layouts.
    const positions = targets.map(({el, offset}) => {
      if (reduced.matches || el.hidden || el.contains(document.activeElement)) return [1, 0];
      const rect = el.getBoundingClientRect();
      if (!rect.height) return [1, 0];
      // On phones, finish the reveal by the time the whole camera is visible.
      const distance = innerWidth <= 840 && el.matches('.scene-art')
        ? Math.min(height * .46, rect.height * .65)
        : height * .46;
      const enter = smooth((height * .94 - rect.top + offset) / distance);
      const exit = smooth((rect.bottom - offset + height * .12) / (height * .24));
      return [enter * exit, 32 * (exit - enter)];
    });
    targets.forEach((state, i) => {
      const [opacity, offset] = positions[i];
      if (state.opacity === opacity && state.offset === offset) return;
      state.opacity += (opacity - state.opacity) * progress;
      state.offset += (offset - state.offset) * progress;
      if (Math.abs(opacity - state.opacity) < .001 && Math.abs(offset - state.offset) < .05) {
        state.opacity = opacity;
        state.offset = offset;
      } else schedule();
      state.el.style.opacity = state.opacity;
      state.el.style.translate = '0 ' + state.offset + 'px';
    });
  }
  const sizes = new ResizeObserver(schedule);
  all('.wrap, .scene-art, .questions details').forEach(el => sizes.observe(el));
  for (const type of ['scroll', 'resize', 'focusin', 'focusout', 'pageshow']) {
    window.addEventListener(type, schedule, {passive: true});
  }
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  schedule();
}

bindNavigation();
bindScenes();
bindComparisons();
bindDetails();
bindMotion();
