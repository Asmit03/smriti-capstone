import { api } from './api.js'

// Finished games are written to this device first and removed only when the server has answered, so a lost
// connection, a refresh or a closed browser does not lose them (SRS FR-07, NFR-04). Sending one twice is safe:
// the server stores each clientEventId once. An item holds ids and results only, never a name.
const STORE = 'sessions'

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('smriti', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run(mode, work) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const deviceStore = {
  all: () => run('readonly', (s) => s.getAll()),
  add: (item) => run('readwrite', (s) => s.put(item)),
  remove: (id) => run('readwrite', (s) => s.delete(id)),
}

const post = (item) => api(`/patients/${item.patientId}/game-sessions`, { method: 'POST', body: item.body })

// Sends this caregiver's waiting games, oldest first. Returns the ids that were stored and the ones refused.
export async function sendWaiting(userId, store = deviceStore, send = post) {
  const done = { sent: [], refused: [] }
  const mine = (await store.all()).filter((i) => i.userId === userId)
  mine.sort((a, b) => (a.body.endedAt < b.body.endedAt ? -1 : 1))
  for (const item of mine) {
    try {
      await send(item)
      done.sent.push(item.id)
    } catch (err) {
      // 400, 404 (profile deleted or no longer shared) and 409 will never succeed. Anything else, such as no
      // connection, signed out or a busy server, can: keep the rest and try again later.
      if (![400, 404, 409].includes(err.status)) break
      done.refused.push(item.id)
    }
    await store.remove(item.id)
  }
  return done
}

export const SYNCED = 'smriti:synced' // window event, detail = the result of sendWaiting

// One at a time, so a game finished during a send is picked up by the next one.
let last = Promise.resolve()
export function sync(userId) {
  last = last.catch(() => {}).then(async () => {
    const done = await sendWaiting(userId)
    if (done.sent.length) window.dispatchEvent(new CustomEvent(SYNCED, { detail: done }))
    return done
  })
  return last
}

// Returns 'saved', 'waiting' (kept on this device) or 'failed'.
export async function saveGame(userId, patientId, body) {
  const item = { id: body.clientEventId, userId, patientId, body }
  try {
    await deviceStore.add(item)
  } catch {
    // No storage on this device (some private windows): send it directly.
    return post(item).then(() => 'saved', () => 'failed')
  }
  const done = await sync(userId).catch(() => null)
  if (done?.refused.includes(item.id)) return 'failed'
  return done?.sent.includes(item.id) ? 'saved' : 'waiting'
}
