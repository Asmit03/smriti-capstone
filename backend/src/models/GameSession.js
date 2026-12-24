import mongoose from 'mongoose'

// One finished (or stopped) play of a game by a patient profile. Append-only: sessions are never edited.
// `clientEventId` is made by the browser, so a retried upload can never create a duplicate
// (games finished offline rely on this, see frontend/src/lib/offlineQueue.js).
export const GAME_KEYS = ['picture-matching', 'identify-object', 'complete-sequence', 'remember-pictures', 'sort-objects', 'daily-activities']

const gameSessionSchema = new mongoose.Schema(
  {
    clientEventId: { type: String, required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    gameKey: { type: String, enum: GAME_KEYS, required: true },
    gameVersion: { type: String, default: '1.0' },
    level: { type: Number, min: 1, max: 3, required: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, required: true },
    // completed = finished the game; stopped = left early (never counted against the person).
    outcome: { type: String, enum: ['completed', 'stopped'], required: true },
    metrics: {
      attempts: { type: Number, min: 0, max: 500, required: true },
      correct: { type: Number, min: 0, max: 50, required: true },
      total: { type: Number, min: 1, max: 50, required: true },
      accuracy: { type: Number, min: 0, max: 1, required: true },
      hintsUsed: { type: Number, min: 0, max: 100, default: 0 },
      skips: { type: Number, min: 0, max: 100, default: 0 },
      durationSeconds: { type: Number, min: 0, max: 7200, required: true },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

gameSessionSchema.index({ patientId: 1, endedAt: -1 })
gameSessionSchema.index({ patientId: 1, gameKey: 1, endedAt: -1 })

export const GameSession = mongoose.model('GameSession', gameSessionSchema)
