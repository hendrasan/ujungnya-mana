import * as THREE from 'three'
import { makeRng } from './rng.js'
import { VARIANTS } from './variants.js'

// Permukaan luar adalah satu spiral. phi = 0 di ujung selotip dan bertambah menjauhi ujung.
// Bagian phi 0..FLAP adalah lidah yang bisa terkelupas; sisanya gulungan yang diam.
const TAU = Math.PI * 2
const FLAP = 1.25
const PHI_MAX = TAU + FLAP
const TEX_W = 4096
const PX = TEX_W / PHI_MAX // piksel tekstur per satuan panjang
const ROWS = 64
const BEVEL = 0.006

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

function makeNoise(rng) {
  const N = 256
  const grid = new Float32Array(N * N).map(() => rng() * 2 - 1)
  return (x, y) => {
    const xf = Math.floor(x), yf = Math.floor(y)
    let u = x - xf, v = y - yf
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    const x0 = xf & 255, x1 = (xf + 1) & 255, y0 = (yf & 255) * N, y1 = ((yf + 1) & 255) * N
    const a = grid[y0 + x0], b = grid[y0 + x1], c = grid[y1 + x0], d = grid[y1 + x1]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

// Bentuk ujung: seberapa jauh tepinya mundur dari phi = 0 pada tinggi v (0..1).
// Hasilnya selalu mulai dari 0 dan paling jauh TIP_MAX.
const TIP_MAX = 0.55
function makeTip(kind, height, rng, noise) {
  const off = rng.range(0, 200)
  const sign = () => (rng() < 0.5 ? 1 : -1)
  // Kemiringan dalam derajat. Hampir semua bentuk bisa ikut miring, bukan cuma "miring".
  const deg = kind === 'lurus' ? rng.range(0, 4) : kind === 'miring' ? rng.range(16, 32) : rng() < 0.6 ? rng.range(6, 22) : rng.range(0, 6)
  const slant = Math.tan((deg * Math.PI) / 180) * height * sign()
  const bend = rng.range(0.1, 0.2) * height * sign()
  const corner = rng.range(0.35, 0.6), cut = rng.range(0.2, 0.3) * height, flip = rng() < 0.5
  const shape = (v) => {
    const c = v * 2 - 1
    let x = slant * v
    if (kind === 'gerigi') x += 0.026 * Math.abs(((v * 16) % 2) - 1)
    if (kind === 'robek') x += 0.05 * noise(v * 5, off) + 0.03 * noise(v * 11, off + 5) + 0.008 * noise(v * 31, off + 9)
    if (kind === 'melar') x += 0.09 * Math.abs(c) ** 3
    if (kind === 'lengkung') x += bend * (1 - c * c)
    if (kind === 'ombak') x += bend * 0.6 * Math.sin(v * TAU + off)
    if (kind === 'lancip') x += bend * 1.4 * Math.abs(c)
    if (kind === 'cuil') x += cut * Math.max(0, ((flip ? v : 1 - v) - (1 - corner)) / corner)
    return x
  }
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i <= 200; i++) { const x = shape(i / 200); lo = Math.min(lo, x); hi = Math.max(hi, x) }
  const scale = Math.min(1, TIP_MAX / (hi - lo))
  return (v) => Math.max(0, (shape(v) - lo) * scale)
}

function paintPrint(ctx, v, W, H) {
  if (v.print === 'garis') {
    // Panjang motif hampir pas dengan keliling, jadi motif di ujung cuma meleset sedikit.
    const tile = (TAU / 12.06) * PX
    ctx.fillStyle = v.ink
    for (let x = -H - tile; x < W + tile; x += tile) {
      ctx.beginPath()
      ctx.moveTo(x, 0); ctx.lineTo(x + tile / 2, 0)
      ctx.lineTo(x + tile / 2 + H, H); ctx.lineTo(x + H, H)
      ctx.fill()
    }
  }
  if (v.print === 'teks') {
    const [big, small] = v.text
    const tile = (TAU / 3.01) * PX
    ctx.fillStyle = v.ink
    ctx.fillRect(0, H * 0.07, W, H * 0.05)
    ctx.fillRect(0, H * 0.88, W, H * 0.05)
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    for (let x = tile * 0.2; x < W + tile; x += tile) {
      ctx.font = `900 ${H * (big.length > 8 ? 0.34 : 0.44)}px "Archivo Variable", sans-serif`
      ctx.fillText(big, x, H * 0.4, tile * 0.86)
      ctx.font = `700 ${H * 0.15}px "Archivo Variable", sans-serif`
      ctx.fillText(small, x, H * 0.735, tile * 0.86)
    }
  }
  if (v.print === 'titik' || v.print === 'kawung') {
    const rows = v.print === 'titik' ? 4 : 3
    const cell = (TAU * PX) / (Math.round((TAU * PX * rows) / H) + 0.03)
    const rowH = H / rows
    ctx.fillStyle = v.ink
    for (let i = -1; i * cell < W + cell; i++) for (let j = -1; j <= rows; j++) {
      const x = i * cell, y = (j + 0.5) * rowH
      if (v.print === 'titik') {
        ctx.beginPath(); ctx.arc(x + (j & 1 ? cell / 2 : 0), y, cell * 0.2, 0, TAU); ctx.fill()
        continue
      }
      // Kawung: empat kelopak lonjong menyilang, dengan titik di tengah.
      for (let q = 0; q < 4; q++) {
        ctx.save()
        ctx.translate(x, y); ctx.rotate(Math.PI / 4 + (q * Math.PI) / 2)
        ctx.fillStyle = v.ink
        ctx.beginPath(); ctx.ellipse(cell * 0.35, 0, cell * 0.29, cell * 0.17, 0, 0, TAU); ctx.fill()
        ctx.fillStyle = v.accent
        ctx.beginPath(); ctx.ellipse(cell * 0.35, 0, cell * 0.15, cell * 0.035, 0, 0, TAU); ctx.fill()
        ctx.restore()
      }
      ctx.fillStyle = v.accent
      ctx.beginPath(); ctx.arc(x + cell / 2, y, cell * 0.055, 0, TAU); ctx.fill()
    }
  }
}

function paintSurface(v, color, height, rng, noise) {
  const W = TEX_W, H = Math.round(height * PX)
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = color
  ctx.fillRect(0, 0, W, H)

  // Baris 0 = sisi bawah selotip, jadi kanvas dibalik supaya tulisan tidak terbalik.
  ctx.save()
  ctx.translate(0, H); ctx.scale(1, -1)
  // Motif digeser acak supaya ujungnya tidak selalu memotong motif di tempat yang sama.
  ctx.translate(-rng() * W * 0.3, 0)
  paintPrint(ctx, v, W * 1.4, H)
  ctx.restore()

  // Tinggi permukaan (satuan jari-jari). Disimpan float supaya pantulan tidak bertangga.
  const h = new Float32Array(W * H)
  const film = v.relief === 'film', karet = v.relief === 'karet'
  const kain = v.relief === 'kain', krep = v.relief === 'krep', foil = v.relief === 'foil'
  const streak = new Float32Array(H)
  for (let y = 0; y < H; y++) streak[y] = noise(y * 0.045, 3) * 0.00035 + noise(y * 0.3, 8) * 0.00005
  const wave = film ? 0.0022 : karet ? 0.0014 : 0.0012
  const sinX = new Float32Array(W).map((_, x) => Math.sin(x * 0.72))
  for (let y = 0; y < H; y++) {
    const sy = Math.sin(y * 0.72)
    for (let x = 0; x < W; x++) {
      let z = noise(x * 0.011, y * 0.007) * wave + (film || karet ? streak[y] : 0)
      if (kain) z += sinX[x] * sy * 0.00034 + noise(x * 0.09, y * 0.6) * 0.0003
      if (krep) z += Math.abs(noise(x * 0.17 + noise(x * 0.02, y * 0.03) * 3, y * 0.028)) * -0.0021 + noise(x * 0.5, y * 0.5) * 0.0003
      if (foil) z += Math.abs(noise(x * 0.02 + y * 0.012, y * 0.024)) * 0.0045 + noise(x * 0.06, y * 0.05) * 0.0005
      if (karet) z += noise(x * 0.4, y * 0.4) * 0.00005
      h[y * W + x] = z
    }
  }

  // Tiap titik pada garis tegak bergelombang: cb(baris, x, kekuatan 0..1).
  const line = (phi, y0, y1, slant, wobble, cb) => {
    const off = rng.range(0, 200)
    const a = Math.floor(y0 * H), b = Math.floor(y1 * H)
    for (let y = a; y < b; y++) {
      const t = (y - a) / (b - a)
      const fade = (y0 > 0 ? smooth(0, 0.25, t) : 1) * (y1 < 1 ? smooth(0, 0.25, 1 - t) : 1)
      cb(y, (phi + slant * (t - 0.5) + noise(t * 4, off) * wobble) * PX, fade)
    }
  }

  // Pengecoh, semuanya jauh dari ujung asli. Aturan yang adil: hanya ujung asli yang
  // tepinya tajam dan utuh dari sisi atas sampai sisi bawah.
  const COUNT = 11
  const spots = Array.from({ length: COUNT }, (_, i) => 0.95 + (i * (TAU - 1.6)) / (COUNT - 1) + rng.range(-0.12, 0.12))
  spots.sort(() => rng() - 0.5)
  spots.forEach((phi, i) => {
    if (i < 4) {
      // Ujung palsu: bentuknya dari pilihan yang sama dan segelap ujung asli, tapi hilang sebelum sampai ke satu sisi.
      const fake = makeTip(rng.pick(v.tips), height, rng, noise), mid = fake(0.5)
      const reach = rng.range(0.68, 0.84), fromTop = rng() < 0.5
      for (let y = 0; y < H; y++) {
        const t = fromTop ? 1 - y / H : y / H
        const k = 1 - smooth(reach - 0.14, reach, t)
        if (k <= 0) continue
        const x0 = (phi + fake(y / H) - mid) * PX
        for (let x = Math.floor(x0); x < x0 + 90; x++) h[y * W + x] += k * v.step * 0.5 * smooth(-1, 3, x - x0) * (1 - smooth(10, 90, x - x0))
        for (let d = 0; d < 9; d++) {
          ctx.fillStyle = `rgba(0,0,0,${k * v.shadow * Math.exp(-d / 3)})`
          ctx.fillRect(x0 - d - 1, y, 1, 1)
        }
      }
    } else if (i < 7) {
      // Tonjolan lembut dari lapisan di bawahnya, selebar selotip.
      const w = rng.range(0.01, 0.02) * PX
      line(phi, 0, 1, rng.range(-0.1, 0.1), 0.012, (y, x0) => {
        for (let x = Math.floor(x0 - w * 3); x < x0 + w * 3; x++) h[y * W + x] += 0.0035 * Math.exp(-(((x - x0) / w) ** 2))
      })
    } else {
      // Kerutan tajam yang putus di tengah jalan.
      const y0 = rng() < 0.5 ? 0 : rng.range(0.1, 0.4)
      const y1 = y0 === 0 ? rng.range(0.4, 0.75) : 1
      const depth = rng.range(0.002, 0.004)
      line(phi, y0, y1, rng.range(-0.14, 0.14), 0.025, (y, x0, k) => {
        for (let x = Math.floor(x0 - 5); x < x0 + 26; x++) {
          const d = x - x0
          h[y * W + x] += k * depth * (d < 0 ? smooth(-5, 0, d) : 1 - smooth(0, 26, d))
        }
        ctx.fillStyle = `rgba(0,0,0,${0.6 * k * v.shadow})`
        ctx.fillRect(x0 - 3, y, 3, 1)
      })
    }
  })

  // Goresan tipis memanjang, searah putaran.
  for (let i = 0; i < 26; i++) {
    const x = rng() * W, y = rng() * H, len = rng.range(40, 260)
    ctx.strokeStyle = rng() < 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.07)'
    ctx.lineWidth = rng.range(0.7, 1.6)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + rng.range(-12, 12)); ctx.stroke()
  }

  // Tinggi -> normal map.
  const data = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) {
    const up = Math.min(y + 1, H - 1) * W, dn = Math.max(y - 1, 0) * W
    for (let x = 0; x < W; x++) {
      const nx = (h[y * W + Math.max(x - 1, 0)] - h[y * W + Math.min(x + 1, W - 1)]) * PX * 0.5
      const ny = (h[dn + x] - h[up + x]) * PX * 0.5
      const s = 127 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * W + x) * 4
      data[i] = 128 + nx * s; data[i + 1] = 128 + ny * s; data[i + 2] = 128 + s; data[i + 3] = 255
    }
  }

  const map = new THREE.CanvasTexture(canvas)
  map.flipY = false
  map.colorSpace = THREE.SRGBColorSpace
  const normalMap = new THREE.DataTexture(data, W, H)
  normalMap.magFilter = THREE.LinearFilter
  normalMap.minFilter = THREE.LinearMipmapLinearFilter
  normalMap.generateMipmaps = true
  normalMap.needsUpdate = true
  map.anisotropy = normalMap.anisotropy = 8
  return { map, normalMap }
}

