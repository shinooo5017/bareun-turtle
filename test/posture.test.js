import test from 'node:test'
import assert from 'node:assert/strict'
import { samplePose, compare, fitBaseline } from '../src/posture.js'

test('baseline requires enough consistent samples from the same side', () => {
  const pose = { side: 'left', head: .1, torso: 2 }
  const samples = Array(21).fill(pose)
  assert.equal(fitBaseline(samples.slice(0, 3)), null)
  assert.equal(fitBaseline([...samples, { ...pose, side: 'right' }]), null)
  assert.deepEqual(fitBaseline(samples), pose)
  assert.equal(compare(pose, pose).status, 'good')
  assert.equal(compare({ ...pose, head: .27 }, pose).status, 'bad')
  assert.equal(compare({ ...pose, torso: 18 }, pose).status, 'bad')
  assert.equal(compare(null, pose), null)
})

test('low confidence, missing and out-of-frame hip landmarks are rejected', () => {
  const points = []
  points[7] = { x: .54, y: .2, visibility: .94 }
  points[11] = { x: .48, y: .42, visibility: .96 }
  points[23] = { x: .47, y: .72, visibility: .87 }
  assert.equal(samplePose(points, 16 / 9).side, 'left')
  assert.equal(samplePose(points, 16 / 9, 'right'), null)
  for (const patch of [{ y: 1.2 }, { visibility: .1 }, { presence: NaN }]) {
    const invalid = [...points]
    invalid[23] = { ...points[23], ...patch }
    assert.equal(samplePose(invalid, 16 / 9), null)
  }
})
