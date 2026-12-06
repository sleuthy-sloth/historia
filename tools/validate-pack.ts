#!/usr/bin/env node
/**
 * validate-pack — check a Historia civilization pack before submitting it.
 *
 * Usage:
 *   node tools/validate-pack.ts packs/rome            # one pack
 *   node tools/validate-pack.ts packs/rome packs/egypt
 *   node tools/validate-pack.ts                       # every pack in packs/
 *
 * Exit code 0 when every pack is valid, 1 otherwise. Checks:
 *   - pack.json exists, parses, and matches the pack schema
 *   - pack id matches the folder name
 *   - every referenced image exists on disk
 *   - era / lesson / step / concept ids are unique inside the pack
 */
import { existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { validatePackDir } from '../server/src/packs.ts'

const repoRoot = resolve(import.meta.dirname, '..')
const packsDir = join(repoRoot, 'packs')

function defaultPackDirs(): string[] {
  if (!existsSync(packsDir)) return []
  return readdirSync(packsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => join(packsDir, e.name))
}

const dirs = process.argv.slice(2).map((a) => resolve(a))
const targets = dirs.length > 0 ? dirs : defaultPackDirs()

if (targets.length === 0) {
  console.error('No packs found. Pass a pack folder, e.g. node tools/validate-pack.ts packs/rome')
  process.exit(1)
}

let failed = 0
for (const dir of targets) {
  const { pack, errors } = validatePackDir(dir)
  if (pack) {
    const lessons = pack.eras.reduce((n, e) => n + e.lessons.length, 0)
    console.log(
      `✓ ${pack.id} (v${pack.packVersion}, ${pack.eras.length} eras, ${lessons} lessons) — valid`,
    )
  } else {
    failed += 1
    console.log(`✗ ${dir} — invalid:`)
    for (const err of errors) console.log(`    - ${err}`)
  }
}

if (failed > 0) {
  console.log(`\n${failed} pack(s) failed validation.`)
  process.exit(1)
}
console.log(`\nAll ${targets.length} pack(s) valid.`)
