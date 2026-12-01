import './style.css'
import * as THREE from 'three'
import { makeMaterials, CLOCK } from './materials.js'
import { buildWorld } from './world/index.js'
import { skyEnvironment, SUN_DIR } from './atmosphere.js'
import { createPipeline } from './pipeline.js'
import { createDirector, ease } from './director.js'
import { createRig } from './camera.js'
import { createOverlay } from './overlay.js'
import { createUI } from './ui.js'
import { createInspector } from './inspect.js'
import { SLIDES, VIEW, REST, DRAW, REAL } from './slides.js'
import { info } from './content.js'

const params = new URLSearchParams(location.search)
const STILL = params.has('still') // неподвижный кадр без открытия: для снимков
const root = document.documentElement
if (STILL) root.classList.add('still')

await Promise.all(
  ['400 64px "Golos Text"', '800 64px "Golos Text"', '600 64px "Cormorant Garamond"', '400 16px "PT Mono"'].map((f) =>
    document.fonts.load(f, 'Проектирование Abc 123'),
  ),
)

const canvas = document.getElementById('c')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.shadowMap.autoUpdate = false

const scene = new THREE.Scene()
const HAZE = new THREE.Color('#7f92c9')
scene.background = HAZE
scene.fog = new THREE.Fog(HAZE, 135, 290)
scene.environment = skyEnvironment(renderer)
scene.environmentIntensity = 0.38

const sun = new THREE.DirectionalLight('#ffb27e', 4.1)
sun.target.position.set(-12, 0, 4)
sun.position.copy(SUN_DIR).multiplyScalar(130).add(sun.target.position)
sun.castShadow = true
sun.shadow.mapSize.set(4096, 4096)
Object.assign(sun.shadow.camera, { left: -78, right: 72, top: 62, bottom: -62, near: 30, far: 260 })
sun.shadow.bias = -0.0004
sun.shadow.normalBias = 0.05
sun.shadow.radius = 3.2
scene.add(sun, sun.target, new THREE.HemisphereLight('#5088f2', '#6f7396', 1.12))

const world = buildWorld(scene, makeMaterials())
const camera = new THREE.PerspectiveCamera(26, 16 / 9, 5, 620)
const pipeline = createPipeline(renderer, scene, camera)
pipeline.collectHidden()
pipeline.setInkTexture(world.ink)
const director = createDirector(world, pipeline)
const rig = createRig(camera, VIEW)
const overlay = createOverlay(document.getElementById('draw'), camera)

// луч — вертикальная плоскость; справа от неё «реальность»
const NORMAL = new THREE.Vector3(Math.cos(0.31), 0, -Math.sin(0.31)).normalize()
const clamp = THREE.MathUtils.clamp
const clamp01 = (x) => clamp(x, 0, 1)
const seg = (t, a, b) => ease(clamp01((t - a) / (b - a)))

let slide = -1, step = 0, current = null, poseKey = ''
const stores = SLIDES.map(() => ({}))
const plane = { cur: DRAW, from: DRAW, to: DRAW, t: 1, dur: 2, held: false }
const intro = { on: false, t: 0 }
let draw = 1, haze = 1, shake = 0, labelKey = '', labelClock = 0
let clock = STILL ? 3.2 : 0

const ctx = {
  values: stores[0],
  time: 0,
  pipeline,
  get step() { return step },
  part: (key) => world.registry.get(key),
  el: (id) => document.getElementById(id),
  refresh: () => apply(),
  setStep: (s) => show(slide, s),
  shake: (a) => (shake = Math.max(shake, a)),
  names: () => ui.names(),
}

const ui = createUI({
  slide(i) { inspector.close(); show(i, 0) },
  next: () => next(),
  prev: () => prev(),
  open: (key) => inspector.open(key),
  close: () => inspector.close(),
  mode: (m) => inspector.setMode(m),
  step: (d) => inspector.step(d),
  act: (a, v) => SLIDES[slide].act?.(a, v, ctx),
  fullscreen: () => fullscreen(),
})

const inspector = createInspector({
  director, rig, pipeline, ui,
  restore: () => current && rig.go(current.pose, 1.5),
})

