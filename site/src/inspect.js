// «Рассмотреть деталь»: остальное растворяется в бумаге, камера подлетает, деталь можно разобрать.
import { info, ALIAS } from './content.js'
import { STAMPS, STAMP_Z, STAMP_R } from './world/extras.js'

export function createInspector({ director, rig, pipeline, ui, restore }) {
  let key = null, mode = 'live', isolate = 0

  const part = () => director.part(key)
  const focusOf = (p) => (typeof p.focus === 'function' ? p.focus() : p.focus)

  function fly(duration = 1.5) {
    const f = focusOf(part())
    const p = mode === 'cut' && f.cut ? f.cut : f
    rig.go({ target: p.target, az: p.az, el: p.el, dist: p.dist, fov: 26, sx: -0.135, sy: 0.01 }, duration)
    rig.autoSpin(mode === 'cut' ? 0 : 0.06)
  }

  function paintStamp(k, amount) {
    const i = Number(k.slice(5)) - 1
    const s = STAMPS[i]
    pipeline.setInk(i, s.x, STAMP_Z, STAMP_R, amount, s.tilt)
  }

  const api = {
    get key() { return key },
    get mode() { return mode },
    get isolate() { return isolate },
    open(next, nextMode = 'live') {
      const p = director.part(next)
      if (!p || !info(next) || !p.focus) return false
      if (key?.startsWith('stamp') && key !== next) paintStamp(key, 0)
      const switching = !!key
      if (switching) isolate = 1
      key = next
      const hasCut = !!info(key).cut
      mode = nextMode === 'cut' && !hasCut ? 'live' : nextMode
      director.select(key, mode)
      pipeline.setSelection(p.ids)
      fly(switching ? 1.2 : 1.6)
      ui.card(key, mode, hasCut)
      return true
    },
    setMode(m) {
      if (!key) return
      mode = m
      director.select(key, mode)
      fly(1.1)
      ui.card(key, mode, !!info(key).cut)
    },
    step(dir) {
      const order = ui.order
      const at = order.indexOf(ALIAS[key] ?? key)
      for (let k = 1; k <= order.length; k++) {
        if (api.open(order[(at + dir * k + order.length * 2) % order.length])) return
      }
    },
    close() {
      if (!key) return
      if (key.startsWith('stamp')) paintStamp(key, 0)
      key = null
      director.select(null)
      ui.card(null)
      restore()
    },
    /** после того как слайд подвинул свои вещи: рассматриваемая деталь должна быть на виду */
    override() {
      if (!key) return
      if (key === 'cup' || key === 'can' || key === 'bottle') part().decay(0)
      if (key.startsWith('stamp')) paintStamp(key, 1)
    },
    update(dt) {
      const to = key ? 1 : 0
      isolate = isolate < to ? Math.min(to, isolate + dt * 2.2) : Math.max(to, isolate - dt * 2.6)
      if (!key && isolate === 0) pipeline.setSelection(null)
    },
    jump() {
      isolate = key ? 1 : 0
      if (key) {
        const f = focusOf(part())
        const p = mode === 'cut' && f.cut ? f.cut : f
        rig.jump({ target: p.target, az: p.az, el: p.el, dist: p.dist, sx: -0.135, sy: 0.01 })
        rig.autoSpin(0)
      }
    },
    /** подписи внутри разреза и размер на чертеже */
    notes() {
      if (!key) return { labels: [], dims: [] }
      const d = info(key), p = part(), f = focusOf(p)
      const cx = f.target[0], cz = f.target[2]
      const labels = mode === 'cut' ? (d.labels ?? []).map((l) => ({
        id: `i-${key}-${l.text}`, style: 'chip', text: l.text,
        at: [cx + l.o[0], l.o[1], cz + l.o[2]],
        side: l.side ?? (l.o[0] < -1 ? -1 : 1), dx: l.dx ?? (l.o[0] < -1 ? -4 : 4.5), dy: l.dy ?? (l.o[1] > 4 ? -3.5 : l.o[1] > 2 ? -3 : 3),
      })) : []
      const sizes = { reactor: [4.8, 4.6, 'Ø 19 200'], reactor2: [4.8, 4.6, 'Ø 19 200'], post: [3.3, 3.5, 'Ø 13 200'], holder: [2.6, 4.2, 'Ø 10 400'], tank: [3.2, 1.3, 'Ø 12 800'] }
      const s = sizes[key]
      const dims = s && mode === 'draw' ? [{ id: `i-dim-${key}`, center: [cx, s[1], cz], radius: s[0], lift: 7.5, text: s[2], always: true }] : []
      return { labels, dims }
    },
  }
  return api
}
