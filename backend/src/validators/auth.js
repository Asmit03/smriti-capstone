import { z } from 'zod'
import { AVATARS } from '../models/PatientProfile.js'

const email = z.string().trim().toLowerCase().email().max(254)
const password = z.string().min(8, 'Password must be at least 8 characters').max(128)

export const registerSchema = z.object({
  displayName: z.string().trim().min(1, 'Please enter your name').max(80),
  email,
  password,
  // Admins are never self-registered.
  role: z.enum(['patient', 'caregiver']),
  consentAccepted: z.literal(true, { error: 'Please accept the terms to continue' }),
})

export const resetPasswordSchema = z.object({
  email,
  recoveryCode: z.string().trim().min(1, 'Please enter your recovery code').max(40),
  newPassword: password,
})

export const googleSchema = z.object({
  credential: z.string().min(20).max(4096),
  // Only needed the first time, when an account is being created.
  role: z.enum(['patient', 'caregiver']).optional(),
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

export const verifyPinSchema = z.object({ pin: z.string().min(1).max(10) }).strict()

// Returns { data } or sends a 400 and returns null.
export function parse(schema, body, res) {
  const result = schema.safeParse(body)
  if (result.success) return result.data
  const first = result.error.issues[0]
  res.status(400).json({ error: first?.message || 'Invalid input', field: first?.path?.[0] })
  return null
}
