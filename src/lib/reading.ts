/**
 * Reading pacing — breaks the "wall of text" into short beats.
 *
 * A reading step's body is prose (paragraphs separated by blank lines).
 * Splitting it into 1–2 sentence beats, revealed one at a time, keeps a
 * lesson feeling like a conversation instead of a textbook page. The text
 * itself is never rewritten — only chunked.
 */

/** Aim for at most this many characters per beat. */
export const MAX_BEAT_CHARS = 180

/** Split prose into sentences, keeping the ending punctuation. */
export function splitSentences(text: string): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  return trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

/**
 * Split a reading-step body into short beats: 1–2 sentences each, aiming
 * for at most `maxChars` characters per beat. A single sentence longer
 * than `maxChars` becomes its own beat — beats never split mid-sentence.
 * Paragraph breaks always start a new beat.
 */
export function splitIntoBeats(body: string, maxChars: number = MAX_BEAT_CHARS): string[] {
  const paragraphs = body
    .split('\n\n')
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
  const beats: string[] = []
  for (const para of paragraphs) {
    const sentences = splitSentences(para)
    let current = ''
    let currentSentences = 0
    for (const sentence of sentences) {
      const candidate = current ? `${current} ${sentence}` : sentence
      if (current && (candidate.length > maxChars || currentSentences >= 2)) {
        beats.push(current)
        current = sentence
        currentSentences = 1
      } else {
        current = candidate
        currentSentences += 1
      }
    }
    if (current) beats.push(current)
  }
  return beats
}

/** One renderable piece of a beat: plain text, or a bolded key date. */
export interface BeatSegment {
  text: string
  bold: boolean
}

const YEAR_PATTERN = /\d{1,4}\s*(?:BCE|CE)/

/**
 * Split a beat into segments, bolding the FIRST year-like token
 * (e.g. "753 BCE", "476 CE") so key dates stand out. If there is no
 * year in the beat, the whole beat comes back as one plain segment.
 */
export function boldFirstYear(beat: string): BeatSegment[] {
  const match = YEAR_PATTERN.exec(beat)
  if (!match || match.index === undefined) return [{ text: beat, bold: false }]
  const start = match.index
  const end = start + match[0].length
  const segments: BeatSegment[] = []
  if (start > 0) segments.push({ text: beat.slice(0, start), bold: false })
  segments.push({ text: beat.slice(start, end), bold: true })
  if (end < beat.length) segments.push({ text: beat.slice(end), bold: false })
  return segments
}