function apply() {
  const st = SLIDES[slide].state(step, ctx)
  current = st
  director.set(st)
  const key = JSON.stringify(st.pose)
  if (key !== poseKey) {
    poseKey = key
    if (!inspector.key) rig.go(st.pose, st.poseDur ?? 1.9)
  }
  if (st.plane !== plane.to) {
    plane.from = plane.cur
    plane.to = st.plane
    plane.t = 0
    plane.dur = st.planeDur ?? 2.1
    plane.held = false
  }
  ui.slide(slide, st.seal)
  ui.panel(SLIDES[slide].panel?.(step, ctx) ?? null, `s${slide}`)
  ui.hint(slide === 0 ? 'Тяните луч · нажимайте на детали · → дальше' : 'Нажмите на деталь, чтобы рассмотреть · ← → листать')
}

function show(i, s = 0) {
  i = clamp(i, 0, SLIDES.length - 1)
  const to = clamp(s, 0, SLIDES[i].steps - 1)
  if (i !== slide) {
    if (slide >= 0) SLIDES[slide].leave?.(ctx)
    slide = i
    step = to
    ctx.values = stores[i]
    SLIDES[i].enter?.(ctx)
    if (i !== 0) { intro.on = false; draw = 1 }
    plane.held = false
    poseKey = ''
  } else {
    if (to === step) return
    step = to
    SLIDES[i].onStep?.(ctx)
  }
  apply()
}

function next() {
  if (inspector.key) return inspector.close()
  if (step < SLIDES[slide].steps - 1) show(slide, step + 1)
  else if (slide < SLIDES.length - 1) show(slide + 1, 0)
}

function prev() {
  if (inspector.key) return inspector.close()
  if (step > 0) show(slide, step - 1)
  else if (slide > 0) show(slide - 1, SLIDES[slide - 1].steps - 1)
}

function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else root.requestFullscreen?.()
}

// ── открытие обложки: лист вычерчивается, луч проходит и встаёт посередине ──
function startIntro() {
  intro.on = true
  intro.t = 0
  plane.cur = DRAW
  root.classList.remove('shown')
}

function introFrame(dt) {
  intro.t += dt
  const t = intro.t
  draw = seg(t, 0.15, 2.7)
  let off = DRAW
  if (t > 2.5) off = THREE.MathUtils.lerp(78, REAL * 0.44, seg(t, 2.5, 4.9))
  if (t > 5.2) off = THREE.MathUtils.lerp(REAL * 0.44, REST, seg(t, 5.2, 6.8))
  plane.cur = off
  if (t > 6.8) {
    intro.on = false
    draw = 1
    Object.assign(plane, { cur: REST, from: REST, to: REST, t: 1 })
  }
}

// ── мышь и клавиши ──
const pointer = { x: 0, y: 0, down: false, moved: false, sx: 0, sy: 0, lx: 0, ly: 0, dirty: false, inside: false }
const ray = new THREE.Raycaster()
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const hit = new THREE.Vector3()
let width = 1, height = 1
let hover = null, hoverAmt = 0, hoverShown = null

function partAt(x, y) {
  const part = world.registry.byId.get(pipeline.pick(x / width, y / height))
  return part && part.pick && part.focus && info(part.key) ? part : null
}

function dragBeam(x, y) {
  ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1), camera)
  if (!ray.ray.intersectPlane(floor, hit)) return
  intro.on = false
  draw = 1
  const off = clamp(hit.dot(NORMAL), -62, 46)
  Object.assign(plane, { from: plane.cur, to: off, t: 0, dur: 0.18, held: true })
}

