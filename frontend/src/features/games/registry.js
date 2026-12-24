import PictureMatching from './pictureMatching/PictureMatching.jsx'
import { LEVELS } from './pictureMatching/logic.js'
import IdentifyObject from './identifyObject/IdentifyObject.jsx'
import { LEVELS as IDENTIFY_LEVELS } from './identifyObject/logic.js'
import CompleteSequence from './completeSequence/CompleteSequence.jsx'
import { LEVELS as SEQUENCE_LEVELS } from './completeSequence/logic.js'
import RememberPictures from './rememberPictures/RememberPictures.jsx'
import { LEVELS as REMEMBER_LEVELS } from './rememberPictures/logic.js'
import SortObjects from './sortObjects/SortObjects.jsx'
import { LEVELS as SORT_LEVELS } from './sortObjects/logic.js'
import DailyActivities from './dailyActivities/DailyActivities.jsx'
import { LEVELS as DAILY_LEVELS } from './dailyActivities/logic.js'

// Games that are actually playable. To add one: build a component that takes { level, onEnd(outcome, metrics) },
// add it here, and add its key to GAME_KEYS in backend/src/models/GameSession.js. The shell in GamePage.jsx
// handles the start screen, saving the result and the finish screen.
export const playable = {
  'picture-matching': {
    Component: PictureMatching,
    levels: Object.entries(LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: `${v.pairs} pairs` })),
    intro: 'Turn over two cards at a time and find the ones that match.',
    levelQuestion: 'How many pictures today?',
    finishAll: 'You found all {total} pairs.',
    finishSome: 'You found {correct} of {total} pairs. You can come back any time.',
  },
  'identify-object': {
    Component: IdentifyObject,
    levels: Object.entries(IDENTIFY_LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: v.hint })),
    intro: 'You will see a picture. Pick the right name for it.',
    levelQuestion: 'How many pictures today?',
    finishAll: 'You named all {total} pictures.',
    finishSome: 'You named {correct} of {total} pictures. You can come back any time.',
  },
  'complete-sequence': {
    Component: CompleteSequence,
    levels: Object.entries(SEQUENCE_LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: v.hint })),
    intro: 'You will see a row of pictures that repeats. Pick the one that comes next.',
    levelQuestion: 'How many rows today?',
    finishAll: 'You finished all {total} rows.',
    finishSome: 'You finished {correct} of {total} rows. You can come back any time.',
  },
  'remember-pictures': {
    Component: RememberPictures,
    levels: Object.entries(REMEMBER_LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: v.hint })),
    intro: 'Look at a few pictures. When you are ready, pick the one you saw.',
    levelQuestion: 'How many pictures today?',
    finishAll: 'You remembered all {total} pictures.',
    finishSome: 'You remembered {correct} of {total} pictures. You can come back any time.',
  },
  'sort-objects': {
    Component: SortObjects,
    levels: Object.entries(SORT_LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: v.hint })),
    intro: 'You will see one object at a time. Pick the group it belongs to.',
    levelQuestion: 'How many objects today?',
    finishAll: 'You sorted all {total} objects.',
    finishSome: 'You sorted {correct} of {total} objects. You can come back any time.',
  },
  'daily-activities': {
    Component: DailyActivities,
    levels: Object.entries(DAILY_LEVELS).map(([level, v]) => ({ level: Number(level), name: v.name, hint: v.hint })),
    intro: 'You will see the steps of something familiar, like making tea. Tap them in order.',
    levelQuestion: 'How many steps today?',
    finishAll: 'You put all {total} steps in order.',
    finishSome: 'You put {correct} of {total} steps in order. You can come back any time.',
  },
}
