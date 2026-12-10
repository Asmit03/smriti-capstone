// Identify the Object rules, with no React in it so they are easy to test (see logic.test.js).
// Each question shows one familiar picture and a few names to choose from.
import { PICTURES, shuffle } from '../pictureMatching/logic.js'

// More questions and more names to choose from means harder. Kept small on purpose.
export const LEVELS = {
  1: { questions: 3, options: 2, name: 'Easy', hint: '3 pictures, 2 names each' },
  2: { questions: 5, options: 3, name: 'Medium', hint: '5 pictures, 3 names each' },
  3: { questions: 6, options: 4, name: 'More pictures', hint: '6 pictures, 4 names each' },
}

// A question: the picture, and its right name hidden among other names, in random order.
export function makeQuestion(picture, optionCount, rng = Math.random) {
  const others = shuffle(PICTURES.filter((p) => p.key !== picture.key), rng).slice(0, optionCount - 1)
  return { picture, options: shuffle([picture, ...others], rng).map((p) => ({ key: p.key, label: p.label })) }
}

export function newGame(level, rng = Math.random) {
  const { questions, options } = LEVELS[level]
  const chosen = shuffle(PICTURES, rng).slice(0, questions)
  return {
    level,
    questions: chosen.map((p) => makeQuestion(p, options, rng)),
    index: 0, // the question being shown
    wrong: [], // names already tried on this question (they stay dimmed, nothing is lost)
    attempts: 0, // every tap
    correct: 0, // questions answered
    answeredRight: false, // the right name was just picked; waiting to move on
  }
}

export const current = (state) => state.questions[state.index]
export const totalQuestions = (state) => state.questions.length
export const isComplete = (state) => state.index >= state.questions.length

// Pick a name. A wrong pick is gently set aside and the person can simply try again.
export function choose(state, key) {
  if (isComplete(state) || state.answeredRight || state.wrong.includes(key)) return state
  const q = current(state)
  if (!q.options.some((o) => o.key === key)) return state
  const right = key === q.picture.key
  return {
    ...state,
    attempts: state.attempts + 1,
    wrong: right ? state.wrong : [...state.wrong, key],
    correct: state.correct + (right ? 1 : 0),
    answeredRight: right,
  }
}

// Move to the next picture after a right answer.
export const next = (state) => (state.answeredRight ? { ...state, index: state.index + 1, wrong: [], answeredRight: false } : state)

// Can a hint still help right now? Not once only one wrong name is left, or it would give the answer away.
export const canHint = (state) => {
  if (isComplete(state) || state.answeredRight) return false
  const q = current(state)
  return q.options.filter((o) => o.key !== q.picture.key && !state.wrong.includes(o.key)).length > 1
}

// A hint: set one wrong name aside. Never the right one, and never the last other name.
export function hint(state, rng = Math.random) {
  if (!canHint(state)) return state
  const q = current(state)
  const open = q.options.filter((o) => o.key !== q.picture.key && !state.wrong.includes(o.key))
  return { ...state, wrong: [...state.wrong, open[Math.floor(rng() * open.length)].key] }
}
