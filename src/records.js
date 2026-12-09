import { blankDay, dayKey, loadSave, tier } from './game.js'
import { drawMood } from './pixels.js'

const $ = id => document.getElementById(id)
const today = dayKey()
const [year, month, date] = today.split('-').map(Number)
let selected = today
let view = new Date(year, month - 1, 1)
const isDemo = new URLSearchParams(location.search).get('demo') === '1'
const data = isDemo ? makeDemo() : loadSave()
$('record-affinity').textContent = data.affinity
$('demo-records-link').hidden = isDemo
$('demo-records-banner').hidden = !isDemo

function makeDemo() {
  const days = {}
  for (let offset = 29; offset >= 0; offset--) {
    const day = new Date(Date.UTC(year, month - 1, date - offset, 3))
    if (offset % 7 === 0) continue
    const total = (10 + offset * 11 % 47) * 60_000
    const warnings = offset % 4
    const goals = offset % 3
    days[dayKey(day)] = {
      ...blankDay(), total, bad: total * ((offset * 13 % 19) / 100),
      warnings, goals, plus: goals, minus: warnings === 3 ? 1 : 0,
      sessions: 1 + offset % 3, recoveries: warnings, affinity: 81 - offset,
    }
  }
  return { affinity: 81, days }
}

const pad = n => String(n).padStart(2, '0')
const localKey = (y, m, d) => [y, pad(m + 1), pad(d)].join('-')
const displayDate = key => {
  const [y, m, d] = key.split('-').map(Number)
  return y + '년 ' + m + '월 ' + d + '일'
}
const count = n => n + '회'
const minutes = ms => Math.floor(ms / 60_000)

function detail() {
  const row = data.days[selected]
  $('selected-date').textContent = displayDate(selected)
  $('day-status').textContent = row ? '이날 기록한 자세 측정 결과예요.' : '이날은 아직 측정 기록이 없어요.'
  $('day-turtle-mood').textContent = row ? tier(row.affinity).label : '이날의 거북이 표정 기록이 없어요.'
  $('day-turtle-face').hidden = !row
  if (row) drawMood($('day-turtle-face'), row.affinity)
  const values = {
    time: row ? minutes(row.total) + '분 ' + Math.floor(row.total / 1000 % 60) + '초' : '—',
    ratio: row?.total ? Math.round(row.bad / row.total * 100) + '%' : '—',
    alerts: count(row?.warnings ?? 0),
    recoveries: row ? count(row.recoveries) : '—',
    sessions: row ? count(row.sessions) : '—',
    'turtle-goals': count(row?.goals ?? 0),
    'turtle-affinity': '+' + (row?.plus ?? 0) + ' / −' + (row?.minus ?? 0),
  }
  for (const [key, value] of Object.entries(values)) $('day-' + key).textContent = value
}

function render() {
  const y = view.getFullYear()
  const m = view.getMonth()
  const monthKey = localKey(y, m, 1).slice(0, 7)
  const grid = $('calendar-grid')
  const rows = Object.entries(data.days).filter(([key]) => key.startsWith(monthKey)).map(([, row]) => row)
  $('month-title').textContent = y + '년 ' + (m + 1) + '월'
  $('month-summary').textContent = '기록한 날 ' + rows.length + '일 · 총 측정 ' +
    minutes(rows.reduce((sum, row) => sum + row.total, 0)) + '분 · 거북이 목표 성공 ' +
    rows.reduce((sum, row) => sum + row.goals, 0) + '회'
  grid.replaceChildren()
  for (let index = 0; index < view.getDay(); index++) grid.append(document.createElement('span'))
  for (let number = 1; number <= new Date(y, m + 1, 0).getDate(); number++) {
    const key = localKey(y, m, number)
    const row = data.days[key]
    const button = document.createElement('button')
    button.className = ['calendar-day', key === today && 'is-today', key === selected && 'selected', row && 'has-record'].filter(Boolean).join(' ')
    button.textContent = number
    button.setAttribute('aria-pressed', String(key === selected))
    button.setAttribute('aria-label', [displayDate(key), key === today ? '오늘' : '', '측정 ' +
      minutes(row?.total ?? 0) + '분', '거북이 목표 ' + count(row?.goals ?? 0),
      '경고 ' + count(row?.warnings ?? 0)].filter(Boolean).join(', '))
    if (key === today) {
      const label = document.createElement('small')
      label.textContent = '오늘'
      button.append(label)
    }
    if (row) {
      const mood = document.createElement('canvas')
      mood.className = 'calendar-turtle'
      mood.width = mood.height = 56
      mood.setAttribute('aria-hidden', 'true')
      button.append(mood)
      drawMood(mood, row.affinity)
    }
    button.addEventListener('click', () => {
      selected = key
      render()
      grid.querySelector('[aria-pressed=true]')?.focus()
    })
    grid.append(button)
  }
  detail()
}

for (const [id, delta] of [['prev-month', -1], ['next-month', 1]]) {
  $(id).addEventListener('click', () => {
    view = new Date(view.getFullYear(), view.getMonth() + delta, 1)
    selected = localKey(view.getFullYear(), view.getMonth(), 1)
    render()
  })
}
$('go-today').addEventListener('click', () => {
  view = new Date(year, month - 1, 1)
  selected = today
  render()
})
render()
