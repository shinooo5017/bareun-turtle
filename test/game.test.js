import test from 'node:test'
import assert from 'node:assert/strict'
import { clampAffinity, dayKey, GOAL, MAX_GAP, newRound, tick, tier, WARNING } from '../src/game.js'

function simulate(round, status, duration) {
  let last
  for (let remaining = duration; remaining > 0; remaining -= 100) {
    last = tick(round, status, Math.min(100, remaining))
  }
  return last
}

test('a clean ten-minute round earns one affinity point', () => {
  const round = newRound()
  tick(round, 'good', 0)
  const result = simulate(round, 'good', GOAL)
  assert.equal(result.goal, true)
  assert.equal(result.points, 1)
  assert.deepEqual(round, newRound())
})

test('a warning resets the goal; completing the correction round earns no affinity', () => {
  const round = newRound()
  tick(round, 'good', 0)
  simulate(round, 'good', 1000)
  tick(round, 'bad', 100)
  assert.equal(simulate(round, 'bad', WARNING).warning, true)
  assert.equal(round.good, 0)
  assert.equal(round.warnings, 1)
  assert.equal(tick(round, 'good', 100).recovered, true)
  const result = simulate(round, 'good', GOAL)
  assert.equal(result.goal, true)
  assert.equal(result.points, 0)
})

test('three warnings deduct one affinity point and start a fresh round', () => {
  const round = newRound()
  tick(round, 'bad', 0)
  simulate(round, 'bad', WARNING * 2)
  const result = simulate(round, 'bad', WARNING)
  assert.equal(result.warning, true)
  assert.equal(result.points, -1)
  assert.equal(round.warnings, 0)
})

test('missing frames and suspension gaps cannot earn credit or continue a warning', () => {
  const round = newRound()
  tick(round, 'bad', 0)
  simulate(round, 'bad', WARNING - 100)
  assert.equal(tick(round, 'missing', 100).credited, 0)
  assert.equal(round.bad, 0)
  assert.equal(tick(round, 'bad', 100).warning, false)
  assert.equal(tick(round, 'bad', MAX_GAP + 1).credited, 0)
  assert.equal(round.bad, 0)
})

test('affinity bounds, tier transitions, and Korean midnight', () => {
  const scores = [0, 29, 30, 39, 40, 45, 46, 59, 60, 79, 80, 99, 100]
  assert.deepEqual(scores.map(score => tier(score).index), [0,0,1,1,2,2,3,3,4,4,5,5,6])
  assert.equal(tier(50).next, 10)
  assert.equal(clampAffinity(-2), 0)
  assert.equal(clampAffinity(101), 100)
  assert.equal(dayKey(new Date('2026-12-08T14:59:59Z')), '2026-12-08')
  assert.equal(dayKey(new Date('2026-12-08T15:00:00Z')), '2026-12-09')
})
