// Complete the Sequence rules, with no React in it so they are easy to test (see logic.test.js).
// A row of pictures follows a repeating pattern and the last place is empty. Picking, hints and moving on
// work exactly like Identify the Object, so those rules are shared; only the questions are different.
import { PICTURES, shuffle } from '../pictureMatching/logic.js'

export { current, totalQuestions, isComplete, choose, next, canHint, hint } from '../identifyObject/logic.js'

// Each letter stands for one picture; the last letter is the one to find.
// Every pattern repeats fully, so there is only one sensible answer.
export const LEVELS = {
  1: { questions: 3, options: 2, patterns: ['ABABAB'], name: 'Easy', hint: '3 rows, 2 choices each' },
  2: { questions: 4, options: 3, patterns: ['ABABAB', 'ABCABC'], name: 'Medium', hint: '4 rows, 3 choices each' },
  3: { questions: 6, options: 4, patterns: ['ABCABC', 'AABAAB', 'ABBABB'], name: 'More patterns', hint: '6 rows, 4 choices each' },
}

// `picture` is the answer (the name the shared rules expect), `shown` is the row before the empty place.
export function makeQuestion(picture, pattern, optionCount, rng = Math.random) {
  const others = shuffle(PICTURES.filter((p) => p.key !== picture.key), rng)
  const letters = [...pattern]
  const answer = letters.at(-1)
  const rest = [...new Set(letters)].filter((l) => l !== answer)
  const row = letters.map((l) => (l === answer ? picture : others[rest.indexOf(l)]))
  // The row uses the first of `others`, so the choices always include the pictures already on screen.
  return { picture, shown: row.slice(0, -1), options: shuffle([picture, ...others.slice(0, optionCount - 1)], rng) }
}

export function newGame(level, rng = Math.random) {
  const { questions, options, patterns } = LEVELS[level]
  const answers = shuffle(PICTURES, rng).slice(0, questions)
  return {
    level,
    questions: answers.map((p, i) => makeQuestion(p, patterns[i % patterns.length], options, rng)),
    index: 0,
    wrong: [],
    attempts: 0,
    correct: 0,
    answeredRight: false,
  }
}
