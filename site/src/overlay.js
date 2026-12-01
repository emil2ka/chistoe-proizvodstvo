// Пометки поверх сцены: чертёжные выноски на «бумаге», бирки на любой стороне, размеры и оси.
import * as THREE from 'three'

const NS = 'http://www.w3.org/2000/svg'
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag)
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val)
  parent?.appendChild(e)
  return e
}

export function createOverlay(svg, camera) {
  const p = new THREE.Vector3(), world = new THREE.Vector3(), right = new THREE.Vector3()
  let W = 1, H = 1, U = 10
  let labels = new Map(), dims = new Map()
  let showBubbles = false

  const project = (x, y, z) => {
    p.set(x, y, z).project(camera)
    return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z]
  }

  const bubbles = [-19.5, -9, 1.5].map((x, i) => {
    const g = el('g', { class: 'bubble' }, svg)
    return { x, g, c: el('circle', {}, g), t: el('text', {}, g), n: 'АБВ'[i] }
  })

  function makeLabel(spec) {
    const chip = spec.style === 'chip'
    const g = el('g', { class: chip ? 'chip' : 'callout' }, svg)
    g.style.opacity = 0
    const node = { spec, g, line: el('polyline', {}, g), dot: el('circle', { class: 'dot' }, g), k: 0, width: 0 }
    if (chip) node.rect = el('rect', {}, g)
    if (spec.num) {
      node.num = el('circle', { class: 'num' }, g)
      node.numText = el('text', { class: 'numText' }, g)
      node.numText.textContent = spec.num
    }
    node.label = el('text', { class: 'label' }, g)
    node.label.textContent = spec.text
    return node
  }

  function makeDim(spec) {
    const g = el('g', { class: 'dim' }, svg)
    g.style.opacity = 0
    const text = el('text', {}, g)
    text.textContent = spec.text
    return { spec, g, main: el('path', {}, g), ext: el('path', { class: 'ext' }, g), text, k: 0 }
  }

  // новый набор пометок: что осталось — живёт дальше, лишнее убирается
  function sync(map, list, make) {
    const next = new Map()
    for (const spec of list) {
      const old = map.get(spec.id)
      if (old) {
        old.spec = spec
        next.set(spec.id, old)
      } else next.set(spec.id, make(spec))
    }
    for (const [id, node] of map) if (!next.has(id)) node.g.remove()
    return next
  }

  function set({ labels: l = [], dims: d = [], bubbles: b = false }) {
    labels = sync(labels, l, makeLabel)
    dims = sync(dims, d, makeDim)
    showBubbles = b
    for (const node of labels.values()) node.width = 0
  }

  function resize(w, h) {
    W = w
    H = h
    U = Math.max(10, Math.min(w / 100, h / 56.25))
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    for (const node of labels.values()) node.width = 0
  }

  /** shown — насколько пометки проявлены (0…1); paper(x,y,z) — насколько точка на «бумажной» стороне. */
  function update(dt, shown, paper) {
    for (const node of labels.values()) {
      const s = node.spec
      const chip = !!node.rect
      const [wx, wy, wz] = s.at
      const [x, y, depth] = project(wx, wy, wz)
      const side = s.side ?? 1
      let ex = x + s.dx * U, ey = y + s.dy * U
      const target = depth < 1 && x > -20 && x < W + 20 ? shown * (chip ? 1 : paper(wx, wy, wz)) : 0
      node.k += (target - node.k) * Math.min(1, dt * 7)
      node.g.style.opacity = node.k < 0.02 ? 0 : node.k
      if (node.k < 0.02) continue
      if (!node.width) {
        node.label.style.fontSize = `${(chip ? 0.92 : 0.86) * U}px`
        node.width = node.label.getComputedTextLength()
      }
      const r = 0.74 * U
      node.dot.setAttribute('cx', x)
      node.dot.setAttribute('cy', y)
      node.dot.setAttribute('r', chip ? 0.24 * U : 0.17 * U)
      if (chip) {
        const pad = 0.65 * U, h = 1.9 * U, w = node.width + pad * 2
        // бирка не должна выходить за лист
        const bx = THREE.MathUtils.clamp(side > 0 ? ex : ex - w, 1.6 * U, W - w - 1.6 * U)
        ey = THREE.MathUtils.clamp(ey, 2.8 * U, H - 2.8 * U)
        node.line.setAttribute('points', `${x},${y} ${side > 0 ? bx : bx + w},${ey}`)
        node.rect.setAttribute('x', bx)
        node.rect.setAttribute('y', ey - h / 2)
        node.rect.setAttribute('width', w)
        node.rect.setAttribute('height', h)
        node.label.setAttribute('x', bx + pad)
        node.label.setAttribute('y', ey)
        continue
      }
      const len = node.width + 0.6 * U
      node.line.setAttribute('points', `${x},${y} ${ex},${ey} ${ex + side * (len + (node.num ? r * 2 : 0))},${ey}`)
      let tx = ex + side * 0.3 * U
      if (node.num) {
        const nx = ex + side * (r + 0.2 * U)
        node.num.setAttribute('cx', nx)
        node.num.setAttribute('cy', ey - r - 0.18 * U)
        node.num.setAttribute('r', r)
        node.numText.setAttribute('x', nx)
        node.numText.setAttribute('y', ey - r - 0.18 * U)
        node.numText.style.fontSize = `${0.8 * U}px`
        tx = nx + side * (r + 0.45 * U)
      }
      node.label.setAttribute('x', tx)
      node.label.setAttribute('y', ey - 0.55 * U)
      node.label.setAttribute('text-anchor', side > 0 ? 'start' : 'end')
    }

    for (const node of dims.values()) {
      const s = node.spec
      const [cx, cy, cz] = s.center
      right.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize()
      const a = world.set(cx, cy, cz).addScaledVector(right, -s.radius)
      const [ax, ay] = project(a.x, a.y, a.z)
      const b = world.set(cx, cy, cz).addScaledVector(right, s.radius)
      const [bx, by] = project(b.x, b.y, b.z)
      const target = shown * (s.always ? 1 : paper(cx, cy, cz))
      node.k += (target - node.k) * Math.min(1, dt * 7)
      node.g.style.opacity = node.k < 0.02 ? 0 : node.k
      if (node.k < 0.02) continue
      const top = Math.max(2.4 * U, Math.min(ay, by) - s.lift * U)
      const t = 0.34 * U
      node.ext.setAttribute('d', `M${ax},${ay - 0.4 * U}V${top - t}M${bx},${by - 0.4 * U}V${top - t}`)
      node.main.setAttribute('d', `M${ax},${top}H${bx}M${ax - t},${top + t}l${2 * t},${-2 * t}M${bx - t},${top + t}l${2 * t},${-2 * t}`)
      node.text.style.fontSize = `${0.82 * U}px`
      node.text.setAttribute('x', (ax + bx) / 2)
      node.text.setAttribute('y', top - 0.4 * U)
    }

    for (const bb of bubbles) {
      const o = showBubbles ? shown * paper(bb.x, 0, 29) : 0
      bb.g.style.opacity = o
      if (!o) continue
      const [x, y] = project(bb.x, 0, 29)
      bb.c.setAttribute('cx', x)
      bb.c.setAttribute('cy', y)
      bb.c.setAttribute('r', 0.82 * U)
      bb.t.textContent = bb.n
      bb.t.style.fontSize = `${0.82 * U}px`
      bb.t.setAttribute('x', x)
      bb.t.setAttribute('y', y)
    }
  }

  return { set, resize, update }
}
