// Девять листов проекта: куда летит камера, что оживает и что написано слева.
import * as THREE from 'three'
import { STAMPS, STAMP_Z, STAMP_R, RINGS } from './world/extras.js'
import { info } from './content.js'

export const REST = -2.6
export const DRAW = 170
export const REAL = -170
export const VIEW = { target: [0.6, 1.2, -0.4], az: 0.56, el: 0.505, dist: 106, sx: 0.135, sy: 0.045 }

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => clamp01(x) ** 2 * (3 - 2 * clamp01(x))
const fmt = (n) => Math.round(n).toLocaleString('ru-RU')
const on = (...keys) => Object.fromEntries(keys.map((k) => [k, 1]))
const off = (...keys) => Object.fromEntries(keys.map((k) => [k, 0]))
const approach = (cur, to, step) => (cur < to ? Math.min(to, cur + step) : Math.max(to, cur - step))
const set = (el, html) => { if (el && el._html !== html) el.innerHTML = el._html = html }

const head = (n, label, title) => `<p class="kicker">Лист ${n} · ${label}</p><h2>${title}</h2>`
const figure = (big, text) => `<div class="figure"><b>${big}</b><span>${text}</span></div>`
const chip = (at, text, dx = 3, dy = -5, extra = {}) => ({ id: text, at, text, dx, dy, style: 'chip', ...extra })

const PLANT = ['hall', 'reactor', 'reactor2', 'post', 'holder', 'chp', 'greenhouse', 'tank', 'pipeSlurry', 'pipeGas', 'pipeHeat', 'pipeSoil', 'truck']
const DUMP = ['landfill', 'factory', 'gate']

// ── 1. обложка ──────────────────────────────────────────────────────────────────
const cover = {
  name: 'Обложка', speaker: 0, steps: 1,
  state: () => ({
    pose: VIEW, plane: REST,
    labels: [
      { id: 'c1', at: [-13.7, 0.9, 6.15], dx: -2.2, dy: 8.4, side: -1, num: '1', text: 'приём пищевых отходов' },
      { id: 'c2', at: [-13.9, 6.8, -8.8], dx: 4.4, dy: -4.6, side: 1, num: '2', text: 'газгольдер' },
      { id: 'c3', at: [-4.6, 5.55, -8.0], dx: 6.4, dy: -3.9, side: 1, num: '3', text: 'биореактор' },
    ],
    dims: [{ id: 'dh', center: [-13.2, 4.2, -9.2], radius: 2.6, lift: 6.4, text: 'Ø 10 400' }],
    bubbles: true,
  }),
}

// ── 2. проблема ────────────────────────────────────────────────────────────────
const YEARS = [0, 5, 100, 500]
const toPos = (y) => (y / 500) ** (1 / 2.6)
const toYears = (p) => 500 * p ** 2.6
const problem = {
  name: 'Проблема', speaker: 0, steps: 4,
  enter(ctx) { ctx.values.pos = toPos(YEARS[ctx.step]) ; ctx.values.goal = ctx.values.pos },
  onStep(ctx) { ctx.values.goal = toPos(YEARS[ctx.step]) },
  leave(ctx) { for (const k of ['cup', 'can', 'bottle']) ctx.part(k).decay(0) },
  state: () => ({
    pose: { target: [-48, 5.2, -4], az: 0.34, el: 0.37, dist: 92, sx: 0.18, sy: 0.015 },
    plane: DRAW,
    show: { ...on(...DUMP, 'cup', 'can', 'bottle', 'plinths') },
    alive: on(...DUMP, 'cup', 'can', 'bottle', 'plinths'),
    spots: [[-49, -4, 21]],
    labels: [chip([-45, 5.2, -8], 'полигон', 5, -7), chip([-60.4, 14.5, -20], 'старое производство', 6, -1)],
  }),
  panel: () => `
    ${head(2, 'Проблема', 'Отходы копятся быстрее, чем исчезают')}
    ${figure('90–98 %', 'сырья в итоге уходит в отходы — так пишет учебник')}
    ${figure('406 тыс. т', 'мусора принял полигон Астаны за 2025 год')}
    <div class="control">
      <div class="years"><span>Пройдёт</span><b id="yearsOut">0 лет</b></div>
      <input id="yearsRange" type="range" min="0" max="1000" value="0" data-act="years" aria-label="Сколько лет прошло">
      <div class="scale"><i style="left:17%">5</i><i style="left:54%">100</i><i style="left:100%">500</i></div>
      <p class="hint" id="yearsNote"></p>
    </div>`,
  act(name, value, ctx) { if (name === 'years') ctx.values.pos = ctx.values.goal = value / 1000 },
  frame(ctx, dt) {
    const v = ctx.values
    v.pos = approach(v.pos ?? 0, v.goal ?? 0, dt * 0.3)
    const y = toYears(v.pos)
    ctx.part('cup').decay(smooth((y - 3.7) / 1.25))
    ctx.part('can').decay(smooth((y - 80) / 19))
    ctx.part('bottle').decay(smooth((y - 430) / 68))
    const n = Math.round(y)
    const word = n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'года' : 'лет'
    set(ctx.el('yearsOut'), `${n} ${word}`)
    set(ctx.el('yearsNote'), y >= 497 ? 'Бутылка исчезла. Через пятьсот лет.' : y >= 99 ? 'Банки больше нет, а бутылка всё лежит.' : y >= 4.9 ? 'Бумажная посуда разложилась.' : 'Всё это пока лежит на свалке.')
    const r = ctx.el('yearsRange')
    if (r && document.activeElement !== r) r.value = Math.round(v.pos * 1000)
  },
}

