// Single list of games for the UI. Add a game here and it appears in the chooser.
// status: 'mvp' = playable first, 'later' = shown as "coming soon".
// Later this should come from GET /games (see docs/system-design.md).
export const games = [
  { key: 'picture-matching', name: 'Picture Matching', icon: '🃏', blurb: 'Find the matching pairs.', tint: 'bg-sun-100', status: 'mvp' },
  { key: 'identify-object', name: 'Identify the Object', icon: '🔍', blurb: 'Name the picture.', tint: 'bg-sky-100', status: 'mvp' },
  { key: 'complete-sequence', name: 'Complete the Sequence', icon: '🧩', blurb: 'What comes next?', tint: 'bg-berry-100', status: 'mvp' },
  { key: 'remember-pictures', name: 'Remember the Pictures', icon: '🖼️', blurb: 'Which one did you see?', tint: 'bg-brand-100', status: 'mvp' },
  { key: 'sort-objects', name: 'Sort the Objects', icon: '🧺', blurb: 'Where does it belong?', tint: 'bg-sun-100', status: 'mvp' },
  { key: 'daily-activities', name: 'Daily Activities', icon: '☀️', blurb: 'What comes first?', tint: 'bg-sky-100', status: 'mvp' },
]
