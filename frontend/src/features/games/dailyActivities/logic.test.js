import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, ROUTINES, newGame, current, choose, next, hint, canHint, isComplete, totalQuestions } from './logic.js'

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647)

test('each level asks for every step of its routines, in the right order', () => {
  for (const [level, cfg] of Object.entries(LEVELS)) {
    for (let seed = 1; seed <= 50; seed++) {
      const g = newGame(Number(level), seeded(seed))
      assert.equal(totalQuestions(g), cfg.routines * cfg.steps)
      const names = [...new Set(g.questions.map((q) => q.routine))]
      assert.equal(names.length, cfg.routines)
      for (const name of names) {
        const asked = g.questions.filter((q) => q.routine === name)
        assert.deepEqual(asked.map((q) => q.picture.label), ROUTINES.find((r) => r.name === name).steps.slice(0, cfg.steps).map(([label]) => label))
        asked.forEach((q, i) => {
          assert.equal(q.done.length, i)
          assert.equal(q.options.length, cfg.steps - i, 'steps already in place are not offered again')
          assert.ok(q.options.includes(q.picture))
        })
      }
    }
  }
})

test('a wrong step can be tried again, hints never remove the right step, and the last step finishes the game', () => {
  let g = newGame(3, seeded(11))
  g = choose(g, current(g).options.find((o) => o.key !== current(g).picture.key).key)
  while (canHint(g)) g = hint(g, seeded(3))
  assert.equal(g.wrong.length, 2)
  assert.ok(!g.wrong.includes(current(g).picture.key))
  while (!isComplete(g)) g = next(choose(g, current(g).picture.key))
  assert.equal(g.correct, 8)
  assert.equal(g.attempts, 9)
})
