import '@fontsource-variable/archivo/wdth.css'
import './style.css'
import { createStage } from './stage.js'
import { createTape, pickVariant } from './tape.js'
import { randomSeed } from './rng.js'
import { sound, unlock, thud, wrong, rip } from './sound.js'
import { drawLabel, composeShare, rankFor, fmt } from './label.js'

const PENALTY = 2000
const HINT_AT = 14000
const $ = (id) => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch { /* mode privat */ } },
}

const canvas = $('stage')
const stage = createStage(canvas)
const { view } = stage

let state = 'title' // title -> intro -> play -> won -> result
let tape = null // gulungan di layar
let next = null // gulungan berikutnya, disiapkan lebih dulu supaya Mulai terasa instan
let challenge = readChallenge()
let spin = 0, spinVel = 0
let elevTarget = view.elev
let clock = 0 // waktu mulai fase sekarang
let startedAt = 0, misses = 0
let shake = 0
let result = null, shareFile = null
const layout = { x: 0, y: 0, fitW: 0.8, fitH: 0.6 }

// ---------- Tantangan lewat link: #seed.waktu ----------
function readChallenge() {
  const m = /^#([0-9a-z]{1,5})\.(\d{1,6})$/.exec(location.hash)
  if (!m) return null
  const seed = parseInt(m[1], 36)
  return seed > 0 && seed <= 0xffffff ? { seed, ms: Number(m[2]) * 10 } : null
}
const challengeUrl = (r) => `${location.origin}${location.pathname}#${r.seed.toString(36)}.${Math.round(r.ms / 10)}`

function freshSeed(avoid) {
  let s
  do s = randomSeed(); while (pickVariant(s).id === avoid)
  return s
}

// ---------- Gulungan ----------
function mount(t) {
  tape?.dispose()
  tape = t
  stage.setBackdrop(t.variant.bg)
  document.documentElement.style.setProperty('--bg', t.variant.bg)
  document.querySelector('meta[name=theme-color]').content = t.variant.bg
  stage.scene.add(t.group)
  view.lift = t.halfHeight * 0.9
  setHeight(0)
}

function setHeight(y) {
  tape.group.position.y = tape.halfHeight + y
  stage.setLift(y)
}

function prepareNext(seed) {
  next?.dispose()
  next = createTape(seed)
}

// ---------- Tata letak per fase ----------
function applyLayout(snap) {
  const wide = innerWidth > innerHeight * 1.1
  const target = {
    title: wide ? { x: 0.23, y: 0.02, fitW: 0.46, fitH: 0.72 } : { x: 0, y: 0.06, fitW: 0.86, fitH: 0.5 },
    result: wide ? { x: -0.22, y: 0.02, fitW: 0.5, fitH: 0.68 } : { x: 0, y: -0.23, fitW: 0.68, fitH: 0.4 },
  }[state] ?? { x: 0, y: 0.05, fitW: 1.02, fitH: 0.86 }
  Object.assign(layout, target)
  if (snap) Object.assign(view, target)
}

function setState(s) {
  state = s
  clock = performance.now()
  document.body.dataset.state = s
  for (const id of ['title', 'hud', 'result']) {
    const on = id === (s === 'title' ? 'title' : s === 'result' ? 'result' : 'hud')
    $(id).inert = !on
  }
  applyLayout()
}

// ---------- Alur permainan ----------
function start() {
  if (state !== 'title' && state !== 'result') return
  unlock()
  if (!next) prepareNext(challenge?.seed ?? freshSeed(tape.variant.id))
  mount(next)
  next = null
  misses = 0; result = null; shareFile = null
  spin = tape.startSpin + (calm ? 0 : 2.4)
  spinVel = 0
  elevTarget = 0.5
  $('time').textContent = '0,0'
  $('tape-name').textContent = tape.name
  $('note').textContent = challenge ? `Geser, lalu tap ujungnya. Kalahkan ${fmt(challenge.ms)} detik` : 'Geser untuk memutar, tap ujungnya'
  setState('intro')
}

const elapsed = () => performance.now() - startedAt + misses * PENALTY

function tap(px, py) {
  const hit = stage.pick(px, py, tape.group.children)
  if (!hit) return
  const onSurface = stage.pick(px, py, tape.pickables)
  if (onSurface && onSurface.distanceTo(hit) < 0.03 && tape.isTip(hit)) return win()
  misses++
  shake = 1
  wrong()
  navigator.vibrate?.(60)
  const f = $('penalty')
  f.style.left = `${px}px`; f.style.top = `${py}px`
  f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop')
  $('note').textContent = 'Bukan itu, +2 detik'
}