// ── 3. принципы ────────────────────────────────────────────────────────────────
const PRINCIPLES = [
  ['Предупреждения', 'вред природе — как можно меньше, пока она может восстановиться'],
  ['Демократический', 'информация открыта всем; отходы одного участка — сырьё для другого'],
  ['Регулярности', 'самые эффективные способы: экономить сырьё, энергию и воду'],
]
const ringPoint = (i) => [RINGS.cx + RINGS.list[i].rx * 0.76, 0.3, RINGS.cz - RINGS.list[i].rz * 0.65]
const principles = {
  name: 'Принципы', speaker: 0, steps: 4,
  state(step) {
    const shown = [1, 2, 3].filter((i) => step >= i).map((i) => `pillar${i}`)
    return {
      pose: { target: [0.9, 2, 1.5], az: 0, el: 1.05, dist: 162, sx: 0.175, sy: -0.012 },
      plane: DRAW,
      show: { ...on('ringOuter', 'ringMiddle', 'ringInner', ...shown), ...off('trees', 'city', 'baiterek', 'lamps', 'turbine') },
      alive: on(...shown),
      labels: [
        chip(ringPoint(2), 'химические меры', 4.5, 6),
        chip(ringPoint(1), 'технологические меры', 6, 2.2),
        chip(ringPoint(0), 'организационные меры', 3, -5.4),
        ...(step >= 1 ? [chip([-30.8, 1, 17.6], 'I · предупреждения', 2, 5)] : []),
        ...(step >= 2 ? [chip([32.6, 1, 17.6], 'II · демократический', -2, 5, { side: -1 })] : []),
        ...(step >= 3 ? [chip([0.9, 10, -28.8], 'III · регулярности', -5, -0.6, { side: -1 })] : []),
      ],
    }
  },
  panel: (step) => `
    ${head(3, 'Принципы', 'Как проектируют чистое производство')}
    <blockquote>«Технология без отходов заключается в обеспечении надлежащего использования природных ресурсов и энергии…»<cite>Общая декларация, Женева, 1979</cite></blockquote>
    <ol class="steps">${PRINCIPLES.map(([t, d], i) => `<li class="${step > i ? 'on' : ''} ${step === i + 1 ? 'now' : ''}" data-act="open" data-value="pillar${i + 1}"><b>${t}</b><span>${d}</span></li>`).join('')}</ol>
    <p class="hint">Три круга вокруг площадки — три группы мер.</p>`,
}

