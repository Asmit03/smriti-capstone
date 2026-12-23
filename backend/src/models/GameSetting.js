import mongoose from 'mongoose'
import { GAME_KEYS } from './GameSession.js'

// Whether an administrator has switched a game off. A game with no record is on.
const gameSettingSchema = new mongoose.Schema(
  {
    gameKey: { type: String, enum: GAME_KEYS, required: true, unique: true },
    enabled: { type: Boolean, required: true },
  },
  { timestamps: true },
)

export const GameSetting = mongoose.model('GameSetting', gameSettingSchema)

export const gamesOff = () => GameSetting.distinct('gameKey', { enabled: false })