function win() {
  const ms = Math.round(elapsed() / 10) * 10
  result = { ms, misses, seed: tape.seed, tapeName: tape.name }
  if (challenge) {
    const diff = challenge.ms - ms
    result.versus = diff > 0 ? `Menang ${fmt(diff)} detik dari temanmu` : diff < 0 ? `Kalah ${fmt(-diff)} detik dari temanmu` : 'Seri sama temanmu'
  }
  const best = Number(store.get('best')) || Infinity
  result.isBest = ms < best
  if (result.isBest) store.set('best', ms)
  result.best = Math.min(best, ms)
  $('time').textContent = fmt(ms)
  $('note').textContent = 'Ketemu!'
  rip()
  navigator.vibrate?.([20, 30, 60])
  spinVel = 0
  setState('won')
}

function showResult() {
  const label = drawLabel(result)
  const [, rank, quip] = rankFor(result.ms / 1000)
  label.setAttribute('role', 'img')
  label.setAttribute('aria-label', `${result.tapeName}: ${fmt(result.ms)} detik. ${rank}. ${quip} ${result.versus ?? ''}`)
  $('label').replaceChildren(label)
  $('best').textContent = result.isBest ? 'Rekor baru kamu!' : `Rekor kamu: ${fmt(result.best)} detik`
  $('share').textContent = 'Bagikan'
  const photo = stage.snapshot(1080, 1350, { x: 0, y: -0.24, fitW: 0.74, fitH: 0.46 })
  composeShare(photo, label, location.host).toBlob((b) => {
    if (b) shareFile = new File([b], `ujung-selotip-${fmt(result.ms).replace(',', '.')}.png`, { type: 'image/png' })
  }, 'image/png')
  setState('result')
  $('share').focus({ preventScroll: true })
  // Tunggu animasi resi selesai, baru siapkan ronde berikutnya.
  setTimeout(() => { if (state === 'result' && !next) prepareNext(freshSeed(tape.variant.id)) }, 900)
}

// ---------- Share ----------
const shareText = () => `Aku nemu ujung ${result.tapeName.toLowerCase()} dalam ${fmt(result.ms)} detik. Gelar: ${rankFor(result.ms / 1000)[1]}. Coba kalahin:`

function flash(btn, msg) {
  const old = btn.dataset.text ??= btn.textContent
  btn.textContent = msg
  clearTimeout(btn.timer)
  btn.timer = setTimeout(() => { btn.textContent = old }, 1800)
}

async function copyChallenge(btn) {
  try {
    await navigator.clipboard.writeText(`${shareText()} ${challengeUrl(result)}`)
    flash(btn, 'Link tersalin')
  } catch {
    prompt('Salin link ini:', challengeUrl(result))
  }
}

async function share() {
  const text = `${shareText()} ${challengeUrl(result)}`
  const withFile = shareFile && navigator.canShare?.({ files: [shareFile], text })
  if (!navigator.share) return copyChallenge($('share'))
  try {
    await navigator.share(withFile ? { files: [shareFile], text } : { text })
  } catch (e) {
    if (e.name !== 'AbortError') copyChallenge($('share'))
  }
}

function save() {
  if (!shareFile) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(shareFile)
  a.download = shareFile.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

// ---------- Kontrol ----------
let drag = null
canvas.addEventListener('pointerdown', (e) => {
  if (drag || (state !== 'play' && state !== 'result')) return
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: false }
  spinVel = 0
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return
  drag.moved = true
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(1, e.timeStamp - drag.t)
  const ds = dx / stage.pixelsPerUnit()
  spin += ds
  spinVel = spinVel * 0.6 + (ds / dt) * 1000 * 0.4
  elevTarget = Math.max(0.12, Math.min(1.1, elevTarget + dy * 0.004))
  drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp
})
canvas.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const d = drag
  drag = null
  if (d.moved) { if (e.timeStamp - d.t > 80) spinVel = 0 }
  else if (state === 'play') tap(e.clientX, e.clientY)
})
canvas.addEventListener('pointercancel', () => { drag = null })

const keys = new Set()
addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow')) keys.add(e.key) })
addEventListener('keyup', (e) => keys.delete(e.key))
addEventListener('blur', () => keys.clear())

