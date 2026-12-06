/**
 * Pronunciation via on-device speech synthesis — no audio files, no network.
 * Browsers ship voices per language; when the exact language is missing we
 * fall back to the default voice rather than showing a dead button.
 */

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** Speak `text` in `lang` (BCP 47, e.g. "el-GR"). Resolves when speaking ends. */
export function speak(text: string, lang: string): Promise<void> {
  return new Promise((resolve) => {
    if (!speechSupported()) {
      resolve()
      return
    }
    const synth = window.speechSynthesis
    synth.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = lang
    utter.rate = 0.85
    const voices = synth.getVoices()
    const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(lang.toLowerCase().slice(0, 2)))
    if (voice) utter.voice = voice
    utter.onend = () => resolve()
    utter.onerror = () => resolve()
    synth.speak(utter)
    // Safety: some browsers never fire onend; resolve after a few seconds.
    window.setTimeout(resolve, 6000)
  })
}
