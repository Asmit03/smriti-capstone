import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GROUPS, LEVELS, newGame, current, choose, next, hint, canHint, isComplete, totalQuestions } from './logic.js'

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647)

test('no object is in two groups', () => {
  const all = GROUPS.flatMap((g) => g.items)
  assert.equal(new Set(all.map(([label]) => label)).size, all.length)
  assert.equal(new Set(all.map(([, emoji]) => emoji)).size, all.length)
})

test('each level has the right number of objects and groups, and every answer is the group of its object', () => {
  for (const [level, cfg] of Object.entries(LEVELS)) {
    for (let seed = 1; seed <= 50; seed++) {
      const g = newGame(Number(level), seeded(seed))
      assert.equal(totalQuestions(g), cfg.groups * cfg.each)
      assert.equal(new Set(g.questions.map((q) => q.item.label)).size, cfg.groups * cfg.each, 'no object repeats')
      for (const q of g.questions) {
        assert.equal(q.options.length, cfg.groups)
        assert.ok(q.options.includes(q.picture))
        assert.ok(GROUPS.find((x) => x.key === q.picture.key).items.some(([label]) => label === q.item.label))
      }
    }
  }
})

test('a wrong group can be tried again, hints leave two groups, and right answers finish the game', () => {
  let g = newGame(3, seeded(11))
  g = choose(g, current(g).options.find((o) => o.key !== current(g).picture.key).key)
  while (canHint(g)) g = hint(g, seeded(3))
  assert.equal(g.wrong.length, 2)
  assert.ok(!g.wrong.includes(current(g).picture.key))
  while (!isComplete(g)) g = next(choose(g, current(g).picture.key))
  assert.equal(g.correct, 8)
  assert.equal(g.attempts, 9)
})
