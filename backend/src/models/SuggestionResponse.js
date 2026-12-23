import mongoose from 'mongoose'
import { GAME_KEYS } from './GameSession.js'

// What the person answered to a suggested activity. Append-only. A "declined" game is not suggested again
// for a day (see lib/suggestion.js).
const suggestionResponseSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    ruleId: { type: String, required: true },
    ruleVersion: { type: Number, required: true },
    gameKey: { type: String, enum: GAME_KEYS, required: true },
    level: { type: Number, min: 1, max: 3, required: true },
    response: { type: String, enum: ['accepted', 'declined'], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

suggestionResponseSchema.index({ patientId: 1, createdAt: -1 })

export const SuggestionResponse = mongoose.model('SuggestionResponse', suggestionResponseSchema)
