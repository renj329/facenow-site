'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.2,.7,.25,1)';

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
  const tabs = all('.demo > .tabs button');
  const modes = all('.camera-mode button');
  const inset = one('.inset');
  const scenes = [
    {
      description: one('.scene-copy p').textContent,
      feeds: ['LiveRedFeltMonster', 'YourCameraPinkHairOriginal'],
      labels: ['Red felt monster waving', 'Original caller waving'],
      guest: 'FriendRemoteCamera'
    },
    {
      description: 'Switch between your camera and FaceNow to see how the blue felt character follows your expressions during a meeting.',
      feeds: ['FaceNowOnBlueFeltLady', 'FriendRemoteCamera'],
      labels: ['Blue felt character in a meeting', 'Original meeting guest'],
      guest: 'SocialCallYourCamera'
    }
  ];
  let index = 0;
  let original = 0;
  function render() {
    const scene = scenes[index];
    modes.forEach((button, i) => button.setAttribute('aria-pressed', i === 1 - original));
    const source = name => '../assets/site/' + name + '.webp';
    one('.caller').src = source(scene.feeds[original]);
    one('.caller').alt = scene.labels[original];
    one('.guest img').src = source(scene.guest);
    one('img', inset).src = source(scene.feeds[1 - original]);
    one('.badge', inset).textContent = original ? 'FaceNow' : 'Original';
    inset.setAttribute('aria-pressed', Boolean(original));
    rise(one('.call'), 8, 360);
    rise(inset, 10, 410, 60);
  }
  tabs.forEach((tab, i) => tab.onclick = () => {
    if (index === i) return;
    tabs.forEach(item => item.setAttribute('aria-pressed', item === tab));
    index = i;
    original = 0;
    one('.scene-copy h3').textContent = tab.textContent;
    one('.scene-copy p').textContent = scenes[i].description;
    rise(one('.scene-copy'), 8, 320);
    render();
  });
  modes.forEach((button, i) => button.onclick = () => {
    if (original === 1 - i) return;
    original = 1 - i;
    render();
  });
  inset.onclick = () => {
    original = 1 - original;
    render();
  };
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
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (target.matches('.questions') && CSS.supports('animation-timeline: view()')) continue;
      const sequence = target.matches('.steps, .pair, .scene-art, .questions');
      if (sequence) {
        Array.from(target.children).forEach((el, i) => rise(el, 20, 850, i * (target.matches('.questions') ? 45 : 120)));
      } else {
        rise(target, target.matches('.heading, h2') ? 32 : 12, 800);
      }
    }
  }, {rootMargin: '0px 0px -4% 0px'});
  all('.heading,.tabs,.scene-art,.pair,.steps,.wrap > h2,.api-intro,.api-examples,.questions,#download .actions').forEach(el => observer.observe(el));
}

bindNavigation();
bindScenes();
bindComparisons();
bindDetails();
bindMotion();
