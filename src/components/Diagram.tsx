import type { DiagramId } from '../lib/types'

/**
 * Hand-built SVG diagrams for the `diagram` step kind — parchment-styled,
 * labelled, readable at 390px wide, no external assets.
 *
 * DIAGRAM_NODES is the single source of truth for every label: the SVGs
 * render from it, and taught.test.ts adds the same words to the "taught"
 * accumulator. Every label reuses only words the preceding reading step
 * already taught, so a diagram never smuggles a new quiz fact into a
 * lesson (see the per-diagram notes below).
 */

export interface DiagramNode {
  /** Short label, e.g. "Two consuls". */
  label: string
  /** One line saying a little more, e.g. "Serve together for one year". */
  sub?: string
  /** Optional second line — SVG text never wraps, so long subs split here instead of overflowing their box. */
  sub2?: string
}

export const DIAGRAM_NODES: Record<DiagramId, DiagramNode[]> = {
  // Labels from rome-1-2-r2 ("Two Consuls and a Senate"): consuls, Senate,
  // citizens, assemblies, veto, one year, shared rule.
  'republic-structure': [
    { label: 'Two consuls', sub: 'Serve together for one year', sub2: 'Each can veto the other' },
    { label: 'The Senate', sub: 'Council of Rome’s leading men', sub2: 'Advises, debates, guides policy' },
    { label: 'Citizens', sub: 'Vote in assemblies', sub2: 'A real experiment in shared rule' },
  ],
  // Labels from egypt-1-1-r1 ("Two Kingdoms, One Crown"): white/red crown,
  // Upper/Lower Egypt, Narmer, the Two Lands joined into one double crown.
  'double-crown': [
    { label: 'White crown', sub: 'The south · Upper Egypt' },
    { label: 'Red crown', sub: 'The north · Lower Egypt' },
    { label: 'One double crown', sub: 'Narmer’s crown — the Two Lands joined as one' },
  ],
  // Labels from egypt-1-1-r2 ("The River That Made It Possible"): summer
  // flood, rich dark soil, farmers plant, reliable harvests, cities,
  // armies, builders.
  'nile-flood-cycle': [
    { label: 'Summer flood', sub: 'The Nile rises and floods its banks' },
    { label: 'Rich dark soil', sub: 'Left behind on the banks' },
    { label: 'Farmers plant', sub: 'In the rich, dark soil' },
    { label: 'Reliable harvests', sub: 'Enough to feed the kingdom' },
    { label: 'Cities, armies, builders', sub: 'Fed by the harvests' },
  ],
}

const INK = '#2a2318'
const INK_SOFT = '#5d5342'
const RUST = '#a44a24'
const RUST_DARK = '#7e3517'
const GOLD = '#a8842c'
const CARD = '#fffdf6'
const SERIF = "'EB Garamond', Georgia, serif"
const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif"

function ArrowMarker({ id }: { id: string }) {
  return (
    <defs>
      <marker
        id={id}
        viewBox="0 0 8 8"
        refX="4"
        refY="8"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M0 0 L8 0 L4 8 Z" fill={RUST} />
      </marker>
    </defs>
  )
}

/** A labelled parchment box used by the stacked diagrams. Two-line subs get a taller box. */
function NodeBox({
  x,
  y,
  width,
  node,
}: {
  x: number
  y: number
  width: number
  node: DiagramNode
}) {
  const twoLine = !!node.sub2
  const height = twoLine ? 74 : 58
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={12} fill={CARD} stroke={GOLD} strokeWidth={1.5} />
      <text
        x={x + width / 2}
        y={y + (twoLine ? 24 : 25)}
        textAnchor="middle"
        fontFamily={SERIF}
        fontSize={18}
        fontWeight={700}
        fill={INK}
      >
        {node.label}
      </text>
      {node.sub ? (
        <text
          x={x + width / 2}
          y={y + (twoLine ? 44 : 45)}
          textAnchor="middle"
          fontFamily={SANS}
          fontSize={12.5}
          fill={INK_SOFT}
        >
          {node.sub}
        </text>
      ) : null}
      {node.sub2 ? (
        <text
          x={x + width / 2}
          y={y + 60}
          textAnchor="middle"
          fontFamily={SANS}
          fontSize={12.5}
          fill={INK_SOFT}
        >
          {node.sub2}
        </text>
      ) : null}
    </g>
  )
}

/** Rome 1-2: two consuls → Senate → citizens, power shared downwards. */
function RepublicStructure() {
  const nodes = DIAGRAM_NODES['republic-structure']
  const boxY = [10, 106, 202]
  const boxH = 74
  return (
    <svg
      viewBox="0 0 360 286"
      role="img"
      aria-label="How the Republic was organised: two consuls at the top, the Senate beneath them, and the citizens voting in assemblies."
      className="w-full"
    >
      <ArrowMarker id="republic-arrow" />
      {boxY.slice(0, 2).map((y, i) => (
        <line
          key={i}
          x1={180}
          y1={y + boxH}
          x2={180}
          y2={boxY[i + 1]}
          stroke={RUST}
          strokeWidth={2.5}
          markerEnd="url(#republic-arrow)"
        />
      ))}
      {nodes.map((node, i) => (
        <NodeBox key={node.label} x={30} y={boxY[i]} width={300} node={node} />
      ))}
    </svg>
  )
}