// ── 4. наш проект ──────────────────────────────────────────────────────────────
const projectStages = [
  'Смотрим на чертёж: здесь будет комплекс для пищевых отходов города.',
  '<b>Приём.</b> Отходы привозят из столовых и рынков, измельчают и обеззараживают.',
  '<b>Биореакторы.</b> Бактерии без кислорода разлагают отходы и выделяют газ.',
  '<b>Внутри реактора:</b> 35–40 °C, мешалка и 3–5 недель — и отходы становятся газом и удобрением.',
]
const project = {
  name: 'Наш проект', speaker: 1, steps: 5,
  enter(ctx) { ctx.values.truck = ctx.step >= 1 ? 1 : 0.3; ctx.values.tons ??= 50 },
  leave(ctx) { ctx.part('truck').place(1) },
  state(step) {
    const alive = {}
    if (step >= 1) Object.assign(alive, on('truck', 'hall'))
    if (step >= 2) Object.assign(alive, on('reactor', 'reactor2', 'post', 'pipeSlurry', 'holder', 'pipeGas'))
    if (step >= 4) Object.assign(alive, on(...PLANT, 'greenhouse', 'tank'))
    const poses = [
      { target: [-5, 2, -2], az: 0.55, el: 0.46, dist: 82, sx: 0.17, sy: 0.02 },
      { target: [-17, 2, 5], az: 0.4, el: 0.42, dist: 46, sx: 0.17, sy: 0.02 },
      { target: [2.5, 2.5, -6], az: 0.5, el: 0.5, dist: 62, sx: 0.17, sy: 0.02 },
      { target: [-3, 3.2, -9], az: 0.75, el: 0.55, dist: 42, sx: 0.17, sy: 0.01 },
      { target: [0, 1, 0], az: 0.52, el: 0.55, dist: 100, sx: 0.17, sy: 0.03 },
    ]
    const labels = []
    if (step === 1) labels.push(chip([-14, 5.2, 3], 'приёмный цех', 4, -4))
    if (step === 2) labels.push(chip([-3, 6.4, -9], 'биореакторы', -4, -4, { side: -1 }), chip([-13.2, 7, -9.2], 'газгольдер', -3, -3, { side: -1 }))
    if (step === 3) labels.push(...info('reactor').labels.map((l) => chip([-3 + l.o[0], l.o[1], -9 + l.o[2]], l.text, l.o[0] < -1 ? -4 : 5, l.o[1] > 4 ? -4 : l.o[1] > 2 ? -1 : 3, { side: l.o[0] < -1 ? -1 : 1 })))
    return { pose: poses[step], plane: DRAW, alive, open: step === 3 ? { reactor: 1 } : {}, show: step === 3 ? off('pipeGas', 'chp') : {}, labels }
  },
  panel(step, ctx) {
    const why = `<p class="lead">Почему пищевые отходы? Их <b>нельзя захоранивать на полигоне</b>, а акиматы должны стимулировать переработку — в компост или биогаз <button class="ref" data-act="open" data-value="gate">ст. 351</button>.</p>`
    const body = step < 4
      ? `<p class="now-text">${projectStages[step]}</p>`
      : `<div class="control calc">
          <div class="years"><span>Отходов в день</span><b id="tonsOut">${ctx.values.tons} т</b></div>
          <input type="range" min="10" max="100" step="5" value="${ctx.values.tons}" data-act="tons" aria-label="Тонн отходов в день">
          <div class="outs"><div><b id="gasOut"></b><span>м³ биогаза</span></div><div><b id="elOut"></b><span>МВт·ч электричества</span></div><div><b id="heatOut"></b><span>МВт·ч тепла</span></div></div>
          <p class="hint">Оценка по типовым значениям, не проектный расчёт: 150 м³ газа с тонны, с 1 м³ — 2 кВт·ч электричества и 2,5 кВт·ч тепла.</p>
        </div>`
    return `${head(4, 'Наш проект', 'Биогазовый комплекс для Астаны')}${step < 3 ? why : ''}${body}`
  },
  act(name, value, ctx) { if (name === 'tons') ctx.values.tons = +value },
  frame(ctx, dt) {
    ctx.values.truck = approach(ctx.values.truck ?? 0.3, ctx.step >= 1 ? 1 : 0.3, dt * 0.24)
    ctx.part('truck').place(ctx.values.truck)
    const gas = ctx.values.tons * 150
    set(ctx.el('tonsOut'), `${ctx.values.tons} т`)
    set(ctx.el('gasOut'), `≈ ${fmt(gas)}`)
    set(ctx.el('elOut'), `≈ ${fmt((gas * 2) / 1000)}`)
    set(ctx.el('heatOut'), `≈ ${fmt((gas * 2.5) / 1000)}`)
  },
}

