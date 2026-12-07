#!/usr/bin/env node
/**
 * sync-packs — keep the demo's bundled packs in step with packs/.
 *
 * The static demo (GitHub Pages) has no server, so each civilization ships
 * bundled as src/data/civilizations/<id>.json: the pack's pack.json,
 * minified, with the author's key order untouched. Those copies are
 * generated files. This script is the only thing that writes them, so they
 * cannot be hand-edited out of step with the pack.
 *
 * Usage:
 *   npm run sync-packs                        # rewrite every bundled copy
 *   npm run check-packs                       # fail when a copy is stale (CI)
 *   npx tsx tools/sync-packs.ts packs/rome    # one pack
 *
 * Before writing a copy the script checks the pack exactly as
 * tools/validate-pack.ts does, then checks the copy against the app's own
 * schema (src/lib/types.ts): a copy the app would refuse at startup is a
 * bug even when the server validator is happy. A pack that fails is
 * reported and left alone — the demo keeps the last good copy.
 *
 * One translation happens on the way: art paths. A pack names its art
 * relative to itself (`images/hero.webp`, served as
 * /packs/rome/images/hero.webp), while the bundled copy names the same
 * art relative to public/ (`images/civilizations/rome.webp`) because the
 * static demo has no /packs/ route. Without this the demo's heroes and
 * mascots 404. A copy whose art has no file behind it is reported and
 * left alone rather than written broken.
 *
 * A copy that src/lib/content.ts does not import never reaches the demo,
 * so that is an error too. A copy with no pack folder behind it is
 * reported but never deleted: its import has to go as well, and that is a
 * person's edit.
 *
 * `npm run dev`, `npm run build` and `npm test` sync the copies first
 * (npm's predev/prebuild/pretest hooks), so the demo is never built from
 * a stale copy. CI runs `npm run check-packs` before any of those, so the
 * hook can never hide drift.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { validatePackDir } from '../server/src/packs.ts'
import { civilizationSchema } from '../src/lib/types.ts'

const repoRoot = resolve(import.meta.dirname, '..')
const packsDir = join(repoRoot, 'packs')
const copiesDir = join(repoRoot, 'src', 'data', 'civilizations')
const publicDir = join(repoRoot, 'public')
const contentSourcePath = join(repoRoot, 'src', 'lib', 'content.ts')

const check = process.argv.includes('--check')
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const targets = args.length > 0 ? args.map((a) => resolve(a)) : defaultPackDirs()

function defaultPackDirs(): string[] {
  if (!existsSync(packsDir)) return []
  return readdirSync(packsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => join(packsDir, e.name))
}

/**
 * The bundled copy is the pack itself, minified: JSON.stringify keeps the
 * author's key order, so a copy only changes when its pack does. The
 * existing file's trailing newline is preserved, so a sync never rewrites
 * a file just to add or drop one.
 */
function render(doc: unknown, current: string | null): string {
  const line = JSON.stringify(doc)
  const newline = current === null || current.endsWith('\n') ? '\n' : ''
  return line + newline
}

if (targets.length === 0) {
  console.error('No packs found. Pass a pack folder, e.g. npx tsx tools/sync-packs.ts packs/rome')
  process.exit(1)
}

interface PackDoc {
  heroImage?: string
  mascot: { image: string; name: string }
}

/**
 * The demo keeps its art in public/ under fixed names, so the pack's own
 * relative paths ("images/hero.webp") have to be retargeted for the copy.
 * The mascot file is found by the ruler's name — "Alexander the Great"
 * resolves to images/mascots/alexander.webp — which is how you read the
 * folder anyway. A name that matches no file, or more than one, means the
 * art isn't in public/ yet: that is reported, not guessed at, because a
 * copy pointing at a file that isn't there only shows up as a broken
 * image later.
 */
