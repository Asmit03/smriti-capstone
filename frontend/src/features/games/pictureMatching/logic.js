// Picture Matching rules, with no React in it so they are easy to test (see logic.test.js).
// Familiar everyday pictures, including a few from the North East.
export const PICTURES = [
  { key: 'tea', emoji: '🍵', label: 'Tea' },
  { key: 'elephant', emoji: '🐘', label: 'Elephant' },
  { key: 'flower', emoji: '🌸', label: 'Flower' },
  { key: 'mango', emoji: '🥭', label: 'Mango' },
  { key: 'rice', emoji: '🍚', label: 'Rice' },
  { key: 'tree', emoji: '🌳', label: 'Tree' },
  { key: 'house', emoji: '🏠', label: 'House' },
  { key: 'cow', emoji: '🐄', label: 'Cow' },
  { key: 'banana', emoji: '🍌', label: 'Banana' },
  { key: 'sun', emoji: '🌞', label: 'Sun' },
]

// More pairs means a harder game. Kept small on purpose.
export const LEVELS = {
  1: { pairs: 3, name: 'Easy', columns: 3 },
  2: { pairs: 4, name: 'Medium', columns: 4 },
  3: { pairs: 6, name: 'More pairs', columns: 4 },
}

export function shuffle(items, rng = Math.random) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Two cards for each of `pairs` randomly chosen pictures, shuffled.
export function createCards(level, rng = Math.random) {
  const { pairs } = LEVELS[level]
  const chosen = shuffle(PICTURES, rng).slice(0, pairs)
  const cards = chosen.flatMap((p) => [
    { id: `${p.key}-a`, ...p },
    { id: `${p.key}-b`, ...p },
  ])
  return shuffle(cards, rng)
}

export const newGame = (level, rng) => ({ level, cards: createCards(level, rng), flipped: [], matched: [], attempts: 0, correct: 0 })

// Turn a card over. Ignored if it is already face up, already matched, or two are already up.
export function flip(state, cardId) {
  if (state.flipped.length >= 2 || state.flipped.includes(cardId) || state.matched.includes(cardId)) return state
  if (!state.cards.some((c) => c.id === cardId)) return state
  return { ...state, flipped: [...state.flipped, cardId] }
}

export const needsResolve = (state) => state.flipped.length === 2

// Check the two face-up cards: keep them if they match, otherwise turn them back. Always counts one try.
export function resolve(state) {
  if (state.flipped.length !== 2) return state
  const [a, b] = state.flipped.map((id) => state.cards.find((c) => c.id === id))
  const match = a.key === b.key
  return {
    ...state,
    flipped: [],
    matched: match ? [...state.matched, a.id, b.id] : state.matched,
    attempts: state.attempts + 1,
    correct: state.correct + (match ? 1 : 0),
  }
}

export const isMatch = (state) => {
  if (state.flipped.length !== 2) return false
  const [a, b] = state.flipped.map((id) => state.cards.find((c) => c.id === id))
  return a.key === b.key
}

export const totalPairs = (state) => state.cards.length / 2
export const isComplete = (state) => state.matched.length === state.cards.length

// A hint: one still-hidden pair to point at. Never reveals anything if the game is over.
export function hintPair(state, rng = Math.random) {
  const open = state.cards.filter((c) => !state.matched.includes(c.id))
  const keys = [...new Set(open.map((c) => c.key))]
  if (!keys.length) return null
  const key = keys[Math.floor(rng() * keys.length)]
  return open.filter((c) => c.key === key).map((c) => c.id)
}
