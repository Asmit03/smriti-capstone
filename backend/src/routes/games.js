import { Router } from 'express'
import { AuditLog, audit } from '../models/AuditLog.js'
import { GAME_KEYS } from '../models/GameSession.js'
import { GameSetting, gamesOff } from '../models/GameSetting.js'
import { requireAuth, requireRole, requireVerified } from '../middleware/auth.js'
import { parse, gameSettingSchema } from '../validators/auth.js'

const router = Router()

// Public, because the landing page demo needs it too: which games are switched off.
router.get('/games', async (req, res) => {
  res.json({ off: await gamesOff() })
})

router.use('/admin', requireAuth, requireRole('admin'), requireVerified)

async function adminView() {
  const [off, changes] = await Promise.all([
    gamesOff(),
    AuditLog.find({ action: { $in: ['game.on', 'game.off'] } }).sort({ createdAt: -1 }).limit(20).populate('actorId', 'displayName'),
  ])
  return {
    games: GAME_KEYS.map((key) => ({ key, enabled: !off.includes(key) })),
    changes: changes.map((c) => ({
      id: c._id.toString(),
      gameKey: c.detail,
      enabled: c.action === 'game.on',
      by: c.actorId?.displayName || 'A former account',
      at: c.createdAt,
    })),
  }
}

router.get('/admin/games', async (req, res) => {
  res.json(await adminView())
})

// Switches a game on or off for everyone. Results already saved are kept.
router.patch('/admin/games/:gameKey', async (req, res) => {
  const { gameKey } = req.params
  if (!GAME_KEYS.includes(gameKey)) return res.status(404).json({ error: 'Game not found' })
  const data = parse(gameSettingSchema, req.body, res)
  if (!data) return
  const off = await gamesOff()
  if (data.enabled === off.includes(gameKey)) {
    if (!data.enabled && off.length === GAME_KEYS.length - 1) {
      return res.status(400).json({ error: 'At least one game must stay on, so there is always something to play' })
    }
    await GameSetting.updateOne({ gameKey }, { enabled: data.enabled }, { upsert: true })
    await audit(req, { actorId: req.user._id, action: data.enabled ? 'game.on' : 'game.off', outcome: 'success', detail: gameKey })
  }
  res.json(await adminView())
})

export default router
