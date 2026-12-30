import '@fontsource-variable/archivo/wdth.css'
import { inject } from '@vercel/analytics'
import './style.css'
import { createStage } from './stage.js'
import { createTape, pickVariant } from './tape.js'
import { randomSeed } from './rng.js'
import { sound, unlock, thud, wrong, rip, crackle, done } from './sound.js'
import { drawLabel, composeShare, rankFor, scoreFor, fmt } from './label.js'

const PENALTY = 3000
const HINT_AT = 20000
// Tarikan
const PULL_FROM = 0.6, PULL_TO = 2.4 // panjang selotip yang lepas, di awal dan di akhir
const ATTACH = 1.5 // arah titik lepas di gulungan; selotip menjulur ke kiri
const SKEW = 0.3 // kemiringan selotip saat skew = 1
const $ = (id) => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch { /* mode privat */ } },
}

const canvas = $('stage')
const stage = createStage(canvas)
const { view } = stage

let state = 'title' // title -> intro -> play -> pull -> won -> result
let tape = null // gulungan di layar
let next = null // gulungan berikutnya, disiapkan lebih dulu supaya Mulai terasa instan
let challenge = readChallenge()
let spin = 0, spinVel = 0
let elevTarget = view.elev
let clock = 0 // waktu mulai fase sekarang
let startedAt = 0, misses = 0
let pull = null // tarikan yang sedang jalan
let lifted = 0 // gulungan diangkat dari meja selama ditarik
let shake = 0
let result = null, shareFile = null
const layout = { x: 0, y: 0, fitW: 0.8, fitH: 0.6 }

// ---------- Tantangan lewat link: #seed-skor ----------
function readChallenge() {
  const m = /^#([0-9a-z]{1,5})-(\d{1,4})$/.exec(location.hash)
  if (!m) return null
  const seed = parseInt(m[1], 36)
  return seed > 0 && seed <= 0xffffff ? { seed, score: Math.min(1000, Number(m[2])) } : null
}
const challengeUrl = (r) => `${location.origin}${location.pathname}#${r.seed.toString(36)}-${r.score}`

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
  pull = null
  lifted = 0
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
    result: wide ? { x: -0.12, y: 0.02, fitW: 0.32, fitH: 0.5 } : { x: 0.13, y: -0.24, fitW: 0.62, fitH: 0.36 },
    pull: wide ? { x: 0.1, y: -0.09, fitW: 0.42, fitH: 0.56 } : { x: 0.15, y: -0.08, fitW: 0.68, fitH: 0.6 },
  }[state === 'won' ? 'pull' : state] ?? { x: 0, y: 0.05, fitW: 1.02, fitH: 0.86 }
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
  $('note').textContent = challenge ? `Geser, lalu tap ujungnya. Kalahkan ${challenge.score} poin` : 'Geser untuk memutar, tap ujungnya'
  setState('intro')
}

const elapsed = () => performance.now() - startedAt + misses * PENALTY

function tap(px, py) {
  const hit = stage.pick(px, py, tape.group.children)
  if (!hit) return
  const onSurface = stage.pick(px, py, tape.pickables)
  if (onSurface && onSurface.distanceTo(hit) < 0.03 && tape.isTip(hit)) return grab()
  misses++
  shake = 1
  wrong()
  navigator.vibrate?.(60)
  popPenalty(px, py)
  $('note').textContent = 'Bukan itu, +3 detik'
}

function popPenalty(px, py) {
  const f = $('penalty')
  f.style.left = `${px}px`; f.style.top = `${py}px`
  f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop')
}

// Ujung ketemu: waktu berhenti. Sekarang tarik ke kiri mengikuti garis di layar.
function grab() {
  const ms = Math.round(elapsed() / 10) * 10
  rip()
  navigator.vibrate?.(20)
  spinVel = 0
  elevTarget = 0.42
  // len: 0..1 sejauh mana tertarik. y: posisi tangan dari garis tengah (piksel, ke bawah positif).
  // skew: melenceng dari garis, ke atas (+) atau ke bawah (-). error: jumlah melenceng sepanjang tarikan.
  pull = { ms, len: 0, y: 0, skew: 0, shown: 0, error: 0, peel: 0, tick: 0, trace: [] }
  drawGuide()
  setState('pull')
  $('tape-name').textContent = `Ketemu dalam ${fmt(ms)} detik. Kerapian:`
  $('time').textContent = '100%'
  $('note').textContent = 'Tarik bulatannya ke kiri, ikuti garis'
}

