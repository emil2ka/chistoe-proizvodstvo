// Режиссёр: плавно ведёт сцену к тому, что просит слайд — что показать, что «оживить», что разобрать.
import * as THREE from 'three'
import { DUMP_DIRT } from './materials.js'

// то, чего не видно, пока слайд сам не попросит
const HIDDEN = new Set([
  'landfill', 'factory', 'gate', 'bins', 'sulfur', 'flyers', 'litter', 'cup', 'can', 'bottle', 'plinths',
  'ringOuter', 'ringMiddle', 'ringInner', 'pillar1', 'pillar2', 'pillar3',
  'sensorAir', 'sensorWell', 'sensorSoil', 'stamp1', 'stamp2', 'stamp3', 'stamp4', 'frames', 'vegTruck',
])
const SPEED = { show: 1 / 1.0, alive: 1 / 1.35, open: 1 / 1.25 }

const approach = (cur, to, step) => (cur < to ? Math.min(to, cur + step) : Math.max(to, cur - step))
export const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2)

export function createDirector(world, pipeline) {
  const parts = [...world.registry.list.values()]
  for (const p of parts) {
    p.show = HIDDEN.has(p.key) ? 0 : 1
    p.alive = 0
    p.openK = 0
    p.isolated = false
  }
  let state = { show: {}, alive: {}, open: {}, spots: [] }
  let selected = null // деталь, которую рассматривают крупно
  let selectedMode = 'live'
  const spotNow = new Map() // слайдовые пятна настоящей земли

  // цветная подкраска колец прямо на чертеже
  pipeline.setTint(173, new THREE.Color('#e89a72'), 0.55)
  pipeline.setTint(174, new THREE.Color('#ecc766'), 0.55)
  pipeline.setTint(175, new THREE.Color('#8db3df'), 0.55)

  function set(next, instant = false) {
    state = { show: {}, alive: {}, open: {}, spots: [], ...next }
    if (instant) update(99, 0)
  }

  function select(key, mode = 'live') {
    selected = key
    selectedMode = mode
  }

  function targets(p) {
    let show = state.show[p.key] ?? (HIDDEN.has(p.key) ? 0 : 1)
    let alive = state.alive[p.key] ?? 0
    let open = state.open[p.key] ?? 0
    if (selected) {
      if (p.key === selected) {
        show = 1
        alive = selectedMode === 'draw' ? 0 : 1
        open = selectedMode === 'cut' ? 1 : 0
      } else open = 0
    }
    return { show, alive, open }
  }

  function update(dt, time, isolate = 0) {
    for (const p of parts) {
      const t = targets(p)
      const instant = selected && p.key === selected
      p.show = approach(p.show, t.show, dt * (instant ? 3 : SPEED.show))
      p.alive = approach(p.alive, t.alive, dt * (instant ? 2.2 : SPEED.alive))
      p.openK = approach(p.openK, t.open, dt * SPEED.open)
      p.isolated = !!selected && p.key !== selected
      const hidden = p.isolated && isolate > 0.985
      p.group.visible = p.show > 0.001 && !hidden
      const s = ease(p.show)
      if (p.flat) p.group.scale.y = Math.max(0.001, s)
      if (p.rise) p.group.position.y = -(1 - s) * p.rise
      p.open?.(ease(p.openK))
      if (p.lights) for (const l of p.lights) l.light.intensity = p.group.visible ? l.power * ease(p.alive) : 0
      if (p.group.visible) p.tick?.(time)
      else p.off?.()
      const n = p.ids.length
      p.ids.forEach((id, i) => {
        const k = p.path ? Math.min(1, Math.max(0, p.alive * n - i)) : ease(p.alive)
        pipeline.setAlive(id, p.group.visible ? k : 0, p.height, p.path ? 1 : 0)
      })
    }
    // пятна настоящей земли: под ожившими деталями и те, что задал слайд
    const spots = []
    for (const p of parts) {
      if (!p.spot || !p.group.visible || p.alive <= 0.001) continue
      const [x, z, r] = p.spot
      const k = ease(p.alive)
      spots.push([x, z, r * k * ease(p.show), k < 0.999 ? 1 : 0])
    }
    const wanted = new Set()
    for (const [x, z, r] of state.spots) {
      const key = `${x}|${z}|${r}`
      wanted.add(key)
      if (!spotNow.has(key)) spotNow.set(key, { x, z, r, k: 0 })
    }
    for (const [key, s] of spotNow) {
      s.k = approach(s.k, wanted.has(key) ? 1 : 0, dt / 1.8)
      if (s.k <= 0 && !wanted.has(key)) spotNow.delete(key)
      else spots.push([s.x, s.z, s.r * ease(s.k), s.k < 0.999 ? 1 : 0])
    }
    spots.sort((a, b) => b[2] - a[2])
    pipeline.setSpots(spots)
    DUMP_DIRT.value = ease(world.registry.get('landfill').show)
  }

  return {
    set,
    select,
    update,
    get selected() { return selected },
    part: (key) => world.registry.get(key),
  }
}
