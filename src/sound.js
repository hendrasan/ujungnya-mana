// Semua suara dibuat langsung dengan WebAudio, tanpa file.
let ctx = null
let noise = null
export const sound = { muted: false }

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  ctx.resume()
}

function burst(at, dur, freq, q, vol) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = noise
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(f).connect(g).connect(ctx.destination)
  src.start(at, Math.random()); src.stop(at + dur)
}

function tone(at, dur, from, to, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + dur)
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(ctx.destination)
  o.start(at); o.stop(at + dur)
}

const play = (fn) => (...a) => { if (ctx && !sound.muted) fn(ctx.currentTime + 0.01, ...a) }

export const thud = play((t) => { tone(t, 0.16, 150, 55, 0.5); burst(t, 0.08, 500, 0.8, 0.35) })
export const wrong = play((t) => { tone(t, 0.12, 210, 120, 0.25); tone(t + 0.11, 0.18, 150, 85, 0.25) })
// "Sreeet": rentetan sobekan pendek yang makin rapat dan makin tinggi.
export const rip = play((t) => {
  for (let s = 0; s < 0.3; s += 0.011) burst(t + s, 0.03, 1500 + s * 3200 + Math.random() * 900, 0.9, 0.16 + Math.random() * 0.2)
})
// Satu "kresek" pendek, dipanggil berulang selama selotip ditarik.
export const crackle = play((t, len) => burst(t, 0.035, 1400 + len * 2200 + Math.random() * 900, 0.9, 0.14 + Math.random() * 0.2))
export const done = play((t) => { tone(t, 0.14, 660, 670, 0.14); tone(t + 0.12, 0.35, 990, 1000, 0.14) })
