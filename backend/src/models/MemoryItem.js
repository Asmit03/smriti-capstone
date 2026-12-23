import mongoose from 'mongoose'

export const MAX_PHOTO_BYTES = 400 * 1024

// A familiar photo with a name and a few words, added by a caregiver for one patient profile.
// shortcut: photos live in MongoDB (20 per profile, 400 KB each); move them to file storage before a real pilot.
const memoryItemSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    text: { type: String, default: '', trim: true, maxlength: 300 },
    photo: { type: Buffer, required: true, select: false }, // JPEG; sent only by the photo route
  },
  { timestamps: true },
)

export const MemoryItem = mongoose.model('MemoryItem', memoryItemSchema)
