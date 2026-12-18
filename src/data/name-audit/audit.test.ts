import { describe, expect, it } from 'vitest'
import { SOURCES } from '../sources'
import { BY_CONTENT, buildAudit, evidenceFor, fieldFor, tallies, verdictFor } from './audit'
import { DISAGREEMENTS, TRACKING_REVIEW } from './review'
import { NAME_AUDIT } from '.'

/*
  The audit's rules, pinned. The point of the study is that a tracking label
  cannot stand in for a grip, a single pitcher's measurement cannot stand in for
  a pitch type, and a speed reading cannot stand in for movement. These tests
  hold the code to those three sentences, then hold the published snapshot to
  its own ledger.
*/

// A calendar day: matches "2026-12-18", rejects "Dec 18, 2026".
// https://regex101.com/?regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24&testString=2026-12-18
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
// A full git commit id: matches "db579014f913d80ff1a66e835b9394fb4a780ef2", rejects "db57901".
// https://regex101.com/?regex=%5E%5B0-9a-f%5D%7B40%7D%24&testString=db57901
const FULL_SHA = /^[0-9a-f]{40}$/

const live = buildAudit({ takenOn: 'test', commit: 'test', committedOn: 'test' })

describe('claim fields', () => {
  it('names every claim the archive carries, with no catch-all', () => {
    expect(live.rows.filter((r) => r.field === 'Other').map((r) => r.path)).toEqual([])
  })

  it('reads a release as part of the grip and a myth note as movement', () => {
    expect(fieldFor('specimen', 'canonical.mechanics').kind).toBe('grip')
    expect(fieldFor('craftsmen', 'legendNote').kind).toBe('movement')
    expect(fieldFor('index', 'relationship').kind).toBe('naming')
  })
})

describe('evidence rules', () => {
  it('never takes a tracking data page as a documented grip', () => {
    expect(evidenceFor('grip', 'official-data', 'savant-webb', undefined).grip).toBe(false)
    expect(evidenceFor('grip', 'reputable-analysis', 'mlb-glossary-sinker', undefined).grip).toBe(true)
  })

  it('counts a pitcher describing their own grip as a documented grip', () => {
    expect(evidenceFor('grip', 'pitcher-own-words', 'austin-grips', undefined)).toMatchObject({ grip: true, account: true })
  })

  it('links one pitcher\u2019s measurement only to claims that name that pitcher', () => {
    expect(evidenceFor('attribution', 'official-data', 'savant-webb', 'Logan Webb').measured).toBe(true)
    expect(evidenceFor('movement', 'official-data', 'savant-webb', undefined).measured).toBe(false)
  })

  it('does not credit a pitch-type claim with one pitcher\'s measurement', () => {
    expect(evidenceFor('movement', 'official-data', 'savant-kershaw', undefined).measured).toBe(false)
  })

  it('reads the claim, not its note, when matching a pitcher', () => {
    const row = live.rows.find((r) => r.path === 'rep:dead-fish-changeup.movement')
    expect(row?.evidence.measured).toBe(false)
    expect(row?.verdict).not.toBe('holds')
  })

  it('matches a measurement to the claim\'s own pitcher, not a pitcher it mentions', () => {
    expect(evidenceFor('attribution', 'official-data', 'savant-webb', 'Clay Holmes').measured).toBe(false)
  })

  it('files a grip-list sentence by what it says, not where it sits', () => {
    const kindOf = (path: string) => live.rows.find((r) => r.path === path)?.kind
    expect(kindOf('pitch:eephus.canonical.gripDetails[1]')).toBe('movement')
    expect(kindOf('pitch:eephus.canonical.gripDetails[2]')).toBe('naming')
    expect(kindOf('pitch:cutter.canonical.gripDetails[2]')).toBe('context')
    for (const path of Object.keys(BY_CONTENT)) expect(kindOf(path), path).toBeDefined()
  })

  it('keeps the archive\'s approximate mark', () => {
    expect(live.rows.some((r) => r.approximate)).toBe(true)
  })

  it('links a measured population to a claim about the pitch type', () => {
    expect(evidenceFor('movement', 'reputable-analysis', 'savant-slider-movement', undefined).measured).toBe(true)
  })

  it('does not count speed or spin alone as measured movement', () => {
    expect(evidenceFor('attribution', 'official-data', 'miller-mlb', 'Mason Miller').measured).toBe(false)
  })

  it('never credits a relayed or unverified claim with a measurement', () => {
    expect(evidenceFor('attribution', 'secondhand-attributed', 'gyro-sabr-brj', 'Daisuke Matsuzaka').measured).toBe(false)
  })
})

