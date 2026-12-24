// Remember the Pictures rules, with no React in it so they are easy to test (see logic.test.js).
// Each round shows a few pictures; then they are put away and the person picks the one that was there.
// Picking and moving on work exactly like Identify the Object, so those rules are shared.
import { PICTURES, shuffle } from '../pictureMatching/logic.js'

export { current, totalQuestions, isComplete, choose, next } from '../identifyObject/logic.js'

// `shown` pictures to look at, then `options` to pick from.
export const LEVELS = {
  1: { questions: 3, shown: 2, options: 2, name: 'Easy', hint: '3 rounds, 2 pictures each' },
  2: { questions: 4, shown: 3, options: 3, name: 'Medium', hint: '4 rounds, 3 pictures each' },
  3: { questions: 5, shown: 4, options: 4, name: 'More pictures', hint: '5 rounds, 4 pictures each' },
}

// Only the answer (`picture`, the name the shared rules expect) was shown; the other choices were not.
export function makeQuestion(picture, shownCount, optionCount, rng = Math.random) {
  const others = shuffle(PICTURES.filter((p) => p.key !== picture.key), rng)
  return {
    picture,
    shown: shuffle([picture, ...others.slice(0, shownCount - 1)], rng),
    options: shuffle([picture, ...others.slice(shownCount - 1, shownCount + optionCount - 2)], rng),
  }
}

export function newGame(level, rng = Math.random) {
  const { questions, shown, options } = LEVELS[level]
  const answers = shuffle(PICTURES, rng).slice(0, questions)
  return {
    level,
    questions: answers.map((p) => makeQuestion(p, shown, options, rng)),
    index: 0,
    wrong: [],
    attempts: 0,
    correct: 0,
    answeredRight: false,
  }
}