$('start').addEventListener('click', start)
$('again').addEventListener('click', () => {
  challenge = null
  history.replaceState(null, '', location.pathname)
  start()
})
$('share').addEventListener('click', share)
$('save').addEventListener('click', save)
$('copy').addEventListener('click', (e) => copyChallenge(e.currentTarget))
$('mute').addEventListener('click', () => {
  sound.muted = !sound.muted
  store.set('muted', sound.muted ? '1' : '')
  syncMute()
})
function syncMute() {
  $('mute').setAttribute('aria-pressed', sound.muted)
  $('mute').textContent = sound.muted ? 'Suara mati' : 'Suara nyala'
}
sound.muted = store.get('muted') === '1'
syncMute()
addEventListener('resize', () => { stage.resize(); applyLayout(true) })
addEventListener('hashchange', () => location.reload())

// ---------- Loop ----------
const ease = (t) => 1 - (1 - t) ** 3
let last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const t = (now - clock) / 1000
  const k = 1 - Math.exp(-dt * 7)

  if (state === 'title') {
    if (!calm) spin += dt * 0.35
  } else if (state === 'intro') {
    // Jatuh ke meja sambil berputar, lalu timer mulai.
    const D = calm ? 0.3 : 0.75, p = Math.min(1, t / D)
    const fall = calm ? 0 : p < 0.6 ? 2.2 * (1 - (p / 0.6) ** 2) : 0.16 * Math.sin(((p - 0.6) / 0.4) * Math.PI)
    if (p >= 0.6 && !tape.landed) { tape.landed = true; thud() }
    setHeight(fall)
    if (!calm) spin = tape.startSpin + 2.4 * (1 - ease(p))
    if (p >= 1) { setHeight(0); setState('play'); startedAt = performance.now() }
  } else if (state === 'play') {
    const ms = elapsed()
    $('time').textContent = (Math.floor(ms / 100) / 10).toFixed(1).replace('.', ',')
    if (keys.has('ArrowLeft')) spinVel = -2.2
    if (keys.has('ArrowRight')) spinVel = 2.2
    if (keys.has('ArrowUp')) elevTarget = Math.min(1.1, elevTarget + dt)
    if (keys.has('ArrowDown')) elevTarget = Math.max(0.12, elevTarget - dt)
    // Petunjuk: ujungnya mulai lepas dan bergerak sedikit.
    const wait = now - startedAt - HINT_AT
    if (wait > 0) {
      if (!tape.hinted) { tape.hinted = true; $('note').textContent = 'Petunjuk: ujungnya mulai ngelupas dikit' }
      tape.setPeel(Math.min(1, wait / 2000) * (0.17 + (calm ? 0 : 0.05 * Math.sin(now / 160))))
    }
  } else if (state === 'won') {
    // Putar ujung ke depan, lalu kelupas.
    const goal = -Math.PI * 0.42
    const diff = Math.atan2(Math.sin(goal - spin), Math.cos(goal - spin))
    spin += diff * k
    elevTarget = 0.62
    tape.setPeel(1.12 * ease(Math.min(1, t / 0.8)))
    if (t > 1.15) showResult()
  }

  if (!drag) { spin += spinVel * dt; spinVel *= Math.exp(-dt * 3.2) }
  shake = Math.max(0, shake - dt * 3)
  tape.group.rotation.y = spin
  tape.group.position.x = calm ? 0 : Math.sin(shake * 22) * shake * 0.05
  view.elev += (elevTarget - view.elev) * (1 - Math.exp(-dt * 14))
  for (const key in layout) view[key] += (layout[key] - view[key]) * k
  stage.render()
}

async function boot() {
  // Font dipakai juga di tekstur dan resi, jadi tunggu dulu (maksimal 2 detik).
  await Promise.race([
    Promise.all([document.fonts.load('900 40px "Archivo Variable"'), document.fonts.load('500 40px "Archivo Variable"')]),
    new Promise((r) => setTimeout(r, 2000)),
  ]).catch(() => {})
  mount(createTape(freshSeed()))
  if (challenge) $('challenge').textContent = `Temanmu nemu ujungnya dalam ${fmt(challenge.ms)} detik. Gulungannya sama persis. Berani?`
  setState('title')
  applyLayout(true)
  requestAnimationFrame(frame)
  document.body.classList.add('ready')
  setTimeout(() => { if (!next && state === 'title') prepareNext(challenge?.seed ?? freshSeed(tape.variant.id)) }, 300)
}
boot()

if (import.meta.env.DEV) {
  window.__game = {
    get state() { return state }, get tape() { return tape }, get result() { return result }, get shareFile() { return shareFile },
    set spin(v) { spin = v }, get spin() { return spin },
    load(seed) { next?.dispose(); next = createTape(seed) },
    stage,
  }
}
