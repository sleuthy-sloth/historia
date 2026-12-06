import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { packSchema, type Pack } from './packSchema.ts'

/**
 * Pack loading: read pack folders from disk, validate them, and keep them
 * fresh. A pack is a folder packs/<pack-id>/ with a pack.json and an
 * images/ folder. Folders starting with "_" (e.g. _template) are skipped
 * — they are authoring aids, not civilizations.
 *
 * Loading is forgiving by design: one broken pack is skipped and reported,
 * never takes down the server or the other packs. The validator CLI
 * (tools/validate-pack.ts) is the strict path authors use before submitting.
 */

export interface PackLoadError {
  dir: string
  errors: string[]
}

export interface LoadedPacks {
  packs: Pack[]
  errors: PackLoadError[]
}

/** Check the IDs inside one parsed pack are unique where they must be. */
export function checkPackIdUniqueness(pack: Pack): string[] {
  const errors: string[] = []
  const seen = (label: string, ids: string[]) => {
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i)
    for (const dupe of [...new Set(dupes)]) {
      errors.push(`duplicate ${label} id: ${dupe}`)
    }
  }
  seen('era', pack.eras.map((e) => e.id))
  const lessonIds = pack.eras.flatMap((e) => e.lessons.map((l) => l.id))
  seen('lesson', lessonIds)
  const stepIds = pack.eras.flatMap((e) => e.lessons.flatMap((l) => l.steps.map((s) => s.id)))
  seen('step', stepIds)
  const conceptIds = pack.eras.flatMap((e) => e.lessons.flatMap((l) => l.concepts.map((c) => c.id)))
  seen('concept', conceptIds)
  return errors
}

/**
 * Validate one pack folder. Returns the parsed pack on success, or the
 * list of human-readable errors on failure. Used by the loader and by
 * the validate-pack CLI, so both agree on what "valid" means.
 */
export function validatePackDir(dir: string): { pack: Pack | null; errors: string[] } {
  const errors: string[] = []
  const packJsonPath = join(dir, 'pack.json')
  if (!existsSync(packJsonPath)) {
    return { pack: null, errors: [`missing pack.json in ${dir}`] }
  }

  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(packJsonPath, 'utf8'))
  } catch (err) {
    return { pack: null, errors: [`pack.json is not valid JSON: ${(err as Error).message}`] }
  }

  const parsed = packSchema.safeParse(raw)
  if (!parsed.success) {
    errors.push(
      ...parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`),
    )
  }
  const pack = parsed.success ? parsed.data : null

  // The checks below run on the raw document too, so a pack with several
  // problems reports all of them at once instead of one at a time.
  const rawObj = (raw ?? {}) as Record<string, unknown>
  const folderName = dir.split('/').filter(Boolean).pop() ?? ''

  // The folder name is the pack's address: it must match the id inside.
  // Template folders (starting with "_") are exempt — they are copied
  // and renamed by the author, so their id is a placeholder by design.
  if (
    !folderName.startsWith('_') &&
    typeof rawObj.id === 'string' &&
    rawObj.id !== folderName
  ) {
    errors.push(`pack id "${rawObj.id}" does not match folder name "${folderName}"`)
  }

  // Every local image the pack references must exist on disk.
  const localImages: string[] = []
  if (typeof rawObj.heroImage === 'string') localImages.push(rawObj.heroImage)
  const rawMascot = rawObj.mascot as Record<string, unknown> | undefined
  if (rawMascot && typeof rawMascot.image === 'string') localImages.push(rawMascot.image)
  for (const rel of localImages) {
    if (!existsSync(join(dir, rel))) {
      errors.push(`referenced image is missing on disk: ${rel}`)
    }
  }

  // ID uniqueness — checked on the parsed pack when valid, else on the
  // raw document defensively (only where the shape is present).
  if (pack) {
    errors.push(...checkPackIdUniqueness(pack))
  } else if (Array.isArray(rawObj.eras)) {
    const collect = (key: string): string[] => {
      const ids: string[] = []
      for (const era of rawObj.eras as Record<string, unknown>[]) {
        if (!era || typeof era !== 'object') continue
        if (key === 'era' && typeof era.id === 'string') ids.push(era.id)
        if (Array.isArray(era.lessons)) {
          for (const lesson of era.lessons as Record<string, unknown>[]) {
            if (!lesson || typeof lesson !== 'object') continue
            if (key === 'lesson' && typeof lesson.id === 'string') ids.push(lesson.id)
            if (Array.isArray(lesson.steps)) {
              for (const step of lesson.steps as Record<string, unknown>[]) {
                if (step && typeof step === 'object' && key === 'step' && typeof step.id === 'string') ids.push(step.id)
              }
            }
            if (Array.isArray(lesson.concepts)) {
              for (const concept of lesson.concepts as Record<string, unknown>[]) {
                if (concept && typeof concept === 'object' && key === 'concept' && typeof concept.id === 'string') ids.push(concept.id)
              }
            }
          }
        }
      }
      return ids
    }
    for (const key of ['era', 'lesson', 'step', 'concept'] as const) {
      const ids = collect(key)
      const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
      for (const dupe of dupes) errors.push(`duplicate ${key} id: ${dupe}`)
    }
  }

  if (errors.length > 0) return { pack: null, errors }
  // errors is empty, so the schema parse must have succeeded.
  return { pack: pack as Pack, errors: [] }
}

/** Read every pack folder under `packsDir` (skipping "_"-prefixed ones). */
export function loadPacksFromDir(packsDir: string): LoadedPacks {
  const packs: Pack[] = []
  const errors: PackLoadError[] = []
  if (!existsSync(packsDir)) return { packs, errors }

  for (const entry of readdirSync(packsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue
    const dir = join(packsDir, entry.name)
    const { pack, errors: packErrors } = validatePackDir(dir)
    if (pack) packs.push(pack)
    else errors.push({ dir: entry.name, errors: packErrors })
  }

  packs.sort((a, b) => a.name.localeCompare(b.name))
  return { packs, errors }
}

/**
 * A pack store that reloads from disk whenever the packs directory
 * changes, so authors can drop a new pack folder in and see it without
 * restarting the server. Each load is cheap (a directory stat) and a
 * broken pack never replaces the last good set.
 */
export class PackStore {
  private packsDir: string
  private lastMtimeMs = 0
  private cached: LoadedPacks = { packs: [], errors: [] }

  constructor(packsDir: string) {
    this.packsDir = packsDir
    this.reload(true)
  }

  private reload(force = false): void {
    let mtimeMs = 0
    try {
      mtimeMs = statSync(this.packsDir).mtimeMs
    } catch {
      // Packs directory missing entirely: empty store, no crash.
      this.cached = { packs: [], errors: [] }
      this.lastMtimeMs = 0
      return
    }
    if (!force && mtimeMs === this.lastMtimeMs) return
    this.lastMtimeMs = mtimeMs
    const next = loadPacksFromDir(this.packsDir)
    // Only replace the cache when at least the load itself ran; a broken
    // pack is reported in `errors` while the good packs still load.
    this.cached = next
  }

  /** All currently valid packs (reloads from disk first if it changed). */
  all(): Pack[] {
    this.reload()
    return this.cached.packs
  }

  /** Packs that failed to load, with reasons. */
  loadErrors(): PackLoadError[] {
    this.reload()
    return this.cached.errors
  }

  get(id: string): Pack | undefined {
    return this.all().find((p) => p.id === id)
  }
}