// ── 5. замкнутый круг ──────────────────────────────────────────────────────────
const NODES = ['Кухни', 'Приём', 'Реактор', 'Энергия', 'Теплицы', 'Овощи']
const LOOP = [
  'Соединим всё в один круг. Нажимай «Соединить».',
  '<b>Кухни → приём.</b> Мусоровоз привозит пищевые отходы.',
  '<b>Приём → реактор.</b> Измельчённая масса идёт к бактериям.',
  '<b>Реактор → энергия.</b> Газ даёт электричество и тепло.',
  '<b>Энергия → теплицы.</b> Горячая вода греет их даже зимой.',
  '<b>Реактор → грядки.</b> Остаток брожения — удобрение.',
  '<b>Теплицы → кухни.</b> Овощи возвращаются в город.',
]
function ringSvg(step) {
  const C = 150, R = 104
  const at = (i, r = R) => [C + r * Math.sin((i / 6) * Math.PI * 2), C - r * Math.cos((i / 6) * Math.PI * 2)]
  let out = `<svg class="loop ${step >= 6 ? 'closed' : ''}" viewBox="-30 6 360 290" aria-hidden="true">`
  for (let i = 0; i < 6; i++) {
    const [x0, y0] = at(i + 0.17), [x1, y1] = at(i + 0.83)
    out += `<path class="arc ${step > i ? 'on' : ''}" d="M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}"/>`
  }
  NODES.forEach((n, i) => {
    const lit = step >= 6 || (step > 0 && i <= step)
    const [x, y] = at(i), [tx, ty] = at(i, R + 34)
    const anchor = i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end'
    out += `<g class="node ${lit ? 'on' : ''}"><circle cx="${x}" cy="${y}" r="9"/><text x="${anchor === 'middle' ? tx : tx + (i < 3 ? -12 : 12)}" y="${ty + (i === 0 ? 10 : i === 3 ? -2 : 5)}" text-anchor="${anchor}">${n}</text></g>`
  })
  return `${out}<text class="mid" x="${C}" y="${C - 4}">${step >= 6 ? 'Круг' : `${step} из 6`}</text><text class="mid2" x="${C}" y="${C + 22}">${step >= 6 ? 'замкнулся' : 'соединено'}</text></svg>`
}
const loop = {
  name: 'Замкнутый круг', speaker: 1, steps: 7,
  enter(ctx) { ctx.values.truck = ctx.step >= 1 ? 1 : 0.3; ctx.values.veg = ctx.step >= 6 ? 0.5 : 0 },
  leave(ctx) { ctx.part('truck').place(1); ctx.part('vegTruck').place(0) },
  state(step) {
    const alive = {}
    if (step >= 1) Object.assign(alive, on('truck', 'hall'))
    if (step >= 2) Object.assign(alive, on('pipeSlurry', 'reactor', 'reactor2', 'post'))
    if (step >= 3) Object.assign(alive, on('pipeGas', 'holder', 'chp'))
    if (step >= 4) Object.assign(alive, on('pipeHeat', 'greenhouse'))
    if (step >= 5) Object.assign(alive, on('pipeSoil', 'tank'))
    if (step >= 6) alive.vegTruck = 1
    const labels = []
    if (step >= 1 && step < 6) labels.push(chip([-20, 2.6, 9.3], 'отходы из кухонь', 2, 7))
    if (step >= 3 && step < 6) labels.push(chip([4.5, 3, 0.8], 'электричество и тепло', 8, -9))
    return {
      pose: { target: [-1.5, 1, 2], az: 0.3, el: 0.76, dist: 110, sx: 0.18, sy: 0.02 },
      plane: step >= 6 ? REAL : DRAW, planeDur: 3.2,
      show: step >= 6 ? on('vegTruck') : {},
      alive, labels,
    }
  },
  panel: (step) => `
    ${head(5, 'Замкнутый круг', 'Отходы одного —<br>сырьё для другого')}
    ${ringSvg(step)}
    <p class="now-text">${LOOP[step]}</p>
    <button class="big" data-act="next">${step >= 6 ? 'Дальше' : 'Соединить'}</button>`,
  frame(ctx, dt) {
    const v = ctx.values
    v.truck = approach(v.truck ?? 0.3, ctx.step >= 1 ? 1 : 0.3, dt * 0.24)
    ctx.part('truck').place(v.truck)
    v.veg = ctx.step >= 6 ? approach(v.veg ?? 0, 0.56, dt * 0.085) : 0
    ctx.part('vegTruck').place(v.veg)
  },
}

