import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from './api.js'
import { sendWaiting } from './offlineQueue.js'

const item = (id, endedAt, userId = 'me') => ({ id, userId, patientId: 'p', body: { clientEventId: id, endedAt } })

function memoryStore(...items) {
  const map = new Map(items.map((i) => [i.id, i]))
  return { all: async () => [...map.values()], remove: async (id) => map.delete(id), left: () => [...map.keys()] }
}

test('waiting games are sent oldest first and then removed', async () => {
  const store = memoryStore(item('b', '2026-12-24T10:00:00Z'), item('a', '2026-12-24T09:00:00Z'))
  const order = []
  const done = await sendWaiting('me', store, async (i) => order.push(i.id))
  assert.deepEqual([order, done, store.left()], [['a', 'b'], { sent: ['a', 'b'], refused: [] }, []])
})

test('with no connection, a signed-out session or a busy server, everything is kept', async () => {
  for (const status of [0, 401, 403, 429, 500, 502]) {
    const store = memoryStore(item('a', '1'), item('b', '2'))
    let tries = 0
    const done = await sendWaiting('me', store, async () => { tries++; throw new ApiError('no', status) })
    assert.deepEqual([tries, done.sent, store.left()], [1, [], ['a', 'b']], String(status))
  }
})

test('a game the server will never accept is dropped and does not block the next one', async () => {
  for (const status of [400, 404, 409]) {
    const store = memoryStore(item('a', '1'), item('b', '2'))
    const done = await sendWaiting('me', store, async (i) => { if (i.id === 'a') throw new ApiError('no', status) })
    assert.deepEqual([done, store.left()], [{ sent: ['b'], refused: ['a'] }, []])
  }
})

test("another caregiver's waiting games on a shared device are left alone", async () => {
  const store = memoryStore(item('a', '1', 'someone-else'))
  const done = await sendWaiting('me', store, async () => assert.fail('must not be sent'))
  assert.deepEqual([done.sent, store.left()], [[], ['a']])
})