function demoArtPaths(
  doc: PackDoc,
  id: string,
): { heroImage?: string; mascotImage?: string; errors?: string[] } {
  const errors: string[] = []

  const hero = join(publicDir, 'images', 'civilizations', `${id}.webp`)
  if (!existsSync(hero)) errors.push(`no ${hero.replace(`${repoRoot}/`, '')}: add the civilization's hero art`)

  const mascotDir = join(publicDir, 'images', 'mascots')
  const words = new Set(doc.mascot.name.toLowerCase().split(/[^a-z]+/).filter(Boolean))
  const hits = existsSync(mascotDir)
    ? readdirSync(mascotDir).filter((f) => words.has(f.replace(/\.webp$/, '')))
    : []
  if (hits.length !== 1) {
    errors.push(
      hits.length === 0
        ? `no images/mascots/<name>.webp for mascot "${doc.mascot.name}": add its art`
        : `mascot "${doc.mascot.name}" matches several mascot files (${hits.join(', ')}): add art named for it`,
    )
  }

  if (errors.length > 0) return { errors }
  return {
    // Only set what the pack set: an absent heroImage falls back to this same path.
    heroImage: doc.heroImage === undefined ? undefined : `images/civilizations/${id}.webp`,
    mascotImage: `images/mascots/${hits[0]}`,
  }
}

const contentSource = readFileSync(contentSourcePath, 'utf8')
let failed = 0

for (const dir of targets) {
  const id = basename(dir)

  const { pack, errors } = validatePackDir(dir)
  if (!pack) {
    failed += 1
    console.log(`✗ ${id} — invalid, so not copied:`)
    for (const err of errors) console.log(`    - ${err}`)
    continue
  }

  const source: unknown = JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8'))
  const appCheck = civilizationSchema.safeParse(source)
  if (!appCheck.success) {
    failed += 1
    console.log(`✗ ${id} — the app's schema rejects it, so not copied:`)
    for (const iss of appCheck.error.issues) {
      console.log(`    - ${iss.path.join('.')}: ${iss.message}`)
    }
    continue
  }

  if (!contentSource.includes(`data/civilizations/${id}.json`)) {
    failed += 1
    console.log(`✗ ${id} — not registered: add its import and rawPacks entry to src/lib/content.ts`)
    continue
  }

  const paths = demoArtPaths(source as PackDoc, id)
  if (paths.errors) {
    failed += 1
    console.log(`✗ ${id} — the demo's art doesn't cover this pack, so not copied:`)
    for (const err of paths.errors) console.log(`    - ${err}`)
    continue
  }
  // Spread keeps every key in the author's place; only the values change.
  const copy: PackDoc = {
    ...(source as PackDoc),
    ...(paths.heroImage === undefined ? {} : { heroImage: paths.heroImage }),
    mascot: { ...(source as PackDoc).mascot, image: paths.mascotImage! },
  }

  const copyPath = join(copiesDir, `${id}.json`)
  const current = existsSync(copyPath) ? readFileSync(copyPath, 'utf8') : null
  const next = render(copy, current)

  if (current === next) {
    console.log(`✓ ${id} — bundled copy up to date`)
  } else if (check) {
    failed += 1
    console.log(`✗ ${id} — bundled copy is out of date: run npm run sync-packs`)
  } else {
    writeFileSync(copyPath, next)
    console.log(`↑ ${id} — bundled copy updated`)
  }
}

// Only a full run looks for leftovers; a run on one pack leaves the rest alone.
if (args.length === 0 && existsSync(copiesDir)) {
  const packIds = new Set(
    readdirSync(packsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
      .map((e) => e.name),
  )
  for (const file of readdirSync(copiesDir)) {
    if (!file.endsWith('.json')) continue
    const id = file.slice(0, -'.json'.length)
    if (packIds.has(id)) continue
    failed += 1
    console.log(
      `✗ ${file} — bundled copy with no packs/${id} folder: delete it and its entry in src/lib/content.ts`,
    )
  }
}

if (failed > 0) {
  console.log(`\n${failed} problem(s).`)
  process.exit(1)
}
console.log(`\nAll ${targets.length} bundled copy/copies match packs/.`)
