// Resi hasil: digambar sekali di canvas, dipakai di layar dan di gambar share.
const FONT = '"Archivo Variable", sans-serif'
const INK = '#171614'
export const LABEL_W = 1000, LABEL_H = 640

// Baris: cepat (< 10 detik), sedang (<= 25 detik), lambat. Kolom: rapi (>= 85%), sedang (>= 50%), berantakan.
const RANKS = [
  [
    ['Kuku Dewa', 'Selotip takut sama kamu.'],
    ['Kurir Kejar Target', 'Cepat dulu, rapi belakangan.'],
    ['Tangan Hulk', 'Nemunya cepat, nariknya emosi.'],
  ],
  [
    ['Tukang Paket Senior', 'Seratus paket sehari, aman.'],
    ['Admin Olshop', 'Lumayan lah, yang penting paketnya sampai.'],
    ['Anak Kos Biasa', 'Miring dikit, asal nempel.'],
  ],
  [
    ['Ahli Bungkus Kado', 'Lama, tapi rapi.'],
    ['Tim Muter-Muter', 'Ujungnya dilewatin terus, untung ketemu.'],
    ['Korban Selotip', 'Nyarinya lama, pas ditarik malah sobek.'],
  ],
]
export const rankFor = ({ ms, neat }) => RANKS[ms < 10000 ? 0 : ms <= 25000 ? 1 : 2][neat >= 85 ? 0 : neat >= 50 ? 1 : 2]
// Dua faktor, masing-masing 500 poin. Poin kecepatan jadi separuh tiap 12 detik setelah 3 detik pertama.
export const scoreFor = (ms, neat) => Math.round(500 * 2 ** (-Math.max(0, ms / 1000 - 3) / 12) + 5 * neat)
export const fmt = (ms) => (ms / 1000).toFixed(2).replace('.', ',')

function text(ctx, s, x, y, { size, weight = 500, width = 'normal', align = 'left', max }) {
  ctx.fontStretch = width
  ctx.font = `${weight} ${size}px ${FONT}`
  ctx.textAlign = align
  ctx.fillText(s, x, y, max)
  return ctx.measureText(s).width
}

export function drawLabel(result) {
  const c = document.createElement('canvas')
  c.width = LABEL_W; c.height = LABEL_H
  const ctx = c.getContext('2d')
  const [rank, quip] = rankFor(result)
  const L = 44, R = LABEL_W - 44

  ctx.fillStyle = '#fdfcf8'
  ctx.beginPath(); ctx.roundRect(0, 0, LABEL_W, LABEL_H, 14); ctx.fill()
  ctx.fillStyle = ctx.strokeStyle = INK
  ctx.lineWidth = 4
  const rule = (y) => { ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke() }

  text(ctx, 'Ujungnya Mana?', L, 84, { size: 46, weight: 850, width: 'expanded' })
  text(ctx, result.tapeName, R, 82, { size: 32, weight: 600, align: 'right' })
  rule(112)

  const w = text(ctx, String(result.score), L - 8, 328, { size: 250, weight: 850 })
  text(ctx, 'poin', L + w + 14, 328, { size: 54, weight: 650 })
  rule(392)

  text(ctx, rank, L, 456, { size: 50, weight: 800 })
  text(ctx, result.versus ?? quip, L, 500, { size: 30, max: 575 })
  const slip = result.misses ? ` (salah tap ${result.misses}×)` : ''
  text(ctx, `Nemu ujung: ${fmt(result.ms)} detik${slip}`, L, 550, { size: 30, weight: 600, max: 575 })
  text(ctx, `Tarikan: ${result.neat}% rapi`, L, 590, { size: 30, weight: 600 })
  // Barcode dari nomor seed.
  let x = 640, bits = result.seed * 2654435761
  while (x < R - 8) {
    bits = (Math.imul(bits, 1103515245) + 12345) >>> 0
    const bar = 2 + ((bits >>> 16) % 4) * 2
    ctx.fillRect(x, 428, Math.min(bar, R - x), 118)
    x += bar + 3 + ((bits >>> 20) % 3) * 2
  }
  text(ctx, `NO. ${result.seed.toString(36).toUpperCase().padStart(5, '0')}`, R, 590, { size: 30, weight: 600, align: 'right' })
  return c
}

export function composeShare(photo, label, host) {
  const c = document.createElement('canvas')
  c.width = photo.width; c.height = photo.height
  const ctx = c.getContext('2d')
  ctx.drawImage(photo, 0, 0)
  const x = (c.width - LABEL_W * 0.94) / 2, w = LABEL_W * 0.94, h = LABEL_H * 0.94, y = c.height - h - 96
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14
  ctx.drawImage(label, x, y, w, h)
  ctx.restore()
  ctx.fillStyle = INK
  text(ctx, `Cari ujungnya di ${host}`, c.width / 2, c.height - 36, { size: 32, weight: 700, align: 'center', max: c.width - 60 })
  return c
}
