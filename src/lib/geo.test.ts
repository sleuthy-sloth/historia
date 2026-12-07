// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { geometryPath, parseCountries } from './geo'

describe('geometryPath', () => {
  it('projects longitude and latitude into the 360 x 180 box and closes the ring', () => {
    const d = geometryPath({
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 0],
        ],
      ],
    })
    expect(d).toBe('M180 90L190 90L190 80L180 90Z')
  })

  it('starts a new subpath when a ring crosses the date line instead of drawing across the map', () => {
    const d = geometryPath({
      type: 'Polygon',
      coordinates: [
        [
          [170, 0],
          [-170, 0],
          [-170, 10],
        ],
      ],
    })
    expect(d).toBe('M350 90M10 90L10 80Z')
  })

  it('joins every polygon of a multipolygon', () => {
    const d = geometryPath({
      type: 'MultiPolygon',
      coordinates: [
        [[[0, 0], [1, 0], [1, 1]]],
        [[[0, 0], [1, 0], [1, 1]]],
      ],
    })
    expect(d.match(/M/g)).toHaveLength(2)
  })
})

describe('parseCountries', () => {
  it('keeps named features with a shape and skips the rest', () => {
    const countries = parseCountries({
      features: [
        {
          properties: { NAME: 'Egypt' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
              ],
            ],
          },
        },
        { properties: {}, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1]]] } },
        { properties: { NAME: 'Sea' }, geometry: null },
      ],
    })
    expect(countries.map((c) => c.name)).toEqual(['Egypt'])
    expect(countries[0].d.startsWith('M')).toBe(true)
  })

  it('returns nothing for a document without features', () => {
    expect(parseCountries({})).toEqual([])
  })
})
