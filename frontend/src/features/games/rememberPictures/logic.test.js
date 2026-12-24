import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, newGame, current, choose, next, isComplete, totalQuestions } from './logic.js'

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647)

test('each level has the right number of rounds, pictures and choices, and only one choice was shown', () => {
  for (const [level, cfg] of Object.entries(LEVELS)) {
    for (let seed = 1; seed <= 50; seed++) {
      const g = newGame(Number(level), seeded(seed))
      assert.equal(totalQuestions(g), cfg.questions)
      assert.equal(new Set(g.questions.map((q) => q.picture.key)).size, cfg.questions, 'no answer repeats')
      for (const q of g.questions) {
        const shown = q.shown.map((p) => p.key)
        const options = q.options.map((p) => p.key)
        assert.equal(new Set(shown).size, cfg.shown)
        assert.equal(new Set(options).size, cfg.options)
        assert.deepEqual(options.filter((k) => shown.includes(k)), [q.picture.key])
      }
    }
  }
})

test('a wrong pick can be tried again, and right answers finish the game', () => {
  let g = newGame(2, seeded(11))
  g = choose(g, current(g).options.find((o) => o.key !== current(g).picture.key).key)
  assert.equal(g.correct, 0)
  while (!isComplete(g)) g = next(choose(g, current(g).picture.key))
  assert.equal(g.correct, 4)
  assert.equal(g.attempts, 5)
})
