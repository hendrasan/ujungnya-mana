import * as THREE from 'three'

const FOV = 26
const lerp = THREE.MathUtils.lerp

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60)
  const pmrem = new THREE.PMREMGenerator(renderer)

  const sun = new THREE.DirectionalLight('#fff4e2', 2.1)
  sun.position.set(-3.2, 5.5, 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 7
  sun.shadow.blurSamples = 16
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 })
  scene.add(sun)

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.3 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  // Bayangan kontak lembut di bawah gulungan.
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, toneMapped: false }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = 0.002
  scene.add(contact)

  let envTarget = null
  function setBackdrop(color) {
    const base = new THREE.Color(color)
    scene.background?.dispose?.()
    scene.background = backdropTexture(base)
    // Studio kecil: softbox tegak memberi pantulan pita di permukaan selotip.
    const studio = new THREE.Scene()
    const box = (w, h, x, y, z, power, tint = '#ffffff') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }))
      m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m)
    }
    // Warna pantulan dibuat lebih netral supaya warna asli selotip tidak berubah.
    const bounce = base.clone().lerp(new THREE.Color('#8c8a86'), 0.55)
    studio.background = bounce.clone().multiplyScalar(0.5)
    const ground = new THREE.Mesh(new THREE.CircleGeometry(20, 32), new THREE.MeshBasicMaterial({ color: bounce.clone().multiplyScalar(0.7) }))
    ground.rotation.x = -Math.PI / 2; ground.position.y = -8; studio.add(ground)
    // Kamera melihat dari atas, jadi softbox diperpanjang ke bawah agar tetap terpantul di sisi tegak.
    box(1.5, 13, -5.6, -1, 3.2, 6, '#fff6ea')
    box(0.5, 13, -3.6, -1, 5.4, 3.4, '#fff6ea')
    box(0.9, 13, 6.4, -1, 1.6, 5)
    box(5, 5, 0, 8, 0, 4)
    box(3, 3, 1, 3.5, -7, 3)
    const next = pmrem.fromScene(studio, 0.015)
    studio.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
    scene.environment = next.texture
    envTarget?.dispose()
    envTarget = next
  }

  // view.x/y: geseran gulungan dari tengah layar (pecahan lebar/tinggi). view.fit: porsi layar untuk gulungan.
  const view = { elev: 0.5, x: 0, y: 0, fitW: 0.8, fitH: 0.6, lift: 0.4 }
  let width = 1, height = 1

  function placeCamera(w, h, v = view) {
    camera.aspect = w / h
    const half = Math.tan((FOV * Math.PI) / 360)
    const dist = Math.max(1.12 / (half * camera.aspect * v.fitW), 1.12 / (half * v.fitH)) + 0.6
    camera.position.set(0, v.lift + Math.sin(v.elev) * dist, Math.cos(v.elev) * dist)
    camera.lookAt(0, v.lift, 0)
    camera.setViewOffset(w, h, -v.x * w, -v.y * h, w, h)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function resize() {
    width = window.innerWidth; height = window.innerHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
  }

  function render() {
    placeCamera(width, height)
    renderer.render(scene, camera)
  }

  // Foto gulungan untuk gambar share. Ukuran dikembalikan di tugas yang sama, jadi tidak berkedip.
  function snapshot(w, h, v) {
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    placeCamera(w, h, { ...view, ...v })
    renderer.render(scene, camera)
    const out = document.createElement('canvas')
    out.width = w; out.height = h
    out.getContext('2d').drawImage(canvas, 0, 0)
    resize()
    render()
    return out
  }

  const ray = new THREE.Raycaster()
  function pick(px, py, meshes) {
    ray.setFromCamera(new THREE.Vector2((px / width) * 2 - 1, 1 - (py / height) * 2), camera)
    // Semua mesh ikut diuji supaya sisi depan menutupi bagian belakang.
    return ray.intersectObjects(meshes, false)[0]?.point ?? null
  }

  const pixelsPerUnit = () => {
    const dist = camera.position.distanceTo(new THREE.Vector3(0, view.lift, 0)) - 1
    return height / (2 * Math.tan((FOV * Math.PI) / 360) * dist)
  }

  function setLift(y) {
    contact.material.opacity = lerp(0.62, 0.08, Math.min(1, y / 0.7))
  }

  resize()
  return { renderer, scene, camera, view, setBackdrop, resize, render, snapshot, pick, pixelsPerUnit, setLift }
}

function backdropTexture(base) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 512
  const ctx = c.getContext('2d')
  const light = base.clone().multiplyScalar(1.14).getStyle()
  const dark = base.clone().multiplyScalar(0.72).getStyle()
  const g = ctx.createRadialGradient(240, 250, 0, 256, 256, 400)
  g.addColorStop(0, light); g.addColorStop(0.45, base.getStyle()); g.addColorStop(1, dark)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function contactTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(20,12,8,.75)'); g.addColorStop(0.54, 'rgba(20,12,8,.8)')
  g.addColorStop(0.64, 'rgba(20,12,8,.28)'); g.addColorStop(1, 'rgba(20,12,8,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
