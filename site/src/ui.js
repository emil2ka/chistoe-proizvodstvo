// Всё, что поверх сцены кнопками и текстом: панель слайда, штамп, листание, карточка детали, перечень и шпаргалка.
import { SPEAKERS, SPEC, NOTES, info } from './content.js'
import { SLIDES } from './slides.js'

const $ = (id) => document.getElementById(id)
const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch { /* приватное окно */ } },
}

export function createUI(on) {
  const root = document.documentElement
  const panel = $('panel'), card = $('card'), spec = $('spec'), notes = $('notes'), tip = $('tip')
  const names = SPEAKERS.map((n, i) => store.get(`eco.name${i}`) || n)
  let slide = 0, panelKey = ''

  // имена в штампе можно вписать прямо на обложке
  const list = $('names')
  names.forEach((name, i) => {
    const li = document.createElement('li')
    li.textContent = name
    li.contentEditable = 'plaintext-only'
    li.spellcheck = false
    li.dataset.blank = name === 'Имя Фамилия'
    li.addEventListener('focus', () => {
      if (li.dataset.blank === 'true') getSelection().selectAllChildren(li)
    })
    li.addEventListener('keydown', (e) => {
      e.stopPropagation()
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); li.blur() }
    })
    li.addEventListener('blur', () => {
      names[i] = li.textContent.trim() || SPEAKERS[i]
      li.textContent = names[i]
      li.dataset.blank = names[i] === 'Имя Фамилия'
      store.set(`eco.name${i}`, names[i])
      speaker()
    })
    list.appendChild(li)
  })

  function speaker() {
    const who = SLIDES[slide].speaker
    ;[...list.children].forEach((li, i) => li.classList.toggle('now', i === who))
    $('who').textContent = names[who] === 'Имя Фамилия' ? `${who + 1}-й спикер` : names[who]
  }

  const ticks = $('pager').querySelector('.ticks')
  SLIDES.forEach((s, i) => {
    const b = document.createElement('button')
    b.title = `${i + 1}. ${s.name}`
    b.setAttribute('aria-label', b.title)
    b.addEventListener('click', () => on.slide(i))
    ticks.appendChild(b)
  })

  const specOrder = []
  spec.innerHTML = `<header><b>Спецификация</b><button class="x" aria-label="Закрыть">✕</button></header>${SPEC.map(([group, keys]) => `<p>${group}</p><ul>${keys.map((k) => {
    specOrder.push(k)
    return `<li><button data-key="${k}"><i>${specOrder.length}</i>${info(k).title}</button></li>`
  }).join('')}</ul>`).join('')}`
  spec.querySelector('.x').addEventListener('click', () => (spec.hidden = true))
  spec.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-key]')
    if (!b) return
    spec.hidden = true
    on.open(b.dataset.key)
  })

  // кнопки внутри панели слайда
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (!b || b.tagName === 'INPUT') return
    const { act, value } = b.dataset
    if (act === 'next') on.next()
    else if (act === 'open') on.open(value)
    else on.act(act, value)
    b.blur?.()
  })
  panel.addEventListener('input', (e) => {
    if (e.target.dataset.act) on.act(e.target.dataset.act, e.target.value)
  })
  panel.addEventListener('change', (e) => e.target.blur())

  card.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-card]')
    if (!b) return
    const [what, value] = b.dataset.card.split(':')
    if (what === 'close') on.close()
    else if (what === 'mode') on.mode(value)
    else if (what === 'step') on.step(+value)
    b.blur()
  })

  $('bPrev').addEventListener('click', (e) => { e.currentTarget.blur(); on.prev() })
  $('bNext').addEventListener('click', (e) => { e.currentTarget.blur(); on.next() })
  $('bSpec').addEventListener('click', (e) => { e.currentTarget.blur(); toggleSpec() })
  $('bNotes').addEventListener('click', (e) => { e.currentTarget.blur(); toggleNotes() })
  $('bFull').addEventListener('click', (e) => { e.currentTarget.blur(); on.fullscreen() })

  function fillNotes() {
    const who = SLIDES[slide].speaker
    notes.innerHTML = `<header><b>Лист ${slide + 1} · говорит ${names[who] === 'Имя Фамилия' ? `${who + 1}-й` : names[who]}</b><span>клавиша T — скрыть</span></header><p>${NOTES[slide]}</p>`
  }
  function toggleNotes(force) {
    notes.hidden = force ?? !notes.hidden
    if (!notes.hidden) fillNotes()
  }
  function toggleSpec(force) { spec.hidden = force ?? !spec.hidden }

  return {
    names: () => names.map((n, i) => (n === 'Имя Фамилия' ? `${i + 1}-й спикер` : n)),
    slide(i, seal) {
      slide = i
      root.dataset.slide = i + 1
      $('sheetNo').textContent = i + 1
      ;[...ticks.children].forEach((b, k) => b.classList.toggle('on', k === i))
      $('stamp').classList.toggle('compact', i > 0 && i < 8)
      $('stamp').classList.toggle('passed', !!seal)
      speaker()
      if (!notes.hidden) fillNotes()
    },
    panel(html, key) {
      if (!html) {
        panel.classList.remove('show')
        panel.innerHTML = ''
        panelKey = ''
        return
      }
      const fresh = key !== panelKey
      panelKey = key
      if (fresh) panel.classList.remove('show')
      panel.innerHTML = html
      panel.scrollTop = 0
      if (fresh) void panel.offsetWidth // перезапустить появление
      panel.classList.add('show')
    },
    card(key, mode, hasCut) {
      root.classList.toggle('inspect', !!key)
      if (!key) { card.hidden = true; return }
      const d = info(key)
      const modes = [['draw', 'Чертёж'], ['live', 'Вживую'], ...(hasCut ? [['cut', 'Разрез']] : [])]
      const pos = specOrder.indexOf(key === 'reactor2' ? 'reactor' : key)
      card.innerHTML = `
        <button class="x" data-card="close" aria-label="Закрыть">✕</button>
        <p class="kicker">${pos >= 0 ? `Позиция ${pos + 1}` : 'Деталь'}</p>
        <h3>${d.title}</h3>
        <div class="switch ${hasCut ? 'three' : ''}">${modes.map(([m, n]) => `<button data-card="mode:${m}" class="${m === mode ? 'on' : ''}">${n}</button>`).join('')}</div>
        <p class="text">${d.text}</p>
        <dl>${(d.facts ?? []).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
        ${d.link ? `<a href="${d.link[1]}" target="_blank" rel="noopener">${d.link[0]} ↗</a>` : ''}
        <nav><button data-card="step:-1" aria-label="Предыдущая деталь">‹</button><button data-card="close" class="back">К листу ${slide + 1}</button><button data-card="step:1" aria-label="Следующая деталь">›</button></nav>
        <p class="hint">${matchMedia('(pointer: coarse)').matches ? 'Тяните пальцем, чтобы повернуть.' : 'Тяните мышью — повернуть, колесо — приблизить.'}</p>`
      card.hidden = false
    },
    order: specOrder,
    toggleNotes,
    toggleSpec,
    closePopups() {
      const was = !spec.hidden || !notes.hidden
      spec.hidden = true
      notes.hidden = true
      return was
    },
    tip(title, x, y) {
      if (!title) { tip.hidden = true; return }
      if (tip.dataset.title !== title) { tip.dataset.title = title; tip.innerHTML = `<b>${title}</b><span>нажмите, чтобы рассмотреть</span>` }
      tip.hidden = false
      const w = tip.offsetWidth
      tip.style.left = `${Math.min(x + 18, innerWidth - w - 14)}px`
      tip.style.top = `${Math.max(14, y - 52)}px`
    },
    hint(text) { $('hint').textContent = text },
  }
}
