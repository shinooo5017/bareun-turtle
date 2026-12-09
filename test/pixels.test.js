import test from 'node:test'
import assert from 'node:assert/strict'
import { spriteRect } from '../src/pixels.js'

test('every turtle expression uses measured sprite boundaries without the previous row', () => {
  assert.deepEqual(spriteRect(3, 1), { x: 711, y: 283, width: 237, height: 211 })
  for (let column = 0; column < 7; column++) {
    let previousBottom = 0
    for (let frame = 0; frame < 4; frame++) {
      const rect = spriteRect(column, frame)
      assert.ok(rect.y >= previousBottom)
      assert.ok(rect.height > 190)
      assert.equal(rect.x, 237 * column)
      assert.equal(rect.width, 237)
      previousBottom = rect.y + rect.height
    }
    assert.ok(previousBottom <= 948)
  }
})
