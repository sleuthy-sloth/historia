// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkAnswer, gradeLesson, normalizeText, seededShuffle } from './engine'
import type { QuestionStep } from './types'

const mc: QuestionStep = {
  kind: 'multiple-choice',
  id: 'q1',
  question: 'When was Rome founded?',
  options: ['753 BCE', '509 BCE'],
  correctIndex: 0,
  explanation: 'Traditional date.',
}

describe('checkAnswer', () => {
  it('checks multiple choice by index', () => {
    expect(checkAnswer(mc, { kind: 'multiple-choice', index: 0 })).toBe(true)
    expect(checkAnswer(mc, { kind: 'multiple-choice', index: 1 })).toBe(false)
  })

  it('checks ordering by exact sequence', () => {
    const step: QuestionStep = {
      kind: 'ordering',
      id: 'q2',
      question: 'Order these.',
      events: [
        { label: 'A', year: '100 BCE' },
        { label: 'B', year: '50 BCE' },
        { label: 'C', year: '1 CE' },
      ],
      explanation: 'A, B, C.',
    }
    expect(checkAnswer(step, { kind: 'ordering', labels: ['A', 'B', 'C'] })).toBe(true)
    expect(checkAnswer(step, { kind: 'ordering', labels: ['B', 'A', 'C'] })).toBe(false)
    expect(checkAnswer(step, { kind: 'ordering', labels: ['A', 'B'] })).toBe(false)
  })

  it('checks true/false and map picks', () => {
    const tf: QuestionStep = { kind: 'true-false', id: 'q3', statement: 'Rome fell in 476 CE.', answer: true, explanation: 'West did.' }
    expect(checkAnswer(tf, { kind: 'true-false', value: true })).toBe(true)
    expect(checkAnswer(tf, { kind: 'true-false', value: false })).toBe(false)
    const map: QuestionStep = {
      kind: 'map',
      id: 'q4',
      question: 'Where?',
      regions: ['Italy', 'Egypt', 'Greece'],
      correctRegion: 'Italy',
      explanation: 'Italy.',
    }
    expect(checkAnswer(map, { kind: 'map', region: 'Italy' })).toBe(true)
    expect(checkAnswer(map, { kind: 'map', region: 'Egypt' })).toBe(false)
  })

  it('checks matching only when every pair is right', () => {
    const step: QuestionStep = {
      kind: 'matching',
      id: 'q5',
      question: 'Match.',
      pairs: [
        { left: 'A', right: '1' },
        { left: 'B', right: '2' },
        { left: 'C', right: '3' },
      ],
      explanation: 'Pairs.',
    }
    expect(checkAnswer(step, { kind: 'matching', matches: { A: '1', B: '2', C: '3' } })).toBe(true)
    expect(checkAnswer(step, { kind: 'matching', matches: { A: '1', B: '3', C: '2' } })).toBe(false)
  })

  it('checks fill-in-the-blank case- and punctuation-insensitively', () => {
    const step: QuestionStep = {
      kind: 'fill-blank',
      id: 'q6',
      question: 'The founder was ___.',
      answer: 'Romulus',
      alternatives: ['Remus'],
      explanation: 'Twins.',
    }
    expect(checkAnswer(step, { kind: 'fill-blank', text: 'romulus' })).toBe(true)
    expect(checkAnswer(step, { kind: 'fill-blank', text: '  Romulus! ' })).toBe(true)
    expect(checkAnswer(step, { kind: 'fill-blank', text: 'Remus' })).toBe(true)
    expect(checkAnswer(step, { kind: 'fill-blank', text: 'Tarquin' })).toBe(false)
    expect(checkAnswer(step, { kind: 'fill-blank', text: '' })).toBe(false)
  })

  it('checks listen by index', () => {
    const step: QuestionStep = {
      kind: 'listen',
      id: 'q7',
      question: 'What did you hear?',
      word: 'Cyrus',
      pronunciation: 'SY-rus',
      lang: 'en-US',
      options: ['Cyrus', 'Darius'],
      correctIndex: 0,
      explanation: 'Cyrus.',
    }
    expect(checkAnswer(step, { kind: 'listen', index: 0 })).toBe(true)
    expect(checkAnswer(step, { kind: 'listen', index: 1 })).toBe(false)
  })
})

describe('normalizeText', () => {
  it('strips diacritics and punctuation', () => {
    expect(normalizeText('  César! ')).toBe('cesar')
    expect(normalizeText('Pyrrhus')).toBe('pyrrhus')
  })
})

describe('seededShuffle', () => {
  it('is deterministic for the same seed and a real shuffle otherwise', () => {
    const items = ['a', 'b', 'c', 'd', 'e']
    expect(seededShuffle(items, 'seed-1')).toEqual(seededShuffle(items, 'seed-1'))
    // Same multiset, and at least usually a different order than the input.
    const shuffled = seededShuffle(items, 'seed-1')
    expect([...shuffled].sort()).toEqual([...items].sort())
    expect(seededShuffle(items, 'seed-2')).not.toEqual(seededShuffle(items, 'seed-1'))
  })
})

describe('gradeLesson', () => {
  it('counts correct answers and tracks per-concept correctness', () => {
    const questions: QuestionStep[] = [
      { ...mc, conceptId: 'c1' },
      {
        kind: 'true-false',
        id: 'q3',
        statement: 'S',
        answer: true,
        explanation: 'E',
        conceptId: 'c1',
      },
    ]
    const result = gradeLesson(
      questions,
      new Map([
        ['q1', { kind: 'multiple-choice', index: 0 }],
        ['q3', { kind: 'true-false', value: false }],
      ]),
    )
    expect(result.totalQuestions).toBe(2)
    expect(result.correct).toBe(1)
    expect(result.wrongStepIds).toEqual(['q3'])
    // c1 is wrong overall because one of its questions was wrong.
    expect(result.conceptCorrect['c1']).toBe(false)
    expect(result.conceptIds).toEqual(['c1'])
  })

  it('counts an unanswered question as wrong', () => {
    const result = gradeLesson([mc], new Map())
    expect(result.correct).toBe(0)
    expect(result.wrongStepIds).toEqual(['q1'])
  })
})
