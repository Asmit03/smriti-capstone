import { useEffect } from 'react'
import { useAuth } from '../features/auth/AuthContext.jsx'

// Two short, soft chimes made in the browser, so there are no sound files. A wrong answer makes no sound, on purpose.
const NOTES = { right: [523, 659], done: [523, 659, 784] } // Hz: C-E and C-E-G
let ctx

// Browsers allow sound only after a tap, so call this from one (the Start button) before any chime.
export function unlockSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  ctx ??= new Ctx()
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}

export function playChime(kind) {
  if (!ctx) unlockSound()
  if (!ctx) return // no sound support: the screen says everything the chime does
  NOTES[kind].forEach((hz, i) => {
    const at = ctx.currentTime + 0.05 + i * 0.16
    const tone = ctx.createOscillator()
    const volume = ctx.createGain()
    tone.frequency.value = hz
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.12, at + 0.03) // fade in and out, so there is no click
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
    tone.connect(volume).connect(ctx.destination)
    tone.start(at)
    tone.stop(at + 0.55)
  })
}

// The "Sound on / off" choice. The public demo has no account, so it has the default: on.
export const useSoundOn = () => useAuth().user?.preferences?.sound !== false

// Chimes each time `value` changes to something other than false or 0.
export function useRightChime(value) {
  const on = useSoundOn()
  useEffect(() => {
    if (value && on) playChime('right')
  }, [value, on])
}
