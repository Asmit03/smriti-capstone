import mongoose from 'mongoose'

// A person being cared for. Created and managed by a caregiver; the patient does not need an
// email or password. Game results, reminders and memories attach to this profile later.
// `caregivers` is a list so several family members or staff can share one profile (see CaregiverLink.js).
export const AVATARS = ['👵', '👴', '🧓', '👩', '👨', '🌼', '🌻', '🌿', '🐦', '🦋']

const patientProfileSchema = new mongoose.Schema(
  {
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    avatar: { type: String, enum: AVATARS, default: AVATARS[0] },
    // Optional 4-digit PIN so profiles on a shared device are not opened by accident. Stored hashed.
    pinHash: { type: String, select: false },
    caregivers: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)

// pinHash is select:false, so hasPin must be passed in by routes that loaded it. isOwner: may delete and share it.
patientProfileSchema.methods.toPublic = function (hasPin, viewerId) {
  return {
    id: this._id.toString(),
    displayName: this.displayName,
    avatar: this.avatar,
    hasPin: Boolean(hasPin),
    isOwner: this.createdBy.equals(viewerId),
    createdAt: this.createdAt,
  }
}

export const PatientProfile = mongoose.model('PatientProfile', patientProfileSchema)
