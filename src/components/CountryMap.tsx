import { MAP_HEIGHT, MAP_WIDTH, type Country } from '../lib/geo'

// Hard-coded so the map colours hold in the SVG, outside the Tailwind palette.
const FILL = {
  idle: '#e9dfc9',
  selected: '#d9a441',
  right: '#5b8c3a',
  wrong: '#a4432a',
}

interface CountryMapProps {
  countries: Country[]
  /** The country the learner tapped, if any. */
  selected: string | null
  /** The country that answers the question. */
  correct: string
  submitted: boolean
  onPick: (name: string) => void
}

/**
 * A world map where each country is a tappable shape. Keyboard users can
 * reach every country with Tab and pick one with Enter or Space.
 */
export default function CountryMap({ countries, selected, correct, submitted, onPick }: CountryMapProps) {
  const fillFor = (name: string): string => {
    if (submitted && name === correct) return FILL.right
    if (submitted && name === selected) return FILL.wrong
    if (name === selected) return FILL.selected
    return FILL.idle
  }

  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      role="group"
      aria-label="World map: tap a country"
      className="w-full rounded-xl bg-parchment-deep"
    >
      {countries.map((country, i) => (
        <path
          key={i}
          d={country.d}
          fill={fillFor(country.name)}
          stroke="#8a7a5c"
          strokeWidth={0.3}
          role="button"
          tabIndex={submitted ? -1 : 0}
          aria-label={country.name}
          aria-pressed={country.name === selected}
          style={{ cursor: submitted ? 'default' : 'pointer' }}
          onClick={() => {
            if (!submitted) onPick(country.name)
          }}
          onKeyDown={(e) => {
            if (!submitted && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault()
              onPick(country.name)
            }
          }}
        >
          <title>{country.name}</title>
        </path>
      ))}
    </svg>
  )
}
