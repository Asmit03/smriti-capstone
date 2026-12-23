// Picks the voice that reads instructions (SRS FR-14). Only voices installed on the device are used: others
// send the text to a company's server and need internet. The site is in English, so the voice must be too.
export function pickVoice(voices) {
  const lang = (v) => v.lang.replace('_', '-').toLowerCase() // some Android phones write en_IN
  const english = voices.filter((v) => v.localService && /^en(-|$)/.test(lang(v)))
  return english.find((v) => lang(v) === 'en-in') || english.find((v) => v.default) || english[0] || null
}