/** Egypt 1-1: the white crown of the south and the red crown of the north, joined into one double crown. */
function DoubleCrown() {
  const nodes = DIAGRAM_NODES['double-crown']
  return (
    <svg
      viewBox="0 0 360 345"
      role="img"
      aria-label="The white crown of the south and the red crown of the north, joined into one double crown under Narmer."
      className="w-full"
    >
      <ArrowMarker id="crown-arrow" />
      {/* White crown of the south — a tall cone. */}
      <path
        d="M68 130 L78 60 Q82 38 90 38 Q98 38 102 60 L112 130 Z"
        fill={CARD}
        stroke={GOLD}
        strokeWidth={2}
      />
      {/* Red crown of the north — a flat-topped cap with a curl. */}
      <path
        d="M248 130 L248 78 Q248 62 264 62 L276 62 Q292 62 292 78 L292 130 Z"
        fill={RUST}
        stroke={RUST_DARK}
        strokeWidth={2}
      />
      <circle cx={291} cy={57} r={8} fill={RUST} stroke={RUST_DARK} strokeWidth={2} />
      <text x={180} y={92} textAnchor="middle" fontFamily={SERIF} fontSize={30} fontWeight={700} fill={GOLD}>
        +
      </text>
      <text x={90} y={152} textAnchor="middle" fontFamily={SERIF} fontSize={15} fontWeight={700} fill={INK}>
        {nodes[0].label}
      </text>
      <text x={90} y={170} textAnchor="middle" fontFamily={SANS} fontSize={12} fill={INK_SOFT}>
        {nodes[0].sub}
      </text>
      <text x={270} y={152} textAnchor="middle" fontFamily={SERIF} fontSize={15} fontWeight={700} fill={INK}>
        {nodes[1].label}
      </text>
      <text x={270} y={170} textAnchor="middle" fontFamily={SANS} fontSize={12} fill={INK_SOFT}>
        {nodes[1].sub}
      </text>
      <line x1={180} y1={178} x2={180} y2={200} stroke={RUST} strokeWidth={2.5} markerEnd="url(#crown-arrow)" />
      {/* The double crown: the white cone rising from the red crown. */}
      <path
        d="M150 300 L150 258 Q150 246 162 246 L198 246 Q210 246 210 258 L210 300 Z"
        fill={RUST}
        stroke={RUST_DARK}
        strokeWidth={2}
      />
      <circle cx={209} cy={242} r={6} fill={RUST} stroke={RUST_DARK} strokeWidth={2} />
      <path
        d="M168 250 L175 218 Q178 205 180 205 Q182 205 185 218 L192 250 Z"
        fill={CARD}
        stroke={GOLD}
        strokeWidth={2}
      />
      <text x={180} y={320} textAnchor="middle" fontFamily={SERIF} fontSize={16} fontWeight={700} fill={INK}>
        {nodes[2].label}
      </text>
      <text x={180} y={337} textAnchor="middle" fontFamily={SANS} fontSize={12} fill={INK_SOFT}>
        {nodes[2].sub}
      </text>
    </svg>
  )
}

/** Egypt 1-1: the yearly cycle — flood, soil, planting, harvest, cities — and round again. */
function NileFloodCycle() {
  const nodes = DIAGRAM_NODES['nile-flood-cycle']
  const pillY = [8, 74, 140, 206, 272]
  return (
    <svg
      viewBox="0 0 360 328"
      role="img"
      aria-label="The Nile flood cycle: summer flood, rich dark soil, farmers plant, reliable harvests, cities armies and builders — and every summer the flood comes again."
      className="w-full"
    >
      <ArrowMarker id="flood-arrow" />
      {/* The cycle returns: a line up the left edge, back to the first pill. */}
      <line x1={22} y1={295} x2={22} y2={31} stroke={RUST} strokeWidth={2} markerEnd="url(#flood-arrow)" />
      <line x1={22} y1={295} x2={48} y2={295} stroke={RUST} strokeWidth={2} />
      <line x1={22} y1={31} x2={48} y2={31} stroke={RUST} strokeWidth={2} />
      <text
        transform="rotate(-90 22 163)"
        x={22}
        y={163}
        textAnchor="middle"
        fontFamily={SANS}
        fontSize={11}
        fontStyle="italic"
        fill={RUST}
      >
        every summer
      </text>
      {pillY.slice(0, 4).map((y, i) => (
        <line
          key={i}
          x1={198}
          y1={y + 46}
          x2={198}
          y2={pillY[i + 1]}
          stroke={RUST}
          strokeWidth={2.5}
          markerEnd="url(#flood-arrow)"
        />
      ))}
      {nodes.map((node, i) => (
        <g key={node.label}>
          <rect x={48} y={pillY[i]} width={300} height={46} rx={12} fill={CARD} stroke={GOLD} strokeWidth={1.5} />
          <text
            x={198}
            y={pillY[i] + 19}
            textAnchor="middle"
            fontFamily={SERIF}
            fontSize={15}
            fontWeight={700}
            fill={INK}
          >
            {node.label}
          </text>
          {node.sub ? (
            <text
              x={198}
              y={pillY[i] + 36}
              textAnchor="middle"
              fontFamily={SANS}
              fontSize={11.5}
              fill={INK_SOFT}
            >
              {node.sub}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  )
}

export default function Diagram({ diagramId }: { diagramId: DiagramId }) {
  switch (diagramId) {
    case 'republic-structure':
      return <RepublicStructure />
    case 'double-crown':
      return <DoubleCrown />
    case 'nile-flood-cycle':
      return <NileFloodCycle />
  }
}
