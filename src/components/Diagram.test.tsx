// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import Diagram, { DIAGRAM_NODES } from './Diagram'
import type { DiagramId } from '../lib/types'

const IDS: DiagramId[] = ['republic-structure', 'double-crown', 'nile-flood-cycle']

describe('Diagram', () => {
  it('defines labels for exactly the three diagrams', () => {
    expect(Object.keys(DIAGRAM_NODES).sort()).toEqual([...IDS].sort())
    for (const id of IDS) {
      expect(DIAGRAM_NODES[id].length).toBeGreaterThanOrEqual(3)
      for (const node of DIAGRAM_NODES[id]) {
        expect(node.label.trim().length).toBeGreaterThan(0)
        if (node.sub) expect(node.sub.trim().length).toBeGreaterThan(0)
        if (node.sub2) expect(node.sub2.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('renders every label of every diagram as readable SVG text', () => {
    for (const id of IDS) {
      const html = renderToStaticMarkup(<Diagram diagramId={id} />)
      expect(html).toContain('<svg')
      for (const node of DIAGRAM_NODES[id]) {
        expect(html).toContain(node.label)
        if (node.sub) expect(html).toContain(node.sub)
        if (node.sub2) expect(html).toContain(node.sub2)
      }
    }
  })

  it('renders the republic as three stacked boxes, consuls on top', () => {
    const html = renderToStaticMarkup(<Diagram diagramId="republic-structure" />)
    expect(html.indexOf('Two consuls')).toBeLessThan(html.indexOf('The Senate'))
    expect(html.indexOf('The Senate')).toBeLessThan(html.indexOf('Citizens'))
    expect(html).toContain('veto')
  })

  it('renders the double crown from a white crown and a red crown', () => {
    const html = renderToStaticMarkup(<Diagram diagramId="double-crown" />)
    expect(html.indexOf('White crown')).toBeLessThan(html.indexOf('One double crown'))
    expect(html.indexOf('Red crown')).toBeLessThan(html.indexOf('One double crown'))
    expect(html).toContain('Upper Egypt')
    expect(html).toContain('Lower Egypt')
  })

  it('renders the flood as a five-step cycle that returns every summer', () => {
    const html = renderToStaticMarkup(<Diagram diagramId="nile-flood-cycle" />)
    const labels = DIAGRAM_NODES['nile-flood-cycle'].map((n) => n.label)
    expect(labels).toEqual([
      'Summer flood',
      'Rich dark soil',
      'Farmers plant',
      'Reliable harvests',
      'Cities, armies, builders',
    ])
    let last = -1
    for (const label of labels) {
      const at = html.indexOf(label)
      expect(at).toBeGreaterThan(last)
      last = at
    }
    expect(html).toContain('every summer')
  })
})
