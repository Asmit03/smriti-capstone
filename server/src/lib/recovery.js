import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'

// Recovery codes let someone reset a forgotten password without email.
// 16 characters from an alphabet with no look-alikes (no 0/O, 1/I/L): about 80 bits, shown as XXXX-XXXX-XXXX-XXXX.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function generateRecoveryCode() {
  let raw = ''
  for (let i = 0; i < 16; i++) raw += ALPHABET[randomInt(ALPHABET.length)]
  return raw.match(/.{4}/g).join('-')
}

// Accept lowercase, spaces and missing dashes when people type it in.
export const normalizeRecoveryCode = (input) => String(input).toUpperCase().replace(/[^A-Z0-9]/g, '')

export const hashRecoveryCode = (code) => bcrypt.hash(normalizeRecoveryCode(code), 10)

export const checkRecoveryCode = (code, hash) => bcrypt.compare(normalizeRecoveryCode(code), hash)
