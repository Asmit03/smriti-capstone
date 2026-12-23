import { Router } from 'express'
import mongoose from 'mongoose'
import { MemoryItem } from '../models/MemoryItem.js'
import { audit } from '../models/AuditLog.js'
import { loadMine } from '../lib/loadMine.js'
import { parse, createMemorySchema, updateMemorySchema } from '../validators/auth.js'

// Mounted inside patients.js, which already requires a signed-in, verified caregiver.
const router = Router()
const MAX_MEMORIES = 20

// Every route except the photo answers with the whole up-to-date list, like reminders.
async function sendMemories(res, patientId, status = 200) {
  const list = await MemoryItem.find({ patientId }).sort({ createdAt: 1 })
  res.status(status).json({
    memories: list.map((m) => ({
      id: m._id,
      title: m.title,
      text: m.text,
      // The version makes the browser fetch a replaced photo again.
      photoUrl: `/api/v1/patients/${patientId}/memories/${m._id}/photo?v=${m.updatedAt.getTime()}`,
    })),
  })
}

async function loadMemory(req, res, patientId, fields = '') {
  const { memoryId } = req.params
  const memory = mongoose.isValidObjectId(memoryId)
    ? await MemoryItem.findOne({ _id: memoryId, patientId }).select(fields)
    : null
  if (!memory) res.status(404).json({ error: 'Memory not found' })
  return memory
}

router.get('/patients/:id/memories', async (req, res) => {
  const profile = await loadMine(req, res)
  if (profile) await sendMemories(res, profile._id)
})

router.get('/patients/:id/memories/:memoryId/photo', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const memory = await loadMemory(req, res, profile._id, '+photo')
  if (!memory) return
  // Family photos: do not leave copies in the cache of a shared device.
  res.set('Cache-Control', 'private, no-store').type('jpeg').send(memory.photo)
})

router.post('/patients/:id/memories', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const data = parse(createMemorySchema, req.body, res)
  if (!data) return
  if ((await MemoryItem.countDocuments({ patientId: profile._id })) >= MAX_MEMORIES) {
    return res.status(400).json({ error: `You can have up to ${MAX_MEMORIES} memories. Please remove one first.` })
  }
  const memory = await MemoryItem.create({ ...data, patientId: profile._id, createdBy: req.user._id })
  await audit(req, { actorId: req.user._id, action: 'memory.create', outcome: 'success', detail: memory._id.toString() })
  await sendMemories(res, profile._id, 201)
})

// The photo is optional here: without one, the old photo stays.
router.put('/patients/:id/memories/:memoryId', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const memory = await loadMemory(req, res, profile._id)
  if (!memory) return
  const data = parse(updateMemorySchema, req.body, res)
  if (!data) return
  memory.set(data)
  await memory.save()
  await audit(req, { actorId: req.user._id, action: 'memory.update', outcome: 'success', detail: memory._id.toString() })
  await sendMemories(res, profile._id)
})

// Really deletes, unlike reminders: a family photo must not stay behind after it is removed.
router.delete('/patients/:id/memories/:memoryId', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const memory = await loadMemory(req, res, profile._id)
  if (!memory) return
  await memory.deleteOne()
  await audit(req, { actorId: req.user._id, action: 'memory.delete', outcome: 'success', detail: memory._id.toString() })
  await sendMemories(res, profile._id)
})

export default router
