import mongoose from 'mongoose'

export const ROLES = ['patient', 'caregiver', 'admin']

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Absent for accounts that only use Google sign-in.
    passwordHash: { type: String, select: false, required() { return !this.googleId } },
    googleId: { type: String, unique: true, sparse: true },
    // Forgot-password link: only a hash of the emailed token is kept (see lib/passwordReset.js).
    passwordResetHash: { type: String, select: false },
    passwordResetExpires: Date,
    passwordResetSentAt: Date,
    // Sessions issued before this moment are rejected (set when the password is reset).
    passwordChangedAt: Date,
    // Defaults to true so accounts created before verification existed (and the demo accounts) keep working.
    // Normal signup sets it to false explicitly; Google sign-in sets it to true (Google verified the email).
    emailVerified: { type: Boolean, default: true },
    emailVerifyHash: { type: String, select: false },
    emailVerifyExpires: Date,
    emailVerifyAttempts: { type: Number, default: 0 },
    emailVerifySentAt: Date,
    role: { type: String, enum: ROLES, required: true },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    consent: {
      acceptedAt: Date,
      textVersion: String,
    },
    // Per-user data the app remembers between visits.
    preferences: {
      sound: { type: Boolean, default: true },
      textSize: { type: String, enum: ['normal', 'large', 'xlarge'], default: 'normal' },
      language: { type: String, enum: ['en', 'hi'], default: 'en' }, // the patient's screens only
      highContrast: { type: Boolean, default: false },
      reducedMotion: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
)

userSchema.index({ role: 1, status: 1 })
userSchema.index({ passwordResetHash: 1 }, { sparse: true })

// Only fields that are safe to send to the browser. Never includes the password hash.
userSchema.methods.toPublic = function () {
  return {
    id: this._id.toString(),
    email: this.email,
    role: this.role,
    emailVerified: this.emailVerified,
    displayName: this.displayName,
    preferences: this.preferences,
    createdAt: this.createdAt,
  }
}

export const User = mongoose.model('User', userSchema)
