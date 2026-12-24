import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { hi } from './hi.js'
import { makeT } from './i18n.js'
import { games } from '../features/games/gameCatalog.js'
import { PICTURES } from '../features/games/pictures.js'
import { GROUPS } from '../features/games/sortObjects/logic.js'
import { ROUTINES } from '../features/games/dailyActivities/logic.js'

const root = new URL('../../../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root), 'utf8')
const all = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[2] ?? m[1])

// Every English sentence the patient's screens can show: t('...') in the pages, and the words that come from data.
function sentences() {
  const files = readdirSync(new URL('frontend/src/', root), { recursive: true }).map((f) => `frontend/src/${f.replaceAll('\\', '/')}`)
  const pages = files.filter((f) => f.endsWith('.jsx')).flatMap((f) => all(read(f), /\bt\((['"])(.*?)\1/g))
  const logic = files.filter((f) => f.endsWith('/logic.js')).flatMap((f) => all(read(f), /\b(?:name|hint): '([^']+)'/g))
  const pairs = all(read('frontend/src/features/games/pictureMatching/logic.js'), /pairs: (\d)/g).map((n) => `${n} pairs`)
  const registry = all(read('frontend/src/features/games/registry.js'), /(?:intro|levelQuestion|finishAll|finishSome): '([^']+)'/g)
  const reasons = all(read('backend/src/lib/suggestion.js'), /'R-\d+': '([^']+)'/g)
  const errors = ['That PIN is not correct', ...all(read('frontend/src/lib/api.js'), /(?:ApiError\(|\|\| )'([^']+)'/g)]
  assert.equal(registry.length, games.length * 4)
  assert.equal(reasons.length, 6)
  return new Set([
    ...pages, ...logic, ...pairs, ...registry, ...reasons, ...errors,
    ...games.flatMap((g) => [g.name, g.blurb]),
    ...PICTURES.map((p) => p.label),
    ...GROUPS.flatMap((g) => [g.label, ...g.items.map(([label]) => label)]),
    ...ROUTINES.flatMap((r) => [r.name, ...r.steps.map(([label]) => label)]),
  ])
}

test('every sentence on the patient screens has a Hindi one, and no Hindi is left over', () => {
  const used = sentences()
  assert.deepEqual([...used].filter((s) => !(s in hi)), [])
  assert.deepEqual(Object.keys(hi).filter((s) => !used.has(s)), [])
})

test('the Hindi keeps every gap that is filled in later', () => {
  const gaps = (s) => (s.match(/\{\w+\}/g) || []).sort()
  for (const [en, text] of Object.entries(hi)) assert.deepEqual(gaps(text), gaps(en), en)
})

test('gaps are filled, and a sentence without a translation stays in English', () => {
  assert.equal(makeT('hi')('{n} of {total}', { n: 2, total: 5 }), '5 में से 2')
  assert.equal(makeT('en')('Hello, {name}', { name: '{n}' }), 'Hello, {n}')
  assert.equal(makeT('hi')('Not translated {n}', { n: 1 }), 'Not translated 1')
})
