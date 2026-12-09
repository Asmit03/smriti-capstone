import mongoose from 'mongoose'

// Security/accountability events (SRS FR-17). Never store passwords or tokens here.
const auditSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true }, // e.g. auth.login, auth.login_failed, auth.register
    outcome: { type: String, enum: ['success', 'failure'], required: true },
    detail: String,
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

auditSchema.index({ actorId: 1, createdAt: -1 })

export const AuditLog = mongoose.model('AuditLog', auditSchema)

export async function audit(req, { actorId, action, outcome, detail }) {
  try {
    await AuditLog.create({ actorId, action, outcome, detail, ip: req.ip })
  } catch (err) {
    console.error('audit log write failed:', err.message) // never block the request
  }
}