// Rata-rata melenceng 0,05 (sekitar 3 piksel) masih dianggap sempurna; 0,5 ke atas nilainya nol.
const neatness = () => Math.round(100 * Math.max(0, Math.min(1, 1 - (pull.error / Math.max(pull.len, 0.1) - 0.05) / 0.45)))

// Letak garis di layar: mulai dari kanan, w = panjang tarikan penuh, h = tinggi satu gelombang.
function lane() {
  const w = Math.min(innerWidth * 0.72, 620)
  return { x: (innerWidth + w) / 2, y: innerHeight * 0.77, w, h: Math.min(64, innerHeight * 0.075) }
}
const guideY = (len) => tape.guide(len) * lane().h

function drawGuide() {
  const g = lane(), q = (sel) => document.querySelector(`#guide ${sel}`)
  const pts = Array.from({ length: 61 }, (_, i) => `${g.x - (g.w * i) / 60} ${g.y + guideY(i / 60)}`)
  for (const sel of ['.lane', '.center']) q(sel).setAttribute('d', `M${pts.join('L')}`)
  q('.trace').setAttribute('d', pull.trace.length > 1 ? `M${pull.trace.map(([l, y]) => `${g.x - g.w * l} ${g.y + y}`).join('L')}` : '')
  q('.knob').setAttribute('transform', `translate(${g.x - g.w * pull.len} ${g.y + pull.y})`)
}

// Tangan pindah ke (len, y). Selotip tidak bisa balik, jadi hanya gerakan maju yang dinilai.
function pullTo(len, y) {
  const p = pull, from = p.len, y0 = p.y
  len = Math.max(from, Math.min(1, len))
  // Dinilai per potongan kecil, supaya tarikan secepat apa pun tetap adil.
  const n = Math.ceil((len - from) * 200)
  for (let i = 1; i <= n; i++) {
    const l = from + ((len - from) * i) / n, yi = y0 + ((y - y0) * i) / n
    p.skew = Math.max(-1.3, Math.min(1.3, (guideY(l) - yi) / lane().h))
    p.error += (Math.abs(p.skew) * (len - from)) / n
    p.trace.push([l, yi])
    tape.recordTear(PULL_FROM + (PULL_TO - PULL_FROM) * l, p.skew * 1.4)
  }
  p.len = len
  p.y = y
  if (n && performance.now() - p.tick > 45) { p.tick = performance.now(); crackle(len) }
  if (p.len > 0) $('time').textContent = `${neatness()}%`
  drawGuide()
  if (p.len >= 0.995) win()
}

function updatePull(dt) {
  const dy = (keys.has('ArrowDown') - keys.has('ArrowUp')) * dt * 160
  const dl = keys.has('ArrowLeft') ? dt * 0.3 : 0
  if (dl || dy) pullTo(pull.len + dl, pull.y + dy)
}

function win() {
  const { ms } = pull, neat = neatness()
  const score = scoreFor(ms, neat)
  result = { ms, neat, score, misses, seed: tape.seed, tapeName: tape.name }
  if (challenge) {
    const diff = score - challenge.score
    result.versus = diff > 0 ? `Menang ${diff} poin dari temanmu!` : diff < 0 ? `Kalah ${-diff} poin dari temanmu.` : 'Seri sama temanmu.'
  }
  const best = Number(store.get('best-skor')) || 0
  result.isBest = score > best
  if (result.isBest) store.set('best-skor', score)
  result.best = Math.max(best, score)
  $('note').textContent = neat >= 85 ? 'Mulus!' : neat >= 60 ? 'Lumayan rapi' : neat >= 30 ? 'Yah, mencong' : 'Waduh, berantakan'
  done()
  navigator.vibrate?.([20, 30, 60])
  drag = null
  setState('won')
}

