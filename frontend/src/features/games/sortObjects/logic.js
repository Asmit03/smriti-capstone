// Sort the Objects rules, with no React in it so they are easy to test (see logic.test.js).
// One object is shown at a time and the person picks the group it belongs to. Picking, hints and moving on
// work exactly like Identify the Object, so those rules are shared; here the right answer is a group.
import { shuffle } from '../pictureMatching/logic.js'

export { current, totalQuestions, isComplete, choose, next, canHint, hint } from '../identifyObject/logic.js'

// Each object must fit only one group, so there is never a doubtful answer.
export const GROUPS = [
  { key: 'food', label: 'Food', emoji: '🍽️', items: [['Mango', '🥭'], ['Banana', '🍌'], ['Rice', '🍚'], ['Bread', '🍞']] },
  { key: 'animals', label: 'Animals', emoji: '🐾', items: [['Cow', '🐄'], ['Elephant', '🐘'], ['Cat', '🐈'], ['Goat', '🐐']] },
  { key: 'clothes', label: 'Clothes', emoji: '👚', items: [['Shirt', '👕'], ['Socks', '🧦'], ['Scarf', '🧣'], ['Gloves', '🧤']] },
  { key: 'flowers', label: 'Flowers', emoji: '💐', items: [['Rose', '🌹'], ['Sunflower', '🌻'], ['Hibiscus', '🌺'], ['Tulip', '🌷']] },
]

export const LEVELS = {
  1: { groups: 2, each: 2, name: 'Easy', hint: '4 objects, 2 groups' },
  2: { groups: 3, each: 2, name: 'Medium', hint: '6 objects, 3 groups' },
  3: { groups: 4, each: 2, name: 'More objects', hint: '8 objects, 4 groups' },
}

export function newGame(level, rng = Math.random) {
  const { groups, each } = LEVELS[level]
  const chosen = shuffle(GROUPS, rng).slice(0, groups)
  // The groups keep the same places for the whole game. `picture` is the answer (the name the shared rules expect).
  const options = chosen.map(({ key, label, emoji }) => ({ key, label, emoji }))
  const questions = chosen.flatMap((group, i) => shuffle(group.items, rng).slice(0, each)
    .map(([label, emoji]) => ({ item: { label, emoji }, picture: options[i], options })))
  return { level, questions: shuffle(questions, rng), index: 0, wrong: [], attempts: 0, correct: 0, answeredRight: false }
}
