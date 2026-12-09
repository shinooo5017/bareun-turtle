import { mountTurtle } from './pixels.js'

const updateTurtle = mountTurtle(document.querySelector('#turtle-scene'))
const buttons = [...document.querySelectorAll('[data-score]')]

function select(score) {
  const bond = updateTurtle(score)
  document.querySelector('#preview-score').textContent = score
  document.querySelector('#preview-heading').textContent = bond.label
  document.querySelector('#preview-description').textContent = bond.description
  for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.dataset.score) === score))
}

for (const button of buttons) button.addEventListener('click', () => select(Number(button.dataset.score)))
select(50)
