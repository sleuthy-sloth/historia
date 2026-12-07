import { useEffect, useMemo, useState } from 'react'
import CountryMap from './CountryMap'
import { seededShuffle, type Answer } from '../lib/engine'
import { loadCountries, type Country } from '../lib/geo'
import { speak, speechSupported } from '../lib/speech'
import { useSettings } from '../lib/settings'
import type {
  FillBlankStep,
  ListenStep,
  MapStep,
  MatchingStep,
  MultipleChoiceStep,
  OrderingStep,
  QuestionStep,
  TrueFalseStep,
} from '../lib/types'

export interface QuestionProps {
  step: QuestionStep
  submitted: boolean
  wasCorrect: boolean | null
  onSubmit: (answer: Answer) => void
}

function CheckButton(props: { disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn-primary mt-5 w-full" disabled={props.disabled} onClick={props.onClick}>
      Check answer
    </button>
  )
}

function optionClass(selected: boolean, state: 'idle' | 'correct' | 'wrong'): string {
  if (state === 'correct') return 'option option-correct'
  if (state === 'wrong') return 'option option-wrong'
  return `option ${selected ? 'option-selected' : ''}`
}

// ---------------------------------------------------------------------------
// Multiple choice
// ---------------------------------------------------------------------------

function MultipleChoice({ step, submitted, onSubmit }: QuestionProps & { step: MultipleChoiceStep }) {
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <div>
      <div className="flex flex-col gap-2">
        {step.options.map((opt, i) => {
          const state: 'idle' | 'correct' | 'wrong' = !submitted
            ? 'idle'
            : i === step.correctIndex
              ? 'correct'
              : i === selected
                ? 'wrong'
                : 'idle'
          return (
            <button
              key={i}
              type="button"
              disabled={submitted}
              onClick={() => setSelected(i)}
              className={optionClass(selected === i, state)}
            >
              {opt}
            </button>
          )
        })}
      </div>
      {!submitted && <CheckButton disabled={selected === null} onClick={() => onSubmit({ kind: 'multiple-choice', index: selected! })} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Ordering
// ---------------------------------------------------------------------------

function Ordering({ step, submitted, onSubmit }: QuestionProps & { step: OrderingStep }) {
  const shuffled = useMemo(() => seededShuffle(step.events, step.id), [step])
  const [sequence, setSequence] = useState<string[]>([])

  const toggle = (label: string) => {
    if (submitted) return
    setSequence((seq) => (seq.includes(label) ? seq.filter((l) => l !== label) : [...seq, label]))
  }

  const correctOrder = step.events.map((e) => e.label)
  return (
    <div>
      <p className="mb-3 text-sm text-ink-soft">Tap the events in order, earliest first.</p>
      <ol className="mb-4 flex flex-col gap-2">
        {sequence.map((label, i) => {
          const event = step.events.find((e) => e.label === label)!
          const rightSpot = submitted && correctOrder[i] === label
          const wrongSpot = submitted && correctOrder[i] !== label
          return (
            <li key={label}>
              <button
                type="button"
                disabled={submitted}
                onClick={() => toggle(label)}
                className={`option flex items-baseline gap-3 ${rightSpot ? 'option-correct' : wrongSpot ? 'option-wrong' : 'option-selected'}`}
              >
                <span className="font-serif text-lg font-bold text-rust">{i + 1}.</span>
                <span>
                  {event.label} <span className="text-ink-faint">({event.year})</span>
                </span>
              </button>
            </li>
          )
        })}
        {sequence.length === 0 && <li className="rounded-xl border border-dashed border-parchment-line px-4 py-3 text-sm text-ink-faint">Your order will appear here.</li>}
      </ol>
      <div className="flex flex-wrap gap-2">
        {shuffled
          .filter((e) => !sequence.includes(e.label))
          .map((e) => (
            <button key={e.label} type="button" disabled={submitted} onClick={() => toggle(e.label)} className="option w-auto">
              {e.label} <span className="text-ink-faint">({e.year})</span>
            </button>
          ))}
      </div>
      {submitted && (
        <div className="mt-4 rounded-xl bg-parchment-deep px-4 py-3 text-sm">
          <p className="font-semibold">The correct order:</p>
          <ol className="list-decimal pl-5">
            {step.events.map((e) => (
              <li key={e.label}>
                {e.label} <span className="text-ink-faint">({e.year})</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {!submitted && (
        <CheckButton disabled={sequence.length !== step.events.length} onClick={() => onSubmit({ kind: 'ordering', labels: sequence })} />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Map (region pick)
// ---------------------------------------------------------------------------

function MapPick({ step, submitted, onSubmit }: QuestionProps & { step: MapStep }) {
  const [selected, setSelected] = useState<string | null>(null)
  const [countries, setCountries] = useState<Country[] | null>(null)
  const [mapFailed, setMapFailed] = useState(false)

  useEffect(() => {
    if (!step.tapMap) return
    let current = true
    loadCountries(`${import.meta.env.BASE_URL}geo/world-countries.geojson`)
      .then((list) => {
        if (current) setCountries(list)
      })
      .catch(() => {
        if (current) setMapFailed(true)
      })
    return () => {
      current = false
    }
  }, [step.tapMap])

  // A tap-map question falls back to the region buttons if the map data does not load.
  const useTapMap = step.tapMap && !mapFailed
  return (
    <div>
      {step.mapHint && <p className="mb-3 text-sm italic text-ink-soft">{step.mapHint}</p>}
      {useTapMap && countries ? (
        <CountryMap
          countries={countries}
          selected={selected}
          correct={step.correctRegion}
          submitted={submitted}
          onPick={setSelected}
        />
      ) : !useTapMap ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {step.regions.map((region) => {
            const state: 'idle' | 'correct' | 'wrong' = !submitted
              ? 'idle'
              : region === step.correctRegion
                ? 'correct'
                : region === selected
                  ? 'wrong'
                  : 'idle'
            return (
              <button
                key={region}
                type="button"
                disabled={submitted}
                onClick={() => setSelected(region)}
                className={optionClass(selected === region, state)}
              >
                {region}
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-sm text-ink-faint">Loading the map…</p>
      )}
      {!submitted && <CheckButton disabled={selected === null} onClick={() => onSubmit({ kind: 'map', region: selected! })} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// True / false
// ---------------------------------------------------------------------------

function TrueFalse({ step, submitted, onSubmit }: QuestionProps & { step: TrueFalseStep }) {
  const [selected, setSelected] = useState<boolean | null>(null)
  const renderBtn = (value: boolean, label: string) => {
    const state: 'idle' | 'correct' | 'wrong' = !submitted
      ? 'idle'
      : value === step.answer
        ? 'correct'
        : value === selected
          ? 'wrong'
          : 'idle'
    return (
      <button type="button" disabled={submitted} onClick={() => setSelected(value)} className={`${optionClass(selected === value, state)} text-center text-lg font-semibold`}>
        {label}
      </button>
    )
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {renderBtn(true, 'True')}
        {renderBtn(false, 'False')}
      </div>
      {!submitted && <CheckButton disabled={selected === null} onClick={() => onSubmit({ kind: 'true-false', value: selected! })} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

function Matching({ step, submitted, onSubmit }: QuestionProps & { step: MatchingStep }) {
  const shuffledRights = useMemo(() => seededShuffle(step.pairs.map((p) => p.right), step.id), [step])
  const [pairs, setPairs] = useState<Record<string, string>>({})
  const [activeLeft, setActiveLeft] = useState<string | null>(null)

  const pickLeft = (left: string) => {
    if (submitted) return
    if (pairs[left]) {
      setPairs((p) => {
        const next = { ...p }
        delete next[left]
        return next
      })
      setActiveLeft(null)
      return
    }
    setActiveLeft(left)
  }

  const pickRight = (right: string) => {
    if (submitted || !activeLeft) return
    setPairs((p) => ({ ...p, [activeLeft]: right }))
    setActiveLeft(null)
  }

  const allPaired = step.pairs.every((p) => pairs[p.left])
  return (
    <div>
      <p className="mb-3 text-sm text-ink-soft">Tap a card on the left, then its match on the right. Tap a matched card again to undo it.</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-2">
          {step.pairs.map((p) => {
            const paired = pairs[p.left]
            const right = paired ? paired : null
            const state: 'idle' | 'correct' | 'wrong' = !submitted
              ? 'idle'
              : right === p.right
                ? 'correct'
                : 'wrong'
            return (
              <button
                key={p.left}
                type="button"
                disabled={submitted}
                onClick={() => pickLeft(p.left)}
                className={`${optionClass(activeLeft === p.left || !!paired, state)}`}
              >
                {p.left}
                {paired && <span className="mt-1 block text-sm text-ink-soft">→ {paired}</span>}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-2">
          {shuffledRights.map((right) => {
            const usedBy = Object.entries(pairs).find(([, r]) => r === right)?.[0]
            return (
              <button
                key={right}
                type="button"
                disabled={submitted || (!activeLeft && !usedBy)}
                onClick={() => pickRight(right)}
                className={`option ${usedBy ? 'opacity-50' : ''}`}
              >
                {right}
              </button>
            )
          })}
        </div>
      </div>
      {submitted && (
        <div className="mt-4 rounded-xl bg-parchment-deep px-4 py-3 text-sm">
          <p className="font-semibold">The correct matches:</p>
          <ul className="list-disc pl-5">
            {step.pairs.map((p) => (
              <li key={p.left}>
                {p.left} — {p.right}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!submitted && <CheckButton disabled={!allPaired} onClick={() => onSubmit({ kind: 'matching', matches: pairs })} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Fill in the blank
// ---------------------------------------------------------------------------

function FillBlank({ step, submitted, wasCorrect, onSubmit }: QuestionProps & { step: FillBlankStep }) {
  const [text, setText] = useState('')
  return (
    <div>
      <input
        type="text"
        value={text}
        disabled={submitted}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && text.trim().length > 0 && !submitted) onSubmit({ kind: 'fill-blank', text })
        }}
        placeholder="Type your answer…"
        autoCapitalize="off"
        autoCorrect="off"
        className="w-full rounded-xl border border-parchment-line bg-white px-4 py-3 text-lg outline-none focus:border-gold"
      />
      {submitted && !wasCorrect && (
        <p className="mt-3 rounded-xl bg-parchment-deep px-4 py-3 text-sm">
          The answer is <strong>{step.answer}</strong>
          {step.alternatives?.length ? ` (also accepted: ${step.alternatives.join(', ')})` : ''}.
        </p>
      )}
      {!submitted && <CheckButton disabled={text.trim().length === 0} onClick={() => onSubmit({ kind: 'fill-blank', text })} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Listen and identify
// ---------------------------------------------------------------------------

function Listen({ step, submitted, onSubmit }: QuestionProps & { step: ListenStep }) {
  const [selected, setSelected] = useState<number | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const { sound } = useSettings()

  const hear = async () => {
    setSpeaking(true)
    await speak(step.word, step.lang)
    setSpeaking(false)
  }

  return (
    <div>
      {sound ? (
        <button type="button" onClick={hear} className="btn-ghost w-full py-3 text-lg" disabled={speaking}>
          {speaking ? '🔊 Speaking…' : '🔊 Hear it'}
        </button>
      ) : (
        <p className="rounded-xl bg-parchment-deep px-4 py-3 text-sm leading-relaxed">
          Sound is off in Settings, so the word is shown instead: <strong>{step.word}</strong>
        </p>
      )}
      {sound && !speechSupported() && <p className="mt-2 text-sm text-ink-faint">Your browser does not support spoken audio, so the word is shown below instead: <strong>{step.word}</strong></p>}
      <div className="mt-4 flex flex-col gap-2">
        {step.options.map((opt, i) => {
          const state: 'idle' | 'correct' | 'wrong' = !submitted
            ? 'idle'
            : i === step.correctIndex
              ? 'correct'
              : i === selected
                ? 'wrong'
                : 'idle'
          return (
            <button
              key={i}
              type="button"
              disabled={submitted}
              onClick={() => setSelected(i)}
              className={optionClass(selected === i, state)}
            >
              {opt}
            </button>
          )
        })}
      </div>
      {submitted && (
        <p className="mt-3 rounded-xl bg-parchment-deep px-4 py-3 text-sm">
          <strong>{step.word}</strong> — pronounced {step.pronunciation}
        </p>
      )}
      {!submitted && <CheckButton disabled={selected === null} onClick={() => onSubmit({ kind: 'listen', index: selected! })} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

export default function QuestionStepView(props: QuestionProps) {
  const { submitted, wasCorrect, onSubmit } = props
  switch (props.step.kind) {
    case 'multiple-choice':
      return <MultipleChoice step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
    case 'ordering':
      return <Ordering step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
    case 'map':
      return <MapPick step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
    case 'true-false':
      return <TrueFalse step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
    case 'matching':
      return <Matching step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
    case 'fill-blank':
      return <FillBlank step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
    case 'listen':
      return <Listen step={props.step} submitted={submitted} wasCorrect={wasCorrect} onSubmit={onSubmit} />
  }
}