function showResult() {
  const label = drawLabel(result)
  const [rank, quip] = rankFor(result)
  label.setAttribute('role', 'img')
  label.setAttribute('aria-label', `${result.tapeName}: ${result.score} poin. Nemu ujung ${fmt(result.ms)} detik, tarikan ${result.neat}% rapi. ${rank}. ${quip} ${result.versus ?? ''}`)
  $('label').replaceChildren(label)
  $('best').textContent = result.isBest ? 'Rekor baru kamu!' : `Rekor kamu: ${result.best} poin`
  $('share').textContent = 'Bagikan'
  const photo = stage.snapshot(1080, 1350, { x: 0.14, y: -0.25, fitW: 0.66, fitH: 0.42 })
  composeShare(photo, label, location.host).toBlob((b) => {
    if (b) shareFile = new File([b], `ujung-selotip-${result.score}.png`, { type: 'image/png' })
  }, 'image/png')
  setState('result')
  $('share').focus({ preventScroll: true })
  // Tunggu animasi resi selesai, baru siapkan ronde berikutnya.
  setTimeout(() => { if (state === 'result' && !next) prepareNext(freshSeed(tape.variant.id)) }, 900)
}

// ---------- Share ----------
const shareText = () => `${result.score} poin! Nemu ujung ${result.tapeName.toLowerCase()} dalam ${fmt(result.ms)} detik, tarikan ${result.neat}% rapi. Gelar: ${rankFor(result)[0]}. Coba kalahin:`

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
  if (drag || !['play', 'pull', 'result'].includes(state)) return
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: false, len: pull?.len, y1: pull?.y }
  spinVel = 0
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  if (state === 'pull') {
    pullTo(drag.len + (drag.x0 - e.clientX) / lane().w, drag.y1 + e.clientY - drag.y0)
    return
  }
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
addEventListener('resize', () => { stage.resize(); applyLayout(true); if (state === 'pull') drawGuide() })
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
      tape.setPeel(Math.min(1, wait / 2000) * (0.36 + (calm ? 0 : 0.07 * Math.sin(now / 160))))
    }
  } else if (state === 'pull') {
    updatePull(dt)
  } else if (state === 'won') {
    pull.skew = 0
    if (t > 0.9) showResult()
  }

  if (pull) {
    // Titik lepas selalu di arah yang sama, jadi gulungan ikut berputar saat ditarik.
    pull.shown += (pull.skew - pull.shown) * (1 - Math.exp(-dt * (state === 'won' ? 5 : 12)))
    pull.peel += (PULL_FROM + (PULL_TO - PULL_FROM) * pull.len - pull.peel) * (1 - Math.exp(-dt * 14))
    if (state !== 'result') {
      const goal = -pull.peel - ATTACH
      spin += Math.atan2(Math.sin(goal - spin), Math.cos(goal - spin)) * (1 - Math.exp(-dt * 12))
      tape.setPeel(pull.peel, 1.05, pull.shown * SKEW)
    }
    lifted += ((state === 'pull' ? 0.6 : 0) - lifted) * k
    setHeight(lifted)
    view.lift = tape.halfHeight * 0.9 + lifted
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
  if (challenge) $('challenge').textContent = `Temanmu dapat ${challenge.score} poin. Gulungannya sama persis. Berani?`
  setState('title')
  applyLayout(true)
  requestAnimationFrame(frame)
  document.body.classList.add('ready')
  setTimeout(() => { if (!next && state === 'title') prepareNext(challenge?.seed ?? freshSeed(tape.variant.id)) }, 300)
}
boot()

// Hitung kunjungan di Vercel. Tidak jalan saat npm run dev.
if (import.meta.env.PROD) inject()

if (import.meta.env.DEV) {
  window.__game = {
    get state() { return state }, get tape() { return tape }, get result() { return result }, get pull() { return pull }, get shareFile() { return shareFile },
    set spin(v) { spin = v }, get spin() { return spin },
    load(seed) { next?.dispose(); next = createTape(seed) },
    stage,
  }
}
