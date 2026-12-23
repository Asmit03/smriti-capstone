import mongoose from 'mongoose'

// One share of a patient profile with another caregiver, from invite to end, with the consent behind it
// (SRS UC-02, FR-03, FR-16). It is the record of what was agreed. What a caregiver can open is decided by
// `caregivers` on the profile, so every route keeps one access check.
const caregiverLinkSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'active', 'ended'], default: 'pending' },
    consent: {
      givenBy: { type: String, enum: ['patient', 'representative'], required: true },
      recordedAt: { type: Date, required: true },
      textVersion: { type: String, required: true },
    },
    codeHash: String, // only while pending; the code itself is never stored
    expiresAt: { type: Date, required: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    acceptedAt: Date,
    endedAt: Date,
    endedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

caregiverLinkSchema.index({ patientId: 1, status: 1 })
caregiverLinkSchema.index({ codeHash: 1 }, { sparse: true })

export const CaregiverLink = mongoose.model('CaregiverLink', caregiverLinkSchema)