// ── 6. контроль и опыт ─────────────────────────────────────────────────────────
const EXAMPLES = {
  shymkent: ['Шымкент', 'Завод по утилизации перерабатывает около 200 тыс. т мусора в год.'],
  sweden: ['Швеция', 'Отходы служат топливом: из них получают электричество.'],
  adidas: ['Adidas', 'Кроссовки из рыболовных сетей и пластика, выловленных из океана.'],
}
const control = {
  name: 'Контроль и опыт', speaker: 1, steps: 4,
  enter(ctx) { ctx.values.was = ctx.step === 1; ctx.values.chip = 'shymkent' },
  onStep(ctx) { ctx.values.was = ctx.step === 1 },
  state(step, ctx) {
    const was = ctx.values.was
    const sensors = ['sensorAir', 'sensorWell', 'sensorSoil']
    return {
      pose: was ? { target: [-24, 0, -3], az: 0.34, el: 0.6, dist: 128, sx: 0.17, sy: 0.02 } : { target: [-3, 0, 1], az: 0.34, el: 0.62, dist: 118, sx: 0.17, sy: 0.02 },
      plane: was ? DRAW : REAL, planeDur: 2.4,
      show: was ? on(...DUMP) : on(...sensors),
      alive: was ? on(...DUMP) : on(...sensors, ...PLANT),
      spots: was ? [[-49, -4, 22]] : [],
      labels: was
        ? [chip([-50, 5.5, -8], 'всё уходит на свалку', 4, -6)]
        : [chip([-26.4, 5.8, 14.4], 'воздух', 3, -6), chip([27.6, 2.2, 13.2], 'подземная вода', -4, 7, { side: -1 }), chip([4.4, 3.2, 6.4], 'почва', -5, 8, { side: -1 })],
    }
  },
  panel(step, ctx) {
    const [title, text] = EXAMPLES[ctx.values.chip]
    return `
    ${head(6, 'Контроль и опыт', 'Проект проверяют до стройки и после')}
    <dl class="defs">
      <div><dt>Экспертиза</dt><dd>независимая научная проверка при проектировании, строительстве и работе</dd></div>
      <div><dt>Мониторинг</dt><dd>постоянные наблюдения за воздухом, водой и почвой <button class="ref" data-act="open" data-value="sensorAir">датчики</button></dd></div>
    </dl>
    <div class="switch" role="group" aria-label="Сравнение"><button data-act="was" data-value="1" class="${ctx.values.was ? 'on' : ''}">Было</button><button data-act="was" data-value="0" class="${ctx.values.was ? '' : 'on'}">Стало</button></div>
    <div class="examples ${step >= 3 ? 'show' : ''}">
      <p>Уже работает</p>
      <div class="chips">${Object.entries(EXAMPLES).map(([k, [n]]) => `<button data-act="chip" data-value="${k}" class="${ctx.values.chip === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="now-text"><b>${title}.</b> ${text}</p>
    </div>`
  },
  act(name, value, ctx) {
    if (name === 'was') { ctx.values.was = value === '1'; ctx.refresh() }
    if (name === 'chip') { ctx.values.chip = value; ctx.refresh() }
  },
}

// ── 7. законы ──────────────────────────────────────────────────────────────────
const LAWS = [
  ['Конституция РК, 2026', 'статья 37: беречь природу — обязанность каждого'],
  ['Экологический кодекс, 2021', '«загрязнитель платит»; отходы сначала предотвращать'],
  ['Водный кодекс, 2025', 'охрана воды от загрязнения — приоритет'],
  ['Закон об органической продукции, 2024', '«органический» — только с сертификатом'],
]
const inkAll = (ctx, p) => STAMPS.forEach((s, i) => ctx.pipeline.setInk(i, s.x, STAMP_Z, STAMP_R, smooth((p[i] - 0.45) / 0.04), s.tilt))
const laws = {
  name: 'Законы РК', speaker: 2, steps: 5,
  enter(ctx) { ctx.values.press = STAMPS.map((_, i) => (i < ctx.step - 1 ? 1 : 0)) },
  onStep(ctx) { ctx.values.press = ctx.values.press.map((p, i) => (i < ctx.step - 1 ? 1 : i >= ctx.step ? 0 : p)) },
  leave(ctx) { inkAll(ctx, [0, 0, 0, 0]); for (let i = 1; i <= 4; i++) ctx.part(`stamp${i}`).press(0) },
  state: () => {
    const stamps = ['stamp1', 'stamp2', 'stamp3', 'stamp4']
    return {
      pose: { target: [-3.6, 0, 36.4], az: 0, el: 0.93, dist: 88, sx: 0.19, sy: 0.01 },
      plane: DRAW,
      show: { ...on('frames', ...stamps), ...off('city', 'baiterek') },
      alive: on(...stamps),
      labels: [chip([-3.6, 0.3, 44.4], 'лист согласования проекта', 0, 3.4, { side: 1 })],
    }
  },
  panel: (step) => `
    ${head(7, 'Законы РК', 'Четыре печати на нашем проекте')}
    <ol class="steps laws">${LAWS.map(([t, d], i) => `<li class="${step > i ? 'on' : ''} ${step === i + 1 ? 'now' : ''}" data-act="open" data-value="stamp${i + 1}"><b>${t}</b><span>${d}</span></li>`).join('')}</ol>
    <button class="big" data-act="next">${step >= 4 ? 'Дальше' : 'Поставить печать'}</button>`,
  frame(ctx, dt) {
    const p = ctx.values.press
    p.forEach((v, i) => {
      if (i === ctx.step - 1 && v < 1) {
        p[i] = Math.min(1, v + dt / 1.5)
        if (v < 0.45 && p[i] >= 0.45) ctx.shake(0.55)
      }
      ctx.part(`stamp${i + 1}`).press(p[i])
    })
    inkAll(ctx, p)
  },
}

// ── 8. примеры ────────────────────────────────────────────────────────────────
const ITEMS = {
  plastic: ['Пластик', 'в жёлтый контейнер, на переработку'],
  paper: ['Бумагу', 'в синий контейнер, на переработку'],
  glass: ['Стеклотару', 'в зелёный контейнер'],
  food: ['Пищевые отходы', 'в наш биореактор'],
  battery: ['Аккумулятор', 'в пункт приёма'],
}
const BUTTONS = [['plastic', 'Пластик'], ['paper', 'Бумага'], ['glass', 'Стекло'], ['food', 'Пища'], ['battery', 'Аккумулятор']]
const tabOf = (step) => (step === 0 ? 'ncoc' : step === 1 ? 'litter' : 'gate')
const examples = {
  name: 'Примеры', speaker: 2, steps: 5,
  enter(ctx) { ctx.values.thrown = null; ctx.part('flyers').reset(); this.onStep(ctx) },
  onStep(ctx) {
    const auto = ctx.step === 3 ? 'plastic' : ctx.step === 4 ? 'food' : null
    if (auto) { ctx.values.thrown = auto; ctx.part('flyers').throw(auto, ctx.time) }
  },
  leave(ctx) { ctx.part('flyers').reset(); ctx.part('gate').alarm(false) },
  state(step) {
    const tab = tabOf(step)
    const poses = {
      ncoc: { target: [-30.5, 1.6, -9], az: 0.45, el: 0.46, dist: 46, sx: 0.19, sy: 0.02 },
      litter: { target: [-27.5, 0.6, 11], az: 0.22, el: 0.5, dist: 32, sx: 0.19, sy: 0.02 },
      gate: { target: [-29.6, 1.8, 4.4], az: 0.2, el: 0.42, dist: 40, sx: 0.19, sy: 0.015 },
    }
    const parts = [...DUMP, 'bins', 'sulfur', 'flyers', 'litter']
    return {
      pose: poses[tab], plane: DRAW,
      show: on(...parts), alive: on(...parts, 'hall', 'truck'),
      spots: [[-34, -3, 20]],
      labels: tab === 'ncoc' ? [chip([-27.6, 4.2, -11.6], 'серные блоки', 4, -4)]
        : tab === 'litter' ? [chip([-26.4, 0.7, 12.8], 'мусор в неположенном месте', 4, -5)]
        : [chip([-30.4, 3.9, 6.4], 'на захоронение — не всё', 3, -5.5)],
    }
  },
  panel(step, ctx) {
    const tab = tabOf(step)
    const tabs = [['ncoc', 'NCOC', 0], ['litter', 'Мусор', 1], ['gate', 'Полигон', 2]]
    const body = tab === 'ncoc'
      ? `${figure('2,3 трлн ₸', 'штраф оператору Кашагана за хранение серы сверх разрешённого объёма')}<p class="now-text">Это «загрязнитель платит» на деле. Суды Казахстана штраф поддержали, спор ещё идёт в международном арбитраже.</p>`
      : tab === 'litter'
        ? `${figure('43 250 ₸', 'за мусор в неположенном месте — или 40 часов общественных работ')}<p class="now-text">Повторно в течение года — 86 500 ₸ или 80 часов.<br><small>Статья 434-2 КоАП, МРП 2026 года.</small></p>`
        : `<p class="lead">Можно ли выбросить это на полигон?</p>
           <div class="chips throw">${BUTTONS.map(([k, n]) => `<button data-act="throw" data-value="${k}" class="${ctx.values.thrown === k ? 'on' : ''}">${n}</button>`).join('')}</div>
           <div class="verdict" id="verdict"></div>`
    return `${head(8, 'Закон в деле', 'Что бывает за нарушения')}
      <div class="switch three">${tabs.map(([k, n, s]) => `<button data-act="tab" data-value="${s}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>${body}`
  },
  act(name, value, ctx) {
    if (name === 'tab') ctx.setStep(+value)
    if (name === 'throw') { ctx.values.thrown = value; ctx.part('flyers').throw(value, ctx.time); ctx.refresh() }
  },
  frame(ctx) {
    const refusing = ctx.part('flyers').fly(ctx.time)
    ctx.part('gate').alarm(refusing && Math.floor(ctx.time * 7) % 2 === 0)
    const t = ctx.values.thrown
    set(ctx.el('verdict'), t ? `<b>Нельзя.</b> ${ITEMS[t][0]} — ${ITEMS[t][1]}. <button class="ref" data-act="open" data-value="gate">ст. 351</button>` : 'Выберите предмет.')
  },
}

// ── 9. вывод ──────────────────────────────────────────────────────────────────
const finale = {
  name: 'Вывод', speaker: 2, steps: 3,
  enter(ctx) { ctx.part('vegTruck').place(0.03) },
  leave(ctx) { ctx.part('vegTruck').place(0) },
  state(step) {
    const eye = { target: [3.5, 4.6, -5], az: 0.4, el: 0.14, dist: 62, fov: 33, sx: 0.13, sy: -0.035 }
    return {
      pose: step === 0 ? VIEW : step === 1 ? eye : { ...eye, az: 0.31, dist: 58 },
      poseDur: step === 1 ? 4.2 : 3,
      plane: step === 0 ? REST : REAL, planeDur: step === 0 ? 2.4 : 4.6,
      haze: step === 0 ? 1 : 0.12,
      show: on('vegTruck'),
      alive: step === 0 ? {} : on(...PLANT, 'vegTruck'),
      seal: true,
      labels: [],
    }
  },
  panel(step, ctx) {
    if (step === 0) return `${head(9, 'Вывод', 'Экспертиза пройдена')}<p class="lead">Проект проверен по принципам, мониторингу и законам. Теперь чертёж можно строить.</p><button class="big" data-act="next">Построить</button>`
    if (step === 1) return `${head(9, 'Вывод', 'Чертёж стал настоящим')}
      <ol class="takeaways"><li><b>Отходы — это сырьё.</b> Из них получают газ, тепло, удобрение и овощи.</li><li><b>Чистоту проектируют заранее:</b> принципы, экспертиза, мониторинг.</li><li><b>Законы защищают природу,</b> а беречь её обязан каждый.</li></ol>`
    return `${head(9, 'Вопрос классу', 'Какие предприятия в нашем регионе выпускают экологически чистую продукцию?')}
      <p class="thanks">Спасибо за внимание!</p><p class="names">${ctx.names().join(' · ')}</p>`
  },
}

export const SLIDES = [cover, problem, principles, project, loop, control, laws, examples, finale]
