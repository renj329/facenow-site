const header = document.querySelector('header')
const hamburger = header.querySelector('.hamburger')
const menus = [...header.querySelectorAll('details')]
function closeMenus(except) {
  for (const menu of menus) if (menu !== except) menu.open = false
}
function setNav(open) {
  closeMenus()
  hamburger.setAttribute('aria-expanded', String(open))
  header.classList.toggle('expanded', open)
}
function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 48)
}
updateHeader()
window.addEventListener('scroll', updateHeader, {passive: true})
hamburger.addEventListener('click', () => setNav(!header.classList.contains('expanded')))
for (const menu of menus) {
  menu.querySelector('summary').addEventListener('click', () => {
    if (menu.classList.contains('downloads') && header.classList.contains('expanded')) setNav(false)
    closeMenus(menu)
  })
}
document.addEventListener('click', e => {
  if (!header.contains(e.target) || e.target.closest('a')) setNav(false)
})
header.addEventListener('focusout', e => {
  if (e.relatedTarget && !header.contains(e.relatedTarget)) setNav(false)
})
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  const active = menus.find(menu => menu.open)
  if (active) {
    closeMenus()
    active.querySelector('summary').focus()
  } else if (header.classList.contains('expanded')) {
    setNav(false)
    hamburger.focus()
  }
})
matchMedia('(max-width:960px)').addEventListener('change', () => setNav(false))

const stage = document.querySelector('.stage')
const camera = document.querySelector('#original')
const result = document.querySelector('#result')
const clips = [camera, result]
const playback = document.querySelector('.playback')
const effect = document.querySelector('.switch')
const pip = document.querySelector('.pip')
const scenes = document.querySelectorAll('[data-scene]')
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
let playing = !reduced.matches
let visible = false
let revision = 0

function updatePlayback() {
  const current = ++revision
  playback.setAttribute('aria-label', playing ? 'Pause demo' : 'Play demo')
  playback.querySelector('use').setAttribute('href', playing ? '#pause' : '#play')
  if (!visible || !playing || document.hidden) {
    clips.forEach(clip => clip.pause())
    return
  }
  Promise.all(clips.map(clip => clip.play())).catch(() => {
    if (revision !== current) return
    playing = false
    updatePlayback()
  })
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  updatePlayback()
}, {threshold: 0.15}).observe(stage)
document.addEventListener('visibilitychange', updatePlayback)
reduced.addEventListener('change', () => {
  playing = !reduced.matches
  updatePlayback()
})
playback.addEventListener('click', () => {
  playing = !playing
  updatePlayback()
})
// Original recordings run one frame longer than the processed calls.
result.addEventListener('timeupdate', () => {
  if (!result.paused && camera.readyState >= 2 && !camera.seeking &&
      Math.abs(camera.currentTime - result.currentTime) > 0.1) {
    camera.currentTime = result.currentTime
  }
})
function toggleEffect() {
  const originalShown = stage.classList.toggle('reverse')
  effect.setAttribute('aria-checked', String(!originalShown))
  pip.querySelector('span').textContent = originalShown ? 'FaceNow' : 'Your Camera'
  pip.setAttribute('aria-label', originalShown ? 'Show FaceNow in the large view' : 'Show original camera in the large view')
}
effect.addEventListener('click', toggleEffect)
pip.addEventListener('click', toggleEffect)
for (const button of scenes) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return
    for (const option of scenes) option.setAttribute('aria-pressed', String(option === button))
    for (const clip of clips) {
      const base = 'assets/' + button.dataset.scene + (clip === result ? '-on' : '')
      clip.poster = base + '.webp'
      clip.src = base + '.webm'
    }
    updatePlayback()
  })
}
