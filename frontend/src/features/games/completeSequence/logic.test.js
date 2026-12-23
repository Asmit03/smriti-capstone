import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PICTURES } from '../pictures.js'
import { LEVELS, makeQuestion, newGame, current, choose, next, hint, canHint, isComplete, totalQuestions } from './logic.js'

const seeded = () => {
  let s = 11
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}
// Rewrites a row of pictures as letters in order of appearance: tea, cow, tea -> ABA
const asPattern = (row) => {
  const seen = [...new Set(row.map((p) => p.key))]
  return row.map((p) => 'ABC'[seen.indexOf(p.key)]).join('')
}

test('every row follows its pattern once the answer is filled in', () => {
  for (const pattern of ['ABABAB', 'ABCABC', 'AABAAB', 'ABBABB']) {
    const q = makeQuestion(PICTURES[0], pattern, 4, seeded())
    assert.equal(q.shown.length, 5)
    assert.equal(asPattern([...q.shown, q.picture]), pattern)
  }
})

test('each level has the right number of rows and choices, with the row pictures among the choices', () => {
  for (const [level, cfg] of Object.entries(LEVELS)) {
    const g = newGame(Number(level), seeded())
    assert.equal(totalQuestions(g), cfg.questions)
    assert.equal(new Set(g.questions.map((q) => q.picture.key)).size, cfg.questions, 'no answer repeats')
    g.questions.forEach((q, i) => {
      const keys = q.options.map((o) => o.key)
      assert.equal(new Set(keys).size, cfg.options, 'choices are different')
      assert.ok([...q.shown, q.picture].every((p) => keys.includes(p.key)))
      assert.equal(asPattern([...q.shown, q.picture]), cfg.patterns[i % cfg.patterns.length])
    })
  }
})

test('a wrong pick can be tried again, and right answers finish the game', () => {
  let g = newGame(2, seeded())
  g = choose(g, current(g).options.find((o) => o.key !== current(g).picture.key).key)
  assert.equal(g.correct, 0)
  while (!isComplete(g)) g = next(choose(g, current(g).picture.key))
  assert.equal(g.correct, 4)
  assert.equal(g.attempts, 5)
})

test('hints never remove the right picture and always leave two choices', () => {
  let g = newGame(3, seeded())
  while (canHint(g)) g = hint(g, seeded())
  assert.equal(g.wrong.length, LEVELS[3].options - 2)
  assert.ok(!g.wrong.includes(current(g).picture.key))
})
