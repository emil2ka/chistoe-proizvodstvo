// Мелкий конструктор геометрии и реестр деталей.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Номер объекта: чертёжный проход обводит по нему границы, а клик мышью — узнаёт деталь.
export function tag(geo, id) {
  const n = geo.attributes.position.count
  geo.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1))
  return geo
}

// Положение вдоль трубы: s — доля пути (0…1), d — метры (для бегущего свечения)
export function along(geo, s, d) {
  const n = geo.attributes.position.count
  const as = new Float32Array(n), ad = new Float32Array(n)
  if (typeof s === 'function') {
    const uv = geo.attributes.uv
    for (let i = 0; i < n; i++) { as[i] = s(uv.getX(i)); ad[i] = d(uv.getX(i)) }
  } else { as.fill(s); ad.fill(d) }
  geo.setAttribute('aS', new THREE.BufferAttribute(as, 1))
  geo.setAttribute('aD', new THREE.BufferAttribute(ad, 1))
  return geo
}

// Копит детали одного объекта и склеивает их по материалам.
export class Kit {
  constructor(parent, id) {
    this.parent = parent
    this.id = id
    this.buckets = new Map()
  }

  add(geo, mat, opts = {}) {
    const key = `${mat.uuid}|${opts.drawHidden ? 1 : 0}|${opts.noCast ? 1 : 0}`
    let b = this.buckets.get(key)
    if (!b) this.buckets.set(key, (b = { mat, opts, list: [] }))
    b.list.push(geo.index ? geo.toNonIndexed() : geo)
    return this
  }

  build() {
    const out = []
    for (const { mat, opts, list } of this.buckets.values()) {
      const geo = mergeGeometries(list, false)
      if (!geo) throw new Error(`Не склеилась геометрия объекта ${this.id}`)
      tag(geo, this.id)
      const m = new THREE.Mesh(geo, mat)
      m.castShadow = !opts.noCast
      m.receiveShadow = true
      m.userData.drawHidden = !!opts.drawHidden
      this.parent.add(m)
      out.push(m)
    }
    this.buckets.clear()
    return out
  }
}

/** Реестр деталей: у каждой свои номера объектов, группа в сцене и способ «оживать». */
export class Registry {
  constructor(scene) {
    this.scene = scene
    this.list = new Map()
    this.byId = new Map()
  }

  part(key, ids, opts = {}) {
    const group = new THREE.Group()
    group.name = key
    this.scene.add(group)
    const p = {
      key, ids, group,
      height: opts.height ?? 6, // до какой высоты поднимается «оживание»
      path: opts.path ?? false, // трубы оживают вдоль пути
      spot: opts.spot ?? null, // [x, z, r] — пятно настоящей земли под деталью
      focus: opts.focus ?? null, // как смотреть деталь крупно
      pick: opts.pick ?? true,
      rise: opts.rise ?? 0, // выезжает из-под листа
      flat: opts.flat ?? false, // опускается плоско (деревья, дома)
      open: null, // функция разреза
      tick: null,
    }
    this.list.set(key, p)
    for (const id of ids) this.byId.set(id, p)
    return p
  }

  get(key) { return this.list.get(key) }
}

export const v = (x, y, z) => new THREE.Vector3(x, y, z)

export function box(w, h, d, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  if (ry) g.rotateY(ry)
  return g.translate(x, y, z)
}

export const cyl = (rt, rb, h, x, y, z, seg = 24, open = false) =>
  new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y, z)

export const ball = (r, x, y, z, w = 32, h = 18) => new THREE.SphereGeometry(r, w, h).translate(x, y, z)

export const ring = (R, r, x, y, z, seg = 72, arc = Math.PI * 2, from = 0) => {
  // тор в горизонтальной плоскости; from/arc отсчитываются как у цилиндра: 0 — ось +z
  const g = new THREE.TorusGeometry(R, r, 8, seg, arc).rotateX(Math.PI / 2)
  g.rotateY(from + arc - Math.PI / 2)
  return g.translate(x, y, z)
}

const AXIS_Y = new THREE.Vector3(0, 1, 0)
const AXIS_Z = new THREE.Vector3(0, 0, 1)

// Брус прямоугольного сечения от точки a до точки b
export function bar(a, b, t, t2 = t) {
  const d = new THREE.Vector3().subVectors(b, a)
  const g = new THREE.BoxGeometry(t, t2, d.length())
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AXIS_Z, d.normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

// Круглый стержень от точки a до точки b
export function rod(a, b, r, seg = 10) {
  const d = new THREE.Vector3().subVectors(b, a)
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AXIS_Y, d.normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

// Ломаная труба с плавными коленами
export function pipeCurve(points, bend = 0.6) {
  const path = new THREE.CurvePath()
  let from = points[0].clone()
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    if (i === points.length - 1) {
      path.add(new THREE.LineCurve3(from, p.clone()))
      break
    }
    const inDir = new THREE.Vector3().subVectors(p, points[i - 1])
    const outDir = new THREE.Vector3().subVectors(points[i + 1], p)
    const k = Math.min(bend, inDir.length() / 2, outDir.length() / 2)
    const a = p.clone().addScaledVector(inDir.normalize(), -k)
    const b = p.clone().addScaledVector(outDir.normalize(), k)
    path.add(new THREE.LineCurve3(from, a))
    path.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b))
    from = b
  }
  return path
}

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function signMesh(text, w, h, id, { bg = '#1d2735', fg = '#ffe2ae', size = 66 } = {}) {
  const tex = canvasTexture(Math.round((128 * w) / h), 128, (g, cw) => {
    g.fillStyle = bg
    g.fillRect(0, 0, cw, 128)
    g.fillStyle = fg
    g.font = `600 ${size}px "Golos Text", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, cw / 2, 68, cw - 30)
  })
  return new THREE.Mesh(
    tag(new THREE.PlaneGeometry(w, h), id),
    new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.25, 1.2, 1.15) }),
  )
}
