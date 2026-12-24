// Picks the voice that reads instructions (SRS FR-14). Only voices installed on the device are used: others
// send the text to a company's server and need internet. The voice must speak the language on the screen ('en' or 'hi').
export function pickVoice(voices, language = 'en') {
  const lang = (v) => v.lang.replace('_', '-').toLowerCase() // some Android phones write en_IN
  const fitting = voices.filter((v) => v.localService && lang(v).split('-')[0] === language)
  return fitting.find((v) => lang(v) === `${language}-in`) || fitting.find((v) => v.default) || fitting[0] || null
}
