import mongoose from 'mongoose'

// An in-app reminder a caregiver sets for a patient profile. Nothing is sent by email, SMS or push.
// It repeats on chosen weekdays (`days`, 0 = Sunday) or happens once (`date`), never both.
// Times are wall-clock times in `timezone`, so 10:00 stays 10:00 for the patient.
const reminderSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    note: { type: String, default: '', trim: true, maxlength: 200 },
    time: { type: String, required: true }, // 'HH:MM', 24-hour
    timezone: { type: String, required: true }, // for example 'Asia/Kolkata'
    days: { type: [Number], default: [] },
    date: { type: String, default: null }, // 'YYYY-MM-DD'
    // When the current schedule was set. Earlier times do not count, so a new reminder is never already late.
    scheduledFrom: { type: Date, required: true },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true },
)
reminderSchema.index({ patientId: 1, status: 1 })

// What the patient answered on one day. One per reminder per day, so tapping twice cannot count twice.
const reminderEventSchema = new mongoose.Schema(
  {
    reminderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reminder', required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    day: { type: String, required: true }, // 'YYYY-MM-DD' in the reminder's time zone
    state: { type: String, enum: ['done', 'dismissed', 'snoozed'], required: true },
    snoozedUntil: { type: Date, default: null },
  },
  { timestamps: true },
)
reminderEventSchema.index({ reminderId: 1, day: 1 }, { unique: true })
reminderEventSchema.index({ patientId: 1, day: 1 })

export const Reminder = mongoose.model('Reminder', reminderSchema)
export const ReminderEvent = mongoose.model('ReminderEvent', reminderEventSchema)
