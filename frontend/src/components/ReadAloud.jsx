import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { pickVoice } from '../lib/speech.js'
import { Button } from './ui.jsx'

const synth = window.speechSynthesis
// Browsers load the list of voices a moment after the page.
const subscribe = (cb) => {
  synth?.addEventListener?.('voiceschanged', cb)
  return () => synth?.removeEventListener?.('voiceschanged', cb)
}
const getVoice = () => (synth ? pickVoice(synth.getVoices()) : null)
const voiceId = () => getVoice()?.voiceURI || ''

// Reads `text` when tapped, never by itself. Not shown on a device without a suitable voice: the text is on the screen.
export default function ReadAloud({ text, className = '' }) {
  const available = useSyncExternalStore(subscribe, voiceId)
  const [reading, setReading] = useState(false)
  const current = useRef(null) // the reading in progress; an older one that ends late is ignored

  // Stop when the words on the screen change or the person leaves.
  useEffect(() => () => {
    if (!current.current) return // nothing of ours is being read
    current.current = null
    synth.cancel()
    setReading(false)
  }, [text])

  if (!available) return null

  const toggle = () => {
    synth.cancel()
    current.current = null
    if (reading) return setReading(false)
    const speech = new SpeechSynthesisUtterance(text)
    speech.voice = getVoice()
    speech.lang = speech.voice.lang
    speech.rate = 0.9
    speech.onend = speech.onerror = () => {
      if (current.current !== speech) return
      current.current = null
      setReading(false)
    }
    current.current = speech
    setReading(true)
    synth.speak(speech)
  }
  return <Button variant="secondary" className={className} onClick={toggle}>{reading ? '⏹ Stop reading' : '🗣️ Read aloud'}</Button>
}
