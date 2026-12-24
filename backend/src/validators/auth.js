import { z } from 'zod'
import { AVATARS } from '../models/PatientProfile.js'
import { GAME_KEYS } from '../models/GameSession.js'
import { MAX_PHOTO_BYTES } from '../models/MemoryItem.js'
import { REASONS } from '../lib/suggestion.js'

const email = z.string().trim().toLowerCase().email().max(254)
const password = z.string().min(8, 'Password must be at least 8 characters').max(128)

export const registerSchema = z.object({
  displayName: z.string().trim().min(1, 'Please enter your name').max(80),
  email,
  password,
  // Only caregivers sign up. Patients get a profile made by their caregiver (no email or password),
  // and admins are never self-registered. Existing patient accounts can still sign in.
  role: z.literal('caregiver', { error: 'Only caregivers can create an account' }),
  consentAccepted: z.literal(true, { error: 'Please accept the terms to continue' }),
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'This reset link is not complete. Please open it again from the email.').max(200),
  newPassword: password,
})

export const googleSchema = z.object({
  credential: z.string().min(20).max(4096),
  // Only needed the first time, when an account is being created. Caregivers only, as above.
  role: z.literal('caregiver', { error: 'Only caregivers can create an account' }).optional(),
  consentAccepted: z.boolean().optional(),
})

export const verifyEmailSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit code'),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
})

export const preferencesSchema = z
  .object({
    sound: z.boolean(),
    textSize: z.enum(['normal', 'large', 'xlarge']),
    language: z.enum(['en', 'hi']),
    highContrast: z.boolean(),
    reducedMotion: z.boolean(),
  })
  .partial()
  .strict()

export const updateMeSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80),
    preferences: preferencesSchema,
  })
  .partial()
  .strict()

const pin = z.string().regex(/^\d{4}$/, 'The PIN must be exactly 4 digits')

export const createPatientSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Please enter a name').max(80),
    avatar: z.enum(AVATARS).optional(),
    pin: pin.optional(),
  })
  .strict()

// pin: null removes the PIN.
export const updatePatientSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Please enter a name').max(80),
    avatar: z.enum(AVATARS),
    pin: pin.nullable(),
  })
  .partial()
  .strict()

export const createGameSessionSchema = z
  .object({
    clientEventId: z.string().min(8).max(64),
    gameKey: z.enum(GAME_KEYS),
    level: z.number().int().min(1).max(3),
    startedAt: z.coerce.date(),
    endedAt: z.coerce.date(),
    outcome: z.enum(['completed', 'stopped']),
    metrics: z
      .object({
        attempts: z.number().int().min(0).max(500),
        correct: z.number().int().min(0).max(50),
        total: z.number().int().min(1).max(50),
        hintsUsed: z.number().int().min(0).max(100).default(0),
        skips: z.number().int().min(0).max(100).default(0),
        durationSeconds: z.number().min(0).max(7200),
      })
      .strict(),
  })
  .strict()
  .refine((s) => s.endedAt >= s.startedAt, { message: 'The end time is before the start time', path: ['endedAt'] })
  .refine((s) => s.metrics.correct <= s.metrics.total, { message: 'More right answers than questions', path: ['metrics'] })
  .refine((s) => s.endedAt.getTime() <= Date.now() + 5 * 60 * 1000, { message: 'The end time is in the future', path: ['endedAt'] })

export const suggestionResponseSchema = z
  .object({
    ruleId: z.enum(Object.keys(REASONS)),
    gameKey: z.enum(GAME_KEYS),
    level: z.number().int().min(1).max(3),
    response: z.enum(['accepted', 'declined']),
  })
  .strict()

export const createInviteSchema = z
  .object({
    consentBy: z.enum(['patient', 'representative'], 'Please choose who agreed'),
    confirmed: z.literal(true, 'Please confirm that they agreed'),
  })
  .strict()
// Typed by hand, so spaces, dashes and small letters are all fine.
export const joinSchema = z
  .object({ code: z.string().max(40).transform((c) => c.toUpperCase().replace(/[^A-Z0-9]/g, '')).refine((c) => c.length === 8, 'The code has 8 letters and numbers') })
  .strict()

export const gameSettingSchema = z.object({ enabled: z.boolean() }).strict()

const isTimezone = (tz) => {
  try { return Boolean(new Intl.DateTimeFormat('en-US', { timeZone: tz })) } catch { return false }
}

export const reminderSchema = z
  .object({
    title: z.string().trim().min(1, 'Please say what the reminder is for').max(80),
    note: z.string().trim().max(200).default(''),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Please choose a time'),
    timezone: z.string().max(64).refine(isTimezone, 'Unknown time zone'),
    days: z.array(z.number().int().min(0).max(6)).max(7).default([]).transform((d) => [...new Set(d)].sort()),
    date: z.iso.date('Please choose a date').nullable().default(null),
  })
  .strict()
  .refine((r) => r.date || r.days.length, { message: 'Please choose at least one day', path: ['days'] })
  .refine((r) => !(r.date && r.days.length), { message: 'Choose either repeating days or one date', path: ['date'] })

export const reminderActionSchema = z.object({ action: z.enum(['done', 'dismiss', 'snooze']), day: z.iso.date() }).strict()

// The browser shrinks the photo and sends it as base64 JPEG. Checking the first bytes keeps out other file types.
const photo = z
  .base64('Please choose a photo')
  .transform((s) => Buffer.from(s, 'base64'))
  .refine((b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])), 'Please choose a photo')
  .refine((b) => b.length <= MAX_PHOTO_BYTES, 'That photo is too large')

export const createMemorySchema = z
  .object({
    title: z.string().trim().min(1, 'Please write who or what is in the photo').max(80),
    text: z.string().trim().max(300).default(''),
    photo,
  })
  .strict()
export const updateMemorySchema = createMemorySchema.extend({ photo: photo.optional() })

export const verifyPinSchema = z.object({ pin: z.string().min(1).max(10) }).strict()

// Returns { data } or sends a 400 and returns null.
export function parse(schema, body, res) {
  const result = schema.safeParse(body)
  if (result.success) return result.data
  const first = result.error.issues[0]
  res.status(400).json({ error: first?.message || 'Invalid input', field: first?.path?.[0] })
  return null
}