canvas.addEventListener('pointerdown', (e) => {
  Object.assign(pointer, { down: true, moved: false, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY })
  canvas.setPointerCapture(e.pointerId)
  document.activeElement?.blur?.()
})
canvas.addEventListener('pointermove', (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY, dirty: true, inside: true })
  rig.pointer.x = (e.clientX / width) * 2 - 1
  rig.pointer.y = (e.clientY / height) * 2 - 1
  if (!pointer.down) return
  if (!pointer.moved && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > 6) pointer.moved = true
  if (!pointer.moved) return
  if (slide === 0 && !inspector.key) dragBeam(e.clientX, e.clientY)
  else rig.orbit(-(e.clientX - pointer.lx) * 0.0052, (e.clientY - pointer.ly) * 0.0042)
  pointer.lx = e.clientX
  pointer.ly = e.clientY
})
canvas.addEventListener('pointerup', (e) => {
  pointer.down = false
  if (pointer.moved) return
  ui.closePopups()
  const part = partAt(e.clientX, e.clientY)
  if (part && part.key !== inspector.key) inspector.open(part.key)
})
canvas.addEventListener('pointercancel', () => (pointer.down = false))
canvas.addEventListener('pointerleave', () => (pointer.inside = false))
canvas.addEventListener('dblclick', () => rig.reset())
canvas.addEventListener('wheel', (e) => {
  e.preventDefault()
  rig.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0011))
}, { passive: false })

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const tagName = e.target.tagName
  if (tagName === 'INPUT' && e.key.startsWith('Arrow')) return
  if (tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return
  const k = e.key.toLowerCase()
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ' || e.key === 'Enter') next()
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace') prev()
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') rig.reset()
  else if (e.key === 'Home') { inspector.close(); show(0, 0) }
  else if (e.key === 'End') { inspector.close(); show(SLIDES.length - 1, 0) }
  else if (/^[1-9]$/.test(e.key)) { inspector.close(); show(Number(e.key) - 1, 0) }
  else if (e.key === 'Escape') { if (!ui.closePopups()) inspector.close() }
  else if (k === 't' || k === 'е') ui.toggleNotes()
  else if (k === 's' || k === 'ы') ui.toggleSpec()
  else if (k === 'f' || k === 'а') fullscreen()
  else if (k === 'r' || k === 'к') {
    inspector.close()
    const i = slide
    SLIDES[i].leave?.(ctx)
    slide = -1
    stores[i] = {}
    show(i, 0)
    if (i === 0) startIntro()
  } else return
  e.preventDefault()
})

// ── кадр ──
let quality = STILL ? 2 : Math.min(2, Math.max(window.devicePixelRatio || 1, 1.5))

function resize() {
  width = window.innerWidth
  height = window.innerHeight
  renderer.setPixelRatio(quality)
  renderer.setSize(width, height)
  const css = quality * clamp(Math.min(width / 1920, height / 1080), 0.75, 1.6)
  pipeline.setSize(Math.round(width * quality), Math.round(height * quality), css)
  overlay.resize(width, height)
}

const paper = (x, y, z) => clamp01((plane.cur - (x * NORMAL.x + z * NORMAL.z) - 0.4) / 1.4)
let view = { elevation: 0.5, far: 1 }
let lift = 0.17

function simulate(dt) {
  clock += dt
  ctx.time = clock
  CLOCK.value = clock

  if (intro.on) introFrame(dt)
  else if (plane.t < 1) {
    plane.t = Math.min(1, plane.t + dt / plane.dur)
    plane.cur = THREE.MathUtils.lerp(plane.from, plane.to, ease(plane.t))
  } else {
    const breathe = slide === 0 && !plane.held && !STILL ? Math.sin(clock * 0.7) * 0.55 : 0
    plane.cur = plane.to + breathe
  }
  if (slide !== 0 || !intro.on || intro.t > 1.1) root.classList.add('shown')

  SLIDES[slide].frame?.(ctx, dt)
  inspector.override()
  director.update(dt, clock, inspector.isolate)
  inspector.update(dt)

  lift += ((inspector.key ? -0.22 : slide === 0 ? 0.17 : -0.2) - lift) * Math.min(1, dt * 3)
  view = rig.update(dt, width, height, lift)
  // дымка отодвигается вместе с камерой, иначе на телефоне она съедает всю сцену
  scene.fog.near = 135 * view.far
  scene.fog.far = 290 * view.far
  if (shake > 0.002) {
    camera.position.x += (Math.random() - 0.5) * shake
    camera.position.y += (Math.random() - 0.5) * shake
    shake *= Math.exp(-dt * 9)
  }
  camera.updateMatrixWorld()
  world.flakes.material.uniforms.uTime.value = clock
  world.flakes.material.uniforms.uScale.value = (height * quality) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
  haze += ((current.haze ?? 1) - haze) * Math.min(1, dt * 1.4)

  // пометки: у каждого состояния свои, появляются после перелёта камеры
  const key = `${slide}.${step}.${ctx.values.was ?? ''}.${inspector.key}.${inspector.mode}`
  if (key !== labelKey) {
    labelKey = key
    labelClock = 0
    const n = inspector.key ? inspector.notes() : { labels: current.labels ?? [], dims: current.dims ?? [], bubbles: current.bubbles }
    overlay.set(n)
  }
  labelClock += dt
}

