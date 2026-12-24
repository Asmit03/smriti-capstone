// Daily Activities rules, with no React in it so they are easy to test (see logic.test.js).
// The steps of a familiar routine are mixed up and the person taps them in order. Every step is one question
// ("which comes next?"), so picking, hints and moving on are the shared rules of Identify the Object.
import { shuffle } from '../pictureMatching/logic.js'

export { current, totalQuestions, isComplete, choose, next, canHint, hint } from '../identifyObject/logic.js'

// Only routines whose order is never in doubt, also when just the first three steps are used.
export const ROUTINES = [
  { name: 'Making tea', steps: [['Boil the water', '🔥'], ['Make the tea', '🫖'], ['Drink the tea', '🍵'], ['Wash the cup', '🧽']] },
  { name: 'A day at home', steps: [['Wake up', '🌅'], ['Eat breakfast', '🥣'], ['Eat lunch', '🍛'], ['Go to sleep', '😴']] },
  { name: 'Going to the market', steps: [['Put on shoes', '👞'], ['Walk to the market', '🚶'], ['Buy vegetables', '🥕'], ['Cook them at home', '🍲']] },
  { name: 'Growing a flower', steps: [['Plant the seed', '🌱'], ['Water it each day', '💧'], ['See it bloom', '🌷'], ['Put it in a vase', '🏺']] },
  { name: 'Sending a letter', steps: [['Write the letter', '✍️'], ['Put it in an envelope', '✉️'], ['Post it', '📮'], ['Get an answer', '📬']] },
]

export const LEVELS = {
  1: { routines: 1, steps: 3, name: 'Easy', hint: '1 routine, 3 steps' },
  2: { routines: 2, steps: 3, name: 'Medium', hint: '2 routines, 3 steps each' },
  3: { routines: 2, steps: 4, name: 'More steps', hint: '2 routines, 4 steps each' },
}

export function newGame(level, rng = Math.random) {
  const { routines, steps: count } = LEVELS[level]
  const questions = shuffle(ROUTINES, rng).slice(0, routines).flatMap(({ name, steps }) => {
    const ordered = steps.slice(0, count).map(([label, emoji]) => ({ key: label, label, emoji }))
    const mixed = shuffle(ordered, rng)
    // `picture` is the answer (the name the shared rules expect); the steps left keep their places.
    return ordered.map((picture, i) => ({ routine: name, picture, done: ordered.slice(0, i), options: mixed.filter((s) => ordered.indexOf(s) >= i) }))
  })
  return { level, questions, index: 0, wrong: [], attempts: 0, correct: 0, answeredRight: false }
}