// Garis-garis lapisan di sisi gulungan. u = keliling, v = arah jari-jari.
function paintSide(color, rng) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y++) {
    const dark = rng() < 0.6
    ctx.fillStyle = dark ? `rgba(0,0,0,${rng() * 0.2})` : `rgba(255,255,255,${rng() * 0.13})`
    ctx.fillRect(0, y, 512, 1)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.flipY = false
  t.anisotropy = 8
  return t
}

function paintCardboard(color, rng) {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1024, 256)
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(70,40,10,.09)' : 'rgba(255,240,215,.1)'
    ctx.fillRect(rng() * 1024, rng() * 256, rng.range(2, 9), 1)
  }
  ctx.strokeStyle = 'rgba(60,35,10,.4)'
  ctx.lineWidth = 2
  for (const x of [0, 512, 1024]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 300, 256); ctx.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  return t
}

function gridGeometry(cols, rows) {
  const g = new THREE.BufferGeometry()
  const n = (cols + 1) * (rows + 1)
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size))
  const idx = []
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  g.setIndex(idx)
  return g
}

export const pickVariant = (seed) => VARIANTS[Math.floor(makeRng(seed)() * VARIANTS.length)]

export function createTape(seed) {
  const variant = pickVariant(seed)
  const rng = makeRng(seed ^ 0x5bd1e995)
  const noise = makeNoise(rng)
  const color = rng.pick(variant.colors)
  const height = rng.range(...variant.height)
  const coreR = rng.range(...variant.coreR)
  const size = rng.range(...variant.size)
  const tip = makeTip(rng.pick(variant.tips), height, rng, noise)
  const thick = variant.step
  const radius = (phi) => 1 - (thick * phi) / TAU

  const group = new THREE.Group()
  group.scale.setScalar(size)
  const disposables = []
  const keep = (x) => (disposables.push(x), x)
  const add = (geo, mat) => {
    const m = new THREE.Mesh(keep(geo), mat)
    m.castShadow = m.receiveShadow = true
    group.add(m)
    return m
  }

  const { map, normalMap } = paintSurface(variant, color, height, rng, noise)
  const sideMap = paintSide(color, rng)
  const coreMap = paintCardboard(variant.core, rng)
  ;[map, normalMap, sideMap, coreMap].forEach(keep)
  const surfaceMat = keep(new THREE.MeshPhysicalMaterial({ map, normalMap, ...variant.clear, ...variant.mat }))
  const glossy = variant.mat.roughness < 0.6
  const sideMat = keep(new THREE.MeshPhysicalMaterial({
    map: sideMap, ...variant.clear, roughness: glossy ? 0.42 : 0.8, metalness: variant.mat.metalness ? 0.2 : 0,
    anisotropy: glossy ? 0.75 : 0, anisotropyRotation: Math.PI / 2, side: THREE.DoubleSide,
  }))
  const coreMat = keep(new THREE.MeshStandardMaterial({ map: coreMap, roughness: 0.9, side: THREE.DoubleSide }))
  const underMat = keep(new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.22), roughness: 0.35, side: THREE.BackSide,
  }))
  const edgeMat = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.8), roughness: 0.6, side: THREE.DoubleSide }))

  // Objek "transparent" tidak ikut terlihat menembus selotip bening, jadi posisi ujungnya tidak bocor dari belakang.
  if (variant.clear) underMat.transparent = edgeMat.transparent = true

  // Baris vertikal: rata, ditambah bevel kecil di kedua tepi.
  const rowV = [0, BEVEL / height]
  for (let j = 1; j < ROWS; j++) rowV.push(j / ROWS)
  rowV.push(1 - BEVEL / height, 1)
  const R = rowV.length - 1
  const rowDrop = rowV.map((_, j) => (j === 0 || j === R ? BEVEL * 0.7 : 0))
  const rowTilt = rowV.map((_, j) => (j === 0 ? -0.8 : j === R ? 0.8 : 0))
  const rowY = rowV.map((v) => (v - 0.5) * height)
  const rowTip = rowV.map(tip)

  // Permukaan gulungan yang diam.
  const BODY = 420
  const body = gridGeometry(BODY, R)
  {
    const { position: p, normal: n, uv } = body.attributes
    for (let i = 0, k = 0; i <= BODY; i++) {
      const phi = FLAP + (i / BODY) * TAU, c = Math.cos(phi), s = -Math.sin(phi)
      for (let j = 0; j <= R; j++, k++) {
        const r = radius(phi) - rowDrop[j], t = rowTilt[j], l = Math.hypot(1, t)
        p.setXYZ(k, c * r, rowY[j], s * r)
        n.setXYZ(k, c / l, t / l, s / l)
        uv.setXY(k, phi / PHI_MAX, rowV[j])
      }
    }
  }
  const bodyMesh = add(body, surfaceMat)

  // Sisi atas dan bawah, mengikuti spiral.
  for (const top of [1, -1]) {
    const g = gridGeometry(BODY, 1)
    const { position: p, normal: n, uv } = g.attributes
    for (let i = 0, k = 0; i <= BODY; i++) {
      const phi = FLAP + (i / BODY) * TAU, c = Math.cos(phi), s = -Math.sin(phi)
      for (let j = 0; j < 2; j++, k++) {
        const r = j ? radius(phi) - BEVEL * 0.7 : coreR
        p.setXYZ(k, c * r, (top * height) / 2, s * r)
        n.setXYZ(k, 0, top, 0)
        uv.setXY(k, phi / TAU, j)
      }
    }
    // Balik urutan segitiga supaya sisi depan searah normal (DoubleSide membalik normal sisi belakang).
    if (top === 1) g.index.array.reverse()
    add(g, sideMat)
  }

  // Inti karton: tabung dengan tebal.
  const wall = 0.055, lip = 0.006
  const profile = [[coreR, -1], [coreR, 1], [coreR - 0.008, 1], [coreR - wall, 1], [coreR - wall, -1], [coreR, -1]]
    .map(([r, s]) => new THREE.Vector2(r, s * (height / 2 + lip)))
  const coreGeo = new THREE.LatheGeometry(profile, 128).toNonIndexed()
  coreGeo.computeVertexNormals()
  {
    // Normal halus mengelilingi tabung, tetap tajam di bibirnya.
    const { position: p, normal: n } = coreGeo.attributes
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(n.getY(i)) > 0.5) continue
      const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z), s = Math.sign(n.getX(i) * x + n.getZ(i) * z)
      n.setXYZ(i, (s * x) / l, 0, (s * z) / l)
    }
  }
  add(coreGeo, coreMat)

  // Lidah: dihitung ulang tiap kali sudut kelupasnya berubah.
  const COLS = 72
  const flap = gridGeometry(COLS, R)
  const under = gridGeometry(COLS, R)
  const rim = gridGeometry(2 * COLS + R, 1) // tepi: sisi bawah -> ujung -> sisi atas
  const flapMesh = add(flap, surfaceMat)
  const underMesh = add(under, underMat)
  const rimMesh = add(rim, edgeMat)
  for (const m of [flapMesh, underMesh, rimMesh]) m.frustumCulled = false

  // Garis bayangan di depan tepi ujung. Mesh terpisah supaya hilang saat ujungnya terkelupas.
  const line = gridGeometry(6, R)
  const lineColor = new THREE.BufferAttribute(new Float32Array(7 * (R + 1) * 4), 4)
  line.setAttribute('color', lineColor)
  for (let i = 0, k = 0; i <= 6; i++) for (let j = 0; j <= R; j++, k++) {
    const gap = 0.02 * (1 - i / 6), phi = TAU + rowTip[j] - gap, r = radius(phi) - rowDrop[j] + 0.0008
    line.attributes.position.setXYZ(k, Math.cos(phi) * r, rowY[j], -Math.sin(phi) * r)
    lineColor.setXYZW(k, 0, 0, 0, i === 0 ? 0 : variant.shadow * Math.exp(-gap / 0.0055))
  }
  const lineMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }))
  const lineMesh = add(line, lineMat)
  lineMesh.castShadow = lineMesh.receiveShadow = false

  const STEPS = 250
  const curve = new Float32Array((STEPS + 1) * 4) // x, z, nx, nz per phi
  function setPeel(peel) {
    underMesh.visible = peel > 0
    lineMat.opacity = Math.max(0, 1 - peel * 3)
    const d = FLAP / STEPS
    let x = 0, z = 0, a = 0
    for (let i = STEPS; i >= 0; i--) {
      const phi = i * d
      if (phi >= peel || i === STEPS) {
        a = -phi
        x = Math.cos(a) * radius(phi); z = Math.sin(a) * radius(phi)
      } else {
        // Lepas dari gulungan: lengkung berubah halus dari menempel menjadi melenting keluar.
        x += -Math.sin(a) * d; z += Math.cos(a) * d
        a += d * (1 - 2.1 * smooth(0, 0.3, peel - phi))
      }
      curve.set([x, z, Math.cos(a), Math.sin(a)], i * 4)
    }
    const at = (phi, k) => {
      const f = clamp(phi / d, 0, STEPS - 1e-4), i = Math.floor(f), t = f - i
      return curve[i * 4 + k] * (1 - t) + curve[i * 4 + 4 + k] * t
    }
    const put = (g, k, phi, j, down) => {
      const nx = at(phi, 2), nz = at(phi, 3), o = -rowDrop[j] - (down ? thick : 0), t = rowTilt[j], l = Math.hypot(1, t)
      g.attributes.position.setXYZ(k, at(phi, 0) + nx * o, rowY[j], at(phi, 1) + nz * o)
      return [nx / l, t / l, nz / l]
    }
    for (let i = 0, k = 0; i <= COLS; i++) for (let j = 0; j <= R; j++, k++) {
      const phi = rowTip[j] + (FLAP - rowTip[j]) * (i / COLS) ** 1.4
      flap.attributes.normal.setXYZ(k, ...put(flap, k, phi, j, false))
      flap.attributes.uv.setXY(k, phi / PHI_MAX, rowV[j])
      under.attributes.normal.setXYZ(k, ...put(under, k, phi, j, true))
    }
    for (let i = 0; i <= 2 * COLS + R; i++) {
      const side = i < COLS ? -1 : i > COLS + R ? 1 : 0
      const j = side < 0 ? 0 : side > 0 ? R : i - COLS
      const q = side < 0 ? (COLS - i) / COLS : side > 0 ? (i - COLS - R) / COLS : 0
      const phi = rowTip[j] + (FLAP - rowTip[j]) * q ** 1.4
      put(rim, i * 2, phi, j, false); put(rim, i * 2 + 1, phi, j, true)
      const tx = -at(phi, 3), tz = at(phi, 2) // arah keluar dari ujung
      for (const k of [i * 2, i * 2 + 1]) rim.attributes.normal.setXYZ(k, side ? 0 : tx, side, side ? 0 : tz)
    }
    for (const g of [flap, under, rim]) for (const name in g.attributes) g.attributes[name].needsUpdate = true
  }
  setPeel(0)

  return {
    seed, variant, group, setPeel,
    halfHeight: (height / 2 + lip) * size,
    radius: size,
    name: variant.name,
    pickables: [bodyMesh, flapMesh],
    // Putaran awal: ujung selalu mulai di sisi belakang.
    startSpin: Math.PI / 2 + rng.range(-0.9, 0.9),
    // Apakah titik (koordinat dunia) kena ujung selotip?
    isTip(world) {
      const p = group.worldToLocal(world.clone())
      const phi = Math.atan2(-p.z, p.x)
      const d = phi - tip(clamp(p.y / height + 0.5, 0, 1))
      return d > -0.12 && d < 0.17
    },
    dispose() { group.removeFromParent(); disposables.forEach((x) => x.dispose()) },
  }
}
