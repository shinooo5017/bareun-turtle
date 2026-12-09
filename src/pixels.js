import { tier } from './game.js'

const urls = {
  sprites: './assets/turtle-expressions-v2.png',
  storm: './assets/turtle-weather-atlas.png',
  weather: './assets/turtle-weather-stages-v3.png',
  clear: './assets/turtle-weather-clear-v3.png',
}
const cache = new Map()
const SPRITE_COLUMNS = 7
const SPRITE_WIDTH = 237
// Each expression has four unevenly spaced poses. Crop to the painted bounds
// (top inclusive, bottom exclusive) so the previous pose's feet cannot leak in.
const SPRITE_ROWS = [
  [[50, 262], [281, 488], [515, 720], [738, 936]],
  [[50, 263], [281, 493], [515, 723], [739, 936]],
  [[58, 263], [289, 494], [520, 723], [741, 935]],
  [[50, 263], [283, 494], [517, 723], [739, 936]],
  [[49, 263], [282, 494], [518, 723], [741, 936]],
  [[47, 263], [276, 494], [509, 721], [735, 936]],
  [[30, 264], [264, 495], [496, 722], [722, 936]],
]

export function spriteRect(column, frame) {
  const [y, bottom] = SPRITE_ROWS[column][frame]
  return { x: column * SPRITE_WIDTH, y, width: SPRITE_WIDTH, height: bottom - y }
}

function load(name) {
  if (!cache.has(name)) {
    cache.set(name, new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('거북이 이미지를 읽을 수 없어요.'))
      image.src = urls[name]
    }))
  }
  return cache.get(name)
}

function drawSprite(canvas, sprites, column, frame, size) {
  const ctx = canvas.getContext('2d')
  if (sprites.width !== SPRITE_COLUMNS * SPRITE_WIDTH || sprites.height < 936) return
  const { x, y, width, height } = spriteRect(column, frame)
  const scale = size / width
  const baseline = canvas.height - Math.round(size * .04)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(sprites, x, y, width, height,
    (canvas.width - size) / 2, baseline - height * scale, size, height * scale)
}

function drawWeather(canvas, images, weather) {
  const ctx = canvas.getContext('2d')
  const tiles = {
    storm: ['storm', 0, 0, 2, 1],
    rain: ['weather', 0, 0, 2, 2],
    cloudy: ['weather', 1, 0, 2, 2],
    partlyCloudy: ['weather', 0, 1, 2, 2],
    mostlyClear: ['weather', 1, 1, 2, 2],
    sun: ['clear', 0, 0, 1, 1],
  }
  const [name, x, y, cols, rows] = tiles[weather]
  const image = images[name]
  const w = image.width / cols
  const h = image.height / rows
  const visibleHeight = Math.min(h, w * canvas.height / canvas.width)
  const visibleWidth = Math.min(w, h * canvas.width / canvas.height)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, x * w + (w - visibleWidth) / 2, y * h + (h - visibleHeight) / 2,
    visibleWidth, visibleHeight, 0, 0, canvas.width, canvas.height)
}

export function mountTurtle(scene) {
  let score = 50
  let state = ''
  let repaint = () => {}
  const bg = scene.querySelector('.habitat-weather')
  const turtle = scene.querySelector('.pixel-turtle')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  Promise.all(Object.keys(urls).map(async name => [name, await load(name)]))
    .then(entries => {
      const images = Object.fromEntries(entries)
      repaint = () => {
        const bond = tier(score)
        drawWeather(bg, images, bond.weather)
        drawSprite(turtle, images.sprites, state === 'angry' ? 1 : state === 'worried' ? 2 : bond.index, 0, 212)
      }
      repaint()
      const timer = setInterval(() => {
        if (!scene.isConnected) { clearInterval(timer); return }
        if (document.hidden || reducedMotion.matches) return
        const bond = tier(score)
        const frame = Math.floor(performance.now() / 340) % 4
        drawSprite(turtle, images.sprites, state === 'angry' ? 1 : state === 'worried' ? 2 : bond.index, frame, 212)
      }, 150)
    })
    .catch(() => {
      turtle.hidden = true
      scene.querySelector('.pixel-fallback').hidden = false
    })
  return (nextScore, nextState = '') => {
    const changed = score !== nextScore || state !== nextState
    score = nextScore
    state = nextState
    const bond = tier(score)
    scene.dataset.affinity = String(score)
    scene.dataset.emotion = state || bond.emotion
    scene.dataset.weather = bond.weather
    scene.querySelector('.weather-badge').textContent = bond.badge
    turtle.setAttribute('aria-label', bond.label)
    scene.querySelector('#friendship-tier').textContent = bond.name
    if (changed) repaint()
    return bond
  }
}

export async function drawMood(canvas, score) {
  try {
    const sprites = await load('sprites')
    if (canvas.isConnected) drawSprite(canvas, sprites, tier(score).index, 0, canvas.height)
  } catch {}
}
