import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, newGame, current, choose, next, hint, canHint, isComplete, totalQuestions } from './logic.js'

const seeded = () => {
  let s = 11
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}
const wrongKey = (g) => current(g).options.find((o) => o.key !== current(g).picture.key).key

test('each level asks the right number of questions with the right number of names', () => {
  for (const [level, cfg] of Object.entries(LEVELS)) {
    const g = newGame(Number(level), seeded())
    assert.equal(totalQuestions(g), cfg.questions)
    for (const q of g.questions) {
      assert.equal(q.options.length, cfg.options)
      assert.equal(new Set(q.options.map((o) => o.key)).size, cfg.options, 'names are different')
      assert.ok(q.options.some((o) => o.key === q.picture.key), 'the right name is always there')
    }
    assert.equal(new Set(g.questions.map((q) => q.picture.key)).size, cfg.questions, 'no picture repeats')
  }
})

test('a wrong pick is set aside, counts one try, and the person can try again', () => {
  let g = newGame(2, seeded())
  const w = wrongKey(g)
  g = choose(g, w)
  assert.deepEqual(g.wrong, [w])
  assert.equal(g.attempts, 1)
  assert.equal(g.correct, 0)
  assert.equal(choose(g, w), g, 'the same wrong name is ignored')
  g = choose(g, current(g).picture.key)
  assert.equal(g.correct, 1)
  assert.equal(g.attempts, 2)
  assert.equal(g.answeredRight, true)
})

test('after a right answer taps are ignored until the next picture', () => {
  let g = newGame(1, seeded())
  g = choose(g, current(g).picture.key)
  assert.equal(choose(g, wrongKey(g)), g)
  g = next(g)
  assert.equal(g.index, 1)
  assert.deepEqual(g.wrong, [])
  assert.equal(g.answeredRight, false)
  assert.equal(next(g), g, 'next does nothing before an answer')
})

test('answering every question finishes the game', () => {
  let g = newGame(1, seeded())
  while (!isComplete(g)) g = next(choose(g, current(g).picture.key))
  assert.equal(g.correct, totalQuestions(g))
  assert.equal(g.attempts, totalQuestions(g))
  assert.equal(choose(g, 'tea'), g)
})

test('a hint sets one wrong name aside and never the right one or the last other name', () => {
  let g = newGame(3, seeded())
  const right = current(g).picture.key
  while (canHint(g)) g = hint(g, seeded())
  assert.ok(!g.wrong.includes(right))
  assert.equal(g.wrong.length, LEVELS[3].options - 2, 'two names are left to choose from')
  assert.equal(hint(g), g)
  const easy = newGame(1, seeded())
  assert.equal(canHint(easy), false, 'with only two names a hint would give the answer away')
})
