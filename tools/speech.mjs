// Шпаргалка выступающим: слова по листам и что нажимать. Собирает ../Текст выступления.md и .pdf
// Запуск из папки проекта:  node tools/speech.mjs        (оба файла)
//                            node tools/speech.mjs --md   (только markdown)
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { NOTES, SPEAKERS } from '../site/src/content.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SLIDES = [
  ['Обложка', 0, 'Лист сам вычерчивается. Можно потянуть луч мышью. → следующий лист.'],
  ['Проблема', 0, '→ три раза: пройдёт 5, 100 и 500 лет (или тяните ползунок).'],
  ['Принципы', 0, '→ три раза: поднимаются колонны трёх принципов.'],
  ['Наш проект', 1, '→ приёмный цех, → реакторы, → разрез реактора, → калькулятор (ползунок тонн).'],
  ['Замкнутый круг', 1, '→ шесть раз (или «Соединить»): круг замыкается и всё оживает.'],
  ['Контроль и опыт', 1, '→ «Было», → «Стало», → примеры: Шымкент, Швеция, Adidas.'],
  ['Законы РК', 2, '→ четыре раза: каждый раз бьёт печать. Клик по пункту открывает статью.'],
  ['Примеры', 2, 'Сначала NCOC, → мусор, → ворота полигона, → летит пластик, → пищевые отходы. Спросите класс и нажмите другие предметы.'],
  ['Вывод', 2, '→ чертёж становится настоящим, → вопрос классу.'],
]

const who = (i) => SPEAKERS[i]
const SITE = 'https://emil2ka.github.io/chistoe-proizvodstvo/'
const md = [
  '# Проектирование экологически чистых производств',
  '',
  '§ 15–16 · география, 10 класс · текст выступления на троих, примерно 6–7 минут.',
  '',
  `Презентация: ${SITE} (без интернета — файл «Чистое производство.html»).`,
  '',
  '**Управление:** `→` или кликер — следующий шаг, `←` — назад · клик по детали — рассмотреть её, «Разрез» разбирает · `Esc` — назад к листу · `S` — спецификация · `T` — текст на экране · `F` — на весь экран · `1`–`9` — сразу на нужный лист.',
  '',
  ...[0, 1, 2].flatMap((sp) => [
    '---',
    '',
    `## ${sp + 1}. ${who(sp)} — листы ${sp * 3 + 1}–${sp * 3 + 3}`,
    '',
    `Открыть свою часть сразу: ${SITE}?s=${sp * 3 + 1}`,
    '',
    ...SLIDES.flatMap(([name, who_, cue], i) => (who_ === sp ? [`### Лист ${i + 1}. ${name}`, '', `> ${cue}`, '', NOTES[i], ''] : [])),
  ]),
].join('\n')
writeFileSync(join(root, 'Текст выступления.md'), md)
console.log(`готово: ${join(root, 'Текст выступления.md')}`)
if (process.argv.includes('--md')) process.exit(0)

const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><style>
  @page { size: A4; margin: 15mm 16mm; }
  body { font: 12.4pt/1.5 'PT Serif', Georgia, serif; color: #14181d; margin: 0; }
  h1 { font-size: 17pt; margin: 0 0 3pt; } .sub { color: #555; margin: 0 0 12pt; font-size: 10.5pt; }
  .keys { border: 1px solid #222; padding: 7pt 10pt; font: 10pt/1.55 'PT Sans', Arial, sans-serif; margin-bottom: 4pt; }
  section { break-before: page; } section:first-of-type { break-before: auto; margin-top: 12pt; }
  h2 { font-size: 14.5pt; margin: 0 0 8pt; padding-bottom: 4pt; border-bottom: 1.5px solid #14181d; }
  article { break-inside: avoid; margin-bottom: 14pt; }
  h3 { font: bold 11.5pt 'PT Sans', Arial, sans-serif; margin: 0 0 3pt; }
  .do { font: 9.8pt/1.45 'PT Sans', Arial, sans-serif; color: #0d6b41; margin: 0 0 4pt; }
  p { margin: 0; }
</style><body>
<h1>Проектирование экологически чистых производств</h1>
<p class="sub">§ 15–16 · география, 10 класс · текст выступления на троих, примерно 6–7 минут</p>
<div class="keys"><b>Управление.</b> → (или кликер, PageDown) — следующий шаг · ← — назад · клик по любой детали — рассмотреть её, «Разрез» разбирает · Esc или → — вернуться к листу · S — спецификация · T — этот текст на экране · F — на весь экран · R — начать лист заново.</div>
${[0, 1, 2].map((s) => `<section><h2>${who(s)} — листы ${s * 3 + 1}–${s * 3 + 3}</h2>${SLIDES.map(([name, sp, cue], i) => (sp === s ? `<article><h3>Лист ${i + 1}. ${name}</h3><p class="do">${cue}</p><p>${NOTES[i]}</p></article>` : '')).join('')}</section>`).join('')}
</body></html>`

const work = mkdtempSync(join(tmpdir(), 'speech-'))
const page = join(work, 'speech.html')
writeFileSync(page, html)
const pdf = join(root, 'Текст выступления.pdf')
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--user-data-dir=${join(work, 'profile')}`, '--no-first-run', '--no-pdf-header-footer',
  `--print-to-pdf=${pdf}`, pathToFileURL(page).href,
], { stdio: 'ignore' })
chrome.on('exit', (code) => {
  rmSync(work, { recursive: true, force: true })
  console.log(code === 0 ? `готово: ${pdf}` : `Chrome завершился с кодом ${code}`)
})
