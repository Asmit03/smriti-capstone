import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, createCards, newGame, flip, resolve, needsResolve, isMatch, isComplete, hintPair, totalPairs } from './logic.js'

// A fixed "random" source so tests don't depend on luck.
const seeded = () => {
  let s = 7
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

test('each level deals the right number of cards, in pairs', () => {
  for (const [level, cfg] of Object.entries(LEVELS)) {
    const cards = createCards(Number(level), seeded())
    assert.equal(cards.length, cfg.pairs * 2)
    const counts = {}
    for (const c of cards) counts[c.key] = (counts[c.key] || 0) + 1
    assert.ok(Object.values(counts).every((n) => n === 2), 'every picture appears exactly twice')
    assert.equal(new Set(cards.map((c) => c.id)).size, cards.length, 'ids are unique')
  }
})

test('flipping: at most two cards, no double-flip, no flipping matched cards', () => {
  let g = newGame(1, seeded())
  const [a, b, c] = g.cards
  g = flip(g, a.id)
  assert.deepEqual(g.flipped, [a.id])
  assert.equal(flip(g, a.id), g) // same card again is ignored
  g = flip(g, b.id)
  assert.equal(flip(g, c.id), g) // a third card is ignored while two are up
  assert.equal(flip(g, 'nope'), g)
})

test('a matching pair stays up and counts; a mismatch turns back and still counts a try', () => {
  let g = newGame(1, seeded())
  const first = g.cards[0]
  const partner = g.cards.find((c) => c.key === first.key && c.id !== first.id)
  const other = g.cards.find((c) => c.key !== first.key)

  g = flip(flip(g, first.id), other.id)
  assert.equal(needsResolve(g), true)
  assert.equal(isMatch(g), false)
  g = resolve(g)
  assert.deepEqual([g.flipped.length, g.matched.length, g.attempts, g.correct], [0, 0, 1, 0])

  g = flip(flip(g, first.id), partner.id)
  assert.equal(isMatch(g), true)
  g = resolve(g)
  assert.deepEqual([g.matched.length, g.attempts, g.correct], [2, 2, 1])
  assert.equal(flip(g, first.id), g) // matched cards can't be flipped again
})

test('resolve does nothing unless exactly two cards are up', () => {
  const g = newGame(1, seeded())
  assert.equal(resolve(g), g) // none up
  const one = flip(g, g.cards[0].id)
  assert.equal(resolve(one), one) // only one up: nothing counted
  assert.equal(one.attempts, 0)
})

test('playing every pair finishes the game', () => {
  let g = newGame(2, seeded())
  assert.equal(isComplete(g), false)
  for (const key of [...new Set(g.cards.map((c) => c.key))]) {
    const [x, y] = g.cards.filter((c) => c.key === key)
    g = resolve(flip(flip(g, x.id), y.id))
  }
  assert.equal(isComplete(g), true)
  assert.equal(g.correct, totalPairs(g))
  assert.equal(g.attempts, totalPairs(g)) // perfect play: one try per pair
  assert.equal(hintPair(g), null)
})

test('a hint points at two cards that really are a pair and are still hidden', () => {
  let g = newGame(1, seeded())
  const [x, y] = g.cards.filter((c) => c.key === g.cards[0].key)
  g = resolve(flip(flip(g, x.id), y.id)) // match one pair first
  const hint = hintPair(g, seeded())
  assert.equal(hint.length, 2)
  const cards = hint.map((id) => g.cards.find((c) => c.id === id))
  assert.equal(cards[0].key, cards[1].key)
  assert.ok(hint.every((id) => !g.matched.includes(id)))
})
