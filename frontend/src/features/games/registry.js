import PictureMatching from './pictureMatching/PictureMatching.jsx'
import { LEVELS } from './pictureMatching/logic.js'

// Games that are actually playable. To add one: build a component that takes { level, onEnd(outcome, metrics) },
// add it here, and add its key to GAME_KEYS in backend/src/models/GameSession.js. The shell in GamePage.jsx
// handles the start screen, saving the result and the finish screen.
export const playable = {
  'picture-matching': {
    Component: PictureMatching,
    levels: Object.entries(LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: `${v.pairs} pairs` })),
    intro: 'Turn over two cards at a time and find the ones that match.',
  },
}
