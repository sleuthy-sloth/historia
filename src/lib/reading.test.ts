// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { boldFirstYear, splitIntoBeats, splitSentences } from './reading'

describe('splitSentences', () => {
  it('splits on sentence-ending punctuation', () => {
    expect(splitSentences('One. Two! Three? Four.')).toEqual(['One.', 'Two!', 'Three?', 'Four.'])
  })

  it('returns an empty list for empty or blank text', () => {
    expect(splitSentences('')).toEqual([])
    expect(splitSentences('   ')).toEqual([])
  })

  it('keeps a single sentence whole', () => {
    expect(splitSentences('Just one sentence.')).toEqual(['Just one sentence.'])
  })
})

describe('splitIntoBeats', () => {
  it('groups one or two sentences per beat under the char cap', () => {
    const body =
      'Long ago, twin brothers named Romulus and Remus were left to die on the banks of the River Tiber. A she-wolf found them and nursed them until a shepherd took them in. Grown up, Romulus founded a city on the Palatine Hill.'
    const beats = splitIntoBeats(body)
    // First two sentences are long (~190 chars together), so they split;
    // no beat has more than two sentences and none is a wall of text.
    expect(beats.length).toBeGreaterThanOrEqual(2)
    for (const beat of beats) {
      expect(splitSentences(beat).length).toBeLessThanOrEqual(2)
    }
    // Nothing is lost: joining the beats gives back the body.
    expect(beats.join(' ')).toBe(body)
  })

  it('starts a new beat at each paragraph break', () => {
    const body = 'First paragraph, one sentence.\n\nSecond paragraph, one sentence.'
    expect(splitIntoBeats(body)).toEqual([
      'First paragraph, one sentence.',
      'Second paragraph, one sentence.',
    ])
  })

  it('keeps a single sentence as a single beat', () => {
    expect(splitIntoBeats('Only one sentence here.')).toEqual(['Only one sentence here.'])
  })

  it('keeps a very long sentence whole instead of splitting mid-sentence', () => {
    const long = `A very long sentence that runs on and on, well past the usual beat length, ${'with clause after clause '.repeat(8)}and finally ends here.`
    expect(long.length).toBeGreaterThan(180)
    expect(splitIntoBeats(long)).toEqual([long])
  })

  it('returns no beats for an empty body', () => {
    expect(splitIntoBeats('')).toEqual([])
    expect(splitIntoBeats('\n\n  \n\n')).toEqual([])
  })

  it('splits every real reading step into short beats', () => {
    // Spot-check with realistic prose: beats stay short, sentences intact.
    const body =
      'The truth behind the legend is less dramatic but just as interesting. Rome grew up where the Tiber could be crossed on foot, on hills that were easy to defend, in the middle of Italy. Its first rulers were kings — seven of them, according to tradition — and its neighbours, the Etruscans to the north, taught the young city how to build, write, and govern.'
    const beats = splitIntoBeats(body)
    // Three sentences, each long enough to stand alone: three beats.
    expect(beats.length).toBe(3)
    for (const beat of beats) {
      expect(splitSentences(beat).length).toBeLessThanOrEqual(2)
    }
    // Nothing is lost: joining the beats gives back the body.
    expect(beats.join(' ')).toBe(body)
  })
})

describe('boldFirstYear', () => {
  it('bolds the first year and leaves the rest plain', () => {
    const segments = boldFirstYear('The Romans dated the founding of their city to 753 BCE, and they kept count.')
    expect(segments).toEqual([
      { text: 'The Romans dated the founding of their city to ', bold: false },
      { text: '753 BCE', bold: true },
      { text: ', and they kept count.', bold: false },
    ])
  })

  it('bolds only the first year when there are several', () => {
    const segments = boldFirstYear('From 753 BCE to 476 CE, Rome changed.')
    const bold = segments.filter((s) => s.bold)
    expect(bold).toEqual([{ text: '753 BCE', bold: true }])
    expect(segments.map((s) => s.text).join('')).toBe('From 753 BCE to 476 CE, Rome changed.')
  })

  it('returns one plain segment when there is no year', () => {
    expect(boldFirstYear('No dates in this beat.')).toEqual([
      { text: 'No dates in this beat.', bold: false },
    ])
  })
})