function render(dt) {
  pipeline.render({
    normal: NORMAL, offset: plane.cur, draw, time: clock, beam: 1,
    haze: haze * clamp01((view.elevation - 0.2) / 0.28), isolate: inspector.isolate, axis: slide === 0 ? 1 : 0, fx: world.fx, zoom: view.far,
  })
  const ready = slide === 0 && intro.on ? seg(intro.t, 6.1, 7.2) : clamp01((labelClock - 0.8) * 1.8)
  overlay.update(dt, ready, paper)
}

let tick = 0, hoverFor = null
function hoverFrame(dt) {
  if (inspector.key !== hoverFor) {
    hoverFor = inspector.key
    hover = hoverShown = null
    hoverAmt = 0
    pointer.dirty = false
    ui.tip(null)
  }
  if (pointer.dirty && !pointer.down && tick % 3 === 0) {
    pointer.dirty = false
    hover = pointer.inside ? partAt(pointer.x, pointer.y) : null
    if (hover && hover.key === inspector.key) hover = null
    canvas.style.cursor = hover ? 'pointer' : slide === 0 && !inspector.key ? 'ew-resize' : 'grab'
    ui.tip(hover ? info(hover.key).title : null, pointer.x, pointer.y)
  }
  if (pointer.down && pointer.moved) { hover = null; ui.tip(null) }
  if (hover) hoverShown = hover
  hoverAmt = clamp01(hoverAmt + (hover ? 7 : -7) * dt)
  pipeline.setHover(hoverShown?.ids, hoverAmt)
}

const frames = { n: 0, sum: 0, checks: 0 }
let last = performance.now()

resize()
window.addEventListener('resize', resize)

const startSlide = Number(params.get('s') ?? 1) - 1
const startStep = Number(params.get('step') ?? 0)
show(startSlide, startStep)

if (STILL) {
  for (let i = 0; i < 90; i++) simulate(0.1)
  const key = params.get('inspect')
  if (key) {
    inspector.open(key, params.get('mode') ?? 'live')
    inspector.jump()
    for (let i = 0; i < 40; i++) simulate(0.1)
  }
  if (params.has('off')) Object.assign(plane, { to: Number(params.get('off')), cur: Number(params.get('off')), t: 1, held: true })
} else if (slide === 0) startIntro()

let ready = 0
renderer.setAnimationLoop((now) => {
  const raw = now - last
  const dt = Math.min(0.05, Math.max(0, raw / 1000))
  last = now
  tick++
  simulate(STILL ? 1 / 240 : dt)
  render(STILL ? 1 : dt)
  if (!STILL) hoverFrame(dt)

  // слабый компьютер — снижаем разрешение, чтобы не тормозило
  if (!STILL && clock > 8 && frames.checks < 3 && raw < 400) {
    frames.n++
    frames.sum += raw
    if (frames.n >= 90) {
      if (frames.sum / frames.n > 28 && quality > 1) {
        quality = Math.max(1, quality - 0.3)
        resize()
      }
      frames.n = 0
      frames.sum = 0
      frames.checks++
    }
  }

  if (++ready === 4) {
    root.classList.add('ready')
    window.__ready = true
  }
})

// для проверки из консоли
window.__deck = { show, next, prev, open: (k, m) => inspector.open(k, m), close: () => inspector.close() }
