import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickVoice } from './speech.js'

const voice = (name, lang, more) => ({ name, lang, localService: true, default: false, ...more })

test('an Indian English voice is preferred, then the default English one, then any English one', () => {
  const us = voice('us', 'en-US')
  const gb = voice('gb', 'en-GB', { default: true })
  assert.equal(pickVoice([us, gb, voice('in', 'en_IN')]).name, 'in')
  assert.equal(pickVoice([us, gb]).name, 'gb')
  assert.equal(pickVoice([voice('hi', 'hi-IN', { default: true }), us]).name, 'us')
})

test('Hindi words are read only by a Hindi voice', () => {
  assert.equal(pickVoice([voice('us', 'en-US', { default: true }), voice('hi', 'hi_IN')], 'hi').name, 'hi')
  assert.equal(pickVoice([voice('in', 'en-IN')], 'hi'), null)
})

test('no voice when there is only another language or an online voice', () => {
  assert.equal(pickVoice([]), null)
  assert.equal(pickVoice([voice('hi', 'hi-IN'), voice('online', 'en-IN', { localService: false })]), null)
})
