/**
 * World-map outlines for map questions. The data is Natural Earth's 110 m
 * admin-0 countries (public domain), shipped as public/geo/world-countries.geojson
 * and fetched once, on first use. The projection is plain equirectangular:
 * longitude and latitude map straight onto a 360 x 180 box, which needs no
 * dependency and is clear enough for a quiz map.
 */

export const MAP_WIDTH = 360
export const MAP_HEIGHT = 180

export interface Country {
  /** The country's NAME in the map data. Map answers must spell it the same way. */
  name: string
  /** SVG path data for its outline, already projected into the map box. */
  d: string
}

type Position = [number, number]
type Geometry =
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] }

interface RawCollection {
  features?: { properties?: { NAME?: unknown }; geometry?: Geometry | null }[]
}

const round = (v: number) => Math.round(v * 100) / 100

/**
 * One closed ring as SVG path data. A jump of more than half the globe
 * (crossing the date line) starts a new subpath, so the outline is not
 * drawn straight across the whole map.
 */
function ringPath(ring: Position[]): string {
  let d = ''
  ring.forEach(([lon, lat], i) => {
    const x = round(lon + 180)
    const y = round(90 - lat)
    const jumped = i > 0 && Math.abs(lon - ring[i - 1][0]) > 180
    d += i === 0 || jumped ? `M${x} ${y}` : `L${x} ${y}`
  })
  return `${d}Z`
}

export function geometryPath(geometry: Geometry): string {
  const polygons: Position[][][] = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.map((rings) => rings.map(ringPath).join('')).join('')
}

/** Keep the features that have both a name and a shape; skip the rest. */
export function parseCountries(collection: RawCollection): Country[] {
  const out: Country[] = []
  for (const feature of collection.features ?? []) {
    const name = feature.properties?.NAME
    if (typeof name !== 'string' || !feature.geometry) continue
    out.push({ name, d: geometryPath(feature.geometry) })
  }
  return out
}

let cache: Promise<Country[]> | null = null

/** Fetch and parse the outlines once. A failed load is retried on the next call. */
export function loadCountries(url: string): Promise<Country[]> {
  if (!cache) {
    cache = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`map data failed to load (${res.status})`)
        return res.json() as Promise<RawCollection>
      })
      .then(parseCountries)
      .catch((err: unknown) => {
        cache = null
        throw err
      })
  }
  return cache
}
