import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { buildAudit } from './audit'

/*
  Writes a new dated snapshot of the pitch-name audit. Runs only on purpose:
  `npm run audit:names` sets NAME_AUDIT_WRITE. The archive commit is the last
  commit that touched the archive's data, so the snapshot names exactly which
  version of the archive it read.
*/
const WRITE = process.env.NAME_AUDIT_WRITE === '1'

describe.runIf(WRITE)('pitch-name audit snapshot writer', () => {
  it('writes a dated snapshot of the archive', () => {
    const takenOn = process.env.NAME_AUDIT_DATE ?? new Date().toISOString().slice(0, 10)
    const dataPaths = ['src/data/pitches', 'src/data/repertoire', 'src/data/craftsmen', 'src/data/lost-pitches', 'src/data/sources.ts']
    // The snapshot names a commit, so it must read exactly that commit's archive: refuse uncommitted edits.
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ...dataPaths], { encoding: 'utf8' }).trim()
    if (dirty) throw new Error(`Commit the archive changes before taking a snapshot:\n${dirty}`)
    const [commit, committedOn] = execFileSync('git', ['log', '-1', '--format=%H %cs', '--', ...dataPaths], { encoding: 'utf8' })
      .trim()
      .split(' ')
    const snapshot = buildAudit({ takenOn, commit, committedOn })
    expect(snapshot.rows.length).toBeGreaterThan(0)
    const out = path.resolve(process.cwd(), 'src/data/name-audit', `snapshot-${takenOn}.json`)
    writeFileSync(out, `${JSON.stringify(snapshot)}\n`)
  })
})