describe('verdicts', () => {
  const none = { grip: false, account: false, measured: false }
  it('asks each kind of claim for its own evidence', () => {
    expect(verdictFor('movement', 'official-data', { ...none, account: true })).toBe('described')
    expect(verdictFor('movement', 'reputable-analysis', { ...none, measured: true })).toBe('holds')
    expect(verdictFor('attribution', 'reputable-analysis', none)).toBe('described')
    expect(verdictFor('naming', 'official-data', none)).toBe('holds')
    expect(verdictFor('naming', 'reputable-analysis', none)).toBe('described')
  })

  it('keeps relayed claims and legends open', () => {
    expect(verdictFor('grip', 'secondhand-attributed', none)).toBe('open')
    expect(verdictFor('attribution', 'pitcher-own-words', { ...none, account: true }, 'legend')).toBe('open')
  })

  it('never lets a thinly documented era claim hold on an account alone', () => {
    expect(verdictFor('attribution', 'pitcher-own-words', { ...none, account: true }, 'partial')).toBe('described')
  })
})

describe('the hand-coded review', () => {
  it('cites only sources that exist in the registry', () => {
    const missing = Object.keys(TRACKING_REVIEW).filter((id) => !(id in SOURCES))
    expect(missing).toEqual([])
  })

  it('points every disagreement at a real claim', () => {
    const paths = new Set(live.rows.map((r) => r.path))
    expect(DISAGREEMENTS.filter((d) => !paths.has(d.path)).map((d) => d.path)).toEqual([])
  })

  it('names a pitcher for every page that measures one', () => {
    const unnamed = Object.entries(TRACKING_REVIEW)
      .filter(([, r]) => r.kind === 'pitcher-pitch' && r.pitchers.length === 0)
      .map(([id]) => id)
    expect(unnamed).toEqual([])
  })
})

describe('the published snapshot', () => {
  it('is dated and names the archive commit it read', () => {
    expect(NAME_AUDIT.takenOn).toMatch(ISO_DAY)
    expect(NAME_AUDIT.archive.commit).toMatch(FULL_SHA)
    expect(NAME_AUDIT.archive.committedOn).toMatch(ISO_DAY)
  })

  it('resolves every row to an entry and every cited source', () => {
    const broken = NAME_AUDIT.rows.filter((r) => !NAME_AUDIT.entries[r.entry] || (r.source && !NAME_AUDIT.sources[r.source]))
    expect(broken.map((r) => r.path)).toEqual([])
  })

  it('files each claim once', () => {
    const paths = NAME_AUDIT.rows.map((r) => r.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('tallies every scored claim exactly once', () => {
    const scored = NAME_AUDIT.rows.filter((r) => r.verdict !== 'context').length
    const counted = tallies(NAME_AUDIT.rows).reduce((n, t) => n + t.holds + t.described + t.open, 0)
    expect(counted).toBe(scored)
  })

  it('agrees with the rules as they stand, claim for claim', () => {
    const now = new Map(live.rows.map((r) => [r.path, r]))
    const drift = NAME_AUDIT.rows.filter((r) => {
      const fresh = now.get(r.path)
      return fresh && (fresh.verdict !== r.verdict || JSON.stringify(fresh.evidence) !== JSON.stringify(r.evidence))
    })
    expect(drift.map((r) => r.path)).toEqual([])
  })
})
