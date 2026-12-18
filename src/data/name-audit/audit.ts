import type { Claim, ClaimConfidence, DocumentationTier } from '../types'
import { PITCHES } from '../pitches'
import { REPERTOIRE } from '../repertoire'
import { CRAFTSMEN } from '../craftsmen'
import { LOST_PITCHES } from '../lost-pitches'
import { DISAGREEMENTS, REVIEWED_ON, TRACKING_REVIEW } from './review'

/*
  The pitch-name audit, as code. The unit is the claim: one filed sentence with
  its own source and confidence. For each claim the audit records the names it
  sits under, where it came from, and three separate kinds of evidence:

    grip      a documented grip or release (a tracking page alone never counts)
    account   the pitcher's own words or a coach's firsthand report
    measured  tracked movement that can be linked to the pitch the claim is about

  Then it asks whether the claim has the evidence its kind needs. A grip claim
  needs a documented grip. A movement claim needs a measurement. A claim that a
  named pitcher threw something needs that pitcher's account or that pitcher's
  measurement. A naming claim needs the source of record or the pitcher's usage.
  Anything short of that is "described"; anything relayed, unverified, or
  filed as legend is "open". Biography, records, and seam geometry are kept in
  the ledger as context and left out of the tallies.
*/

export type ClaimKind = 'grip' | 'movement' | 'attribution' | 'naming' | 'context'
export type Verdict = 'holds' | 'described' | 'open' | 'context'
export type Wing = 'specimen' | 'index' | 'craftsmen' | 'lost'

export interface AuditEntry {
  wing: Wing
  id: string
  name: string
  href: string
  /** The pitch name and every alias the Pitch Index files it under. */
  names: string[]
}

export interface AuditSource {
  label: string
  url: string
  retrievedAt: string
  season?: string
}

export interface AuditRow {
  path: string
  /** Key into AuditSnapshot.entries. */
  entry: string
  field: string
  kind: ClaimKind
  pitcher?: string
  text: string
  confidence: ClaimConfidence
  /** Key into AuditSnapshot.sources. */
  source?: string
  evidence: { grip: boolean; account: boolean; measured: boolean }
  verdict: Verdict
  note?: string
  /** The archive marks the value as rounded, era-dependent, or methodology-bound. */
  approximate?: boolean
  disagreement?: string
}

export interface NameLink {
  name: string
  entries: { id: string; name: string; href: string; status: string }[]
}

export interface AuditSnapshot {
  takenOn: string
  reviewedOn: string
  archive: { commit: string; committedOn: string }
  entries: Record<string, AuditEntry>
  sources: Record<string, AuditSource>
  rows: AuditRow[]
  /** Names (a pitch name or an alias) that the Pitch Index attaches to more than one entry. */
  sharedNames: NameLink[]
  /** Filed specimens that more than one Pitch Index entry resolves to. */
  sharedSpecimens: { slug: string; name: string; entries: { id: string; name: string; status: string }[] }[]
}

const WEAK: ClaimConfidence[] = ['unverified', 'secondhand-attributed']
const ACCOUNT: ClaimConfidence[] = ['pitcher-own-words', 'coach-observed']
const RECORD: ClaimConfidence[] = ['official-data', 'pitcher-own-words', 'coach-observed']

/** Pure tracking data pages: they can measure a pitch, never document a grip. */
function isTrackingDataPage(sourceId: string): boolean {
  return sourceId.startsWith('savant-')
}

interface FieldSpec {
  field: string
  kind: ClaimKind
}

// An array index in a claim path: matches "[3]" in "gripDetails[3]", rejects "[]".
const ARRAY_INDEX = /\[\d+\]/g

/*
  A few sentences sit in a specimen's grip list but are not about the grip: one
  describes the flight, one tells where a name came from, one is about usage.
  They are filed by what they say, so they don't count toward the grip tally.
*/
export const BY_CONTENT: Record<string, FieldSpec> = {
  'pitch:twelve-six.canonical.gripDetails[1]': { field: 'The name', kind: 'naming' },
  'pitch:splitter.canonical.gripDetails[1]': { field: 'Spin', kind: 'movement' },
  'pitch:slider.canonical.gripDetails[2]': { field: 'Spin', kind: 'movement' },
  'pitch:cutter.canonical.gripDetails[2]': { field: 'Usage', kind: 'context' },
  'pitch:eephus.canonical.gripDetails[0]': { field: 'Usage', kind: 'context' },
  'pitch:eephus.canonical.gripDetails[1]': { field: 'Flight', kind: 'movement' },
  'pitch:eephus.canonical.gripDetails[2]': { field: 'Origin of the name', kind: 'naming' },
}

/** Map a claim's path inside its entry to a plain field name and a claim kind. */
export function fieldFor(wing: Wing, innerPath: string, lostKind?: string): FieldSpec {
  const p = innerPath.replace(ARRAY_INDEX, '[]')
  if (wing === 'specimen') {
    if (p === 'canonical.grip') return { field: 'Grip', kind: 'grip' }
    if (p === 'canonical.gripDetails[]') return { field: 'Grip detail', kind: 'grip' }
    if (p === 'canonical.gripModel.provenance') return { field: 'Grip geometry', kind: 'grip' }
    if (p === 'canonical.mechanics') return { field: 'Release', kind: 'grip' }
    if (p === 'canonical.physics.spinAxis') return { field: 'Spin', kind: 'movement' }
    if (p === 'canonical.physics.shape') return { field: 'Shape', kind: 'movement' }
    if (p === 'canonical.physics.teaching') return { field: 'Why it moves', kind: 'movement' }
    if (p === 'canonical.voice') return { field: 'Voice', kind: 'attribution' }
    if (p === 'masterVariants[].distinction') return { field: 'Master\u2019s version', kind: 'attribution' }
    if (p === 'masterVariants[].quote') return { field: 'Master\u2019s words', kind: 'attribution' }
    if (p === 'masterVariants[].accolades[].claim') return { field: 'Accolade', kind: 'context' }
    if (p.startsWith('seam.')) return { field: 'Seam geometry', kind: 'context' }
  }
  if (wing === 'index') {
    if (p === 'grip') return { field: 'Grip', kind: 'grip' }
    if (p === 'movement') return { field: 'Movement', kind: 'movement' }
    if (p === 'relationship') return { field: 'What the name means', kind: 'naming' }
    if (p === 'contextNote') return { field: 'Study note', kind: 'naming' }
  }
  if (wing === 'craftsmen') {
    if (p === 'signature') return { field: 'Signature pitch', kind: 'attribution' }
    if (p === 'quote') return { field: 'In their words', kind: 'attribution' }
    if (p === 'legendNote') return { field: 'Myth against physics', kind: 'movement' }
    if (p === 'mentalEdge') return { field: 'Approach', kind: 'context' }
    if (p === 'record[]') return { field: 'Record', kind: 'context' }
  }
  if (wing === 'lost') {
    if (p === 'what') return { field: lostKind === 'pitcher' ? 'How they threw' : 'What it was', kind: 'attribution' }
    if (p === 'quote') return { field: 'In their words', kind: 'attribution' }
    if (p === 'whyLost') return { field: 'Why it was lost', kind: 'context' }
    if (p === 'record[].claim') return { field: 'Record', kind: 'context' }
  }
  return { field: 'Other', kind: 'context' }
}

/** A whole-word, case-blind surname match: "Webb" matches "Logan Webb", not "Webber". */
function surnameIn(haystack: string, surname: string): boolean {
  return new RegExp(`\\b${surname}\\b`, 'i').test(haystack)
}

export interface Evidence {
  grip: boolean
  account: boolean
  measured: boolean
}

/** The three evidence flags for one claim. */
export function evidenceFor(
  kind: ClaimKind,
  confidence: ClaimConfidence,
  sourceId: string | undefined,
  pitcher: string | undefined,
): Evidence {
  const weak = WEAK.includes(confidence) || !sourceId
  const account = ACCOUNT.includes(confidence)
  const grip = kind === 'grip' && (account || (!weak && !isTrackingDataPage(sourceId!)))

  let measured = false
  const review = sourceId ? TRACKING_REVIEW[sourceId] : undefined
  if (review && review.movement && !weak) {
    // A measurement speaks for the claim's own pitcher only, never for a pitcher the text happens to mention.
    // A claim about the pitch type itself needs a measured population.
    const named = !!pitcher && review.pitchers.some((s) => surnameIn(pitcher, s))
    measured = review.kind === 'pitch-population' ? !pitcher || named : review.kind === 'pitcher-pitch' && named
  }
  return { grip, account, measured }
}

/** Whether a claim has the evidence its kind needs. */
export function verdictFor(
  kind: ClaimKind,
  confidence: ClaimConfidence,
  evidence: Evidence,
  tier?: DocumentationTier,
): Verdict {
  if (kind === 'context') return 'context'
  const weak = WEAK.includes(confidence)
  if (tier === 'legend') return 'open'
  switch (kind) {
    case 'grip':
      if (evidence.grip) return 'holds'
      return weak ? 'open' : 'described'
    case 'movement':
      if (evidence.measured) return 'holds'
      return weak ? 'open' : 'described'
    case 'attribution':
      if (weak) return 'open'
      if (tier !== 'partial' && (evidence.account || evidence.measured)) return 'holds'
      return 'described'
    case 'naming':
      if (weak) return 'open'
      return RECORD.includes(confidence) ? 'holds' : 'described'
  }
}

interface Found {
  path: string
  claim: Claim<unknown>
  masterIndex?: number
}

function walk(node: unknown, path: string, out: Found[]) {
  if (Array.isArray(node)) {
    node.forEach((n, i) => walk(n, `${path}[${i}]`, out))
    return
  }
  if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>
    if ('confidence' in o && 'value' in o) {
      out.push({ path, claim: o as unknown as Claim<unknown> })
      return
    }
    for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k, out)
  }
}

// Dashes of any width: matches the hyphen in "two-seam" and the en dash in "12–6", rejects "two seam".
const DASHES = /[\u2010-\u2015-]+/g
// Runs of whitespace: matches the double space in "two  seam", rejects "twoseam".
const SPACES = /\s+/g
const normalize = (name: string) => name.trim().toLowerCase().replace(DASHES, ' ').replace(SPACES, ' ')

const disagreementByPath = new Map(DISAGREEMENTS.map((d) => [d.path, d.between]))

// A master-variant claim path: matches "masterVariants[2].distinction" (captures 2), rejects "canonical.grip".
const MASTER_PATH = /^masterVariants\[(\d+)\]/
// A possessive tail on a lost-pitch title: matches "'s Curveball" in "Hilton Smith's Curveball", rejects "Leon Day".
const POSSESSIVE_TAIL = /[\u2019']s\b.*$/

export function buildAudit(meta: { takenOn: string; commit: string; committedOn: string }): AuditSnapshot {
  const rows: AuditRow[] = []
  const entries: Record<string, AuditEntry> = {}
  const sources: Record<string, AuditSource> = {}

  const indexNamesForSpecimen = (slug: string) =>
    REPERTOIRE.filter((e) => e.filedSlug === slug).flatMap((e) => [e.name, ...(e.aka ?? [])])

  const push = (
    wing: Wing,
    entryId: string,
    entryName: string,
    href: string,
    names: string[],
    entry: unknown,
    opts: { pitcherAt?: (innerPath: string) => string | undefined; lostKind?: string; tier?: DocumentationTier } = {},
  ) => {
    const found: Found[] = []
    walk(entry, '', found)
    const key = `${wingPrefix[wing]}:${entryId}`
    entries[key] = { wing, id: entryId, name: entryName, href, names: [...new Set(names)] }
    for (const f of found) {
      const path = `${key}.${f.path}`
      const { field, kind } = BY_CONTENT[path] ?? fieldFor(wing, f.path, opts.lostKind)
      const pitcher = opts.pitcherAt?.(f.path)
      const c = f.claim
      const text = String(c.value)
      const evidence = evidenceFor(kind, c.confidence, c.source?.id, pitcher)
      if (c.source) {
        sources[c.source.id] = {
          label: c.source.label,
          url: c.source.url,
          retrievedAt: c.source.retrievedAt,
          ...(c.source.season ? { season: c.source.season } : {}),
        }
      }
      rows.push({
        path,
        entry: key,
        field,
        kind,
        ...(pitcher ? { pitcher } : {}),
        text,
        confidence: c.confidence,
        ...(c.source ? { source: c.source.id } : {}),
        evidence,
        verdict: verdictFor(kind, c.confidence, evidence, opts.tier),
        ...(c.note ? { note: c.note } : {}),
        ...(c.approximate ? { approximate: true } : {}),
        ...(disagreementByPath.has(path) ? { disagreement: disagreementByPath.get(path) } : {}),
      })
    }
  }

  for (const p of PITCHES) {
    const masters = p.masterVariants
    push('specimen', p.display.slug, p.canonical.name, `/pitch/${p.display.slug}`, [p.canonical.name, ...indexNamesForSpecimen(p.display.slug)], p, {
      pitcherAt: (inner) => {
        const m = MASTER_PATH.exec(inner)
        return m ? masters[Number(m[1])]?.pitcher : undefined
      },
    })
  }
  for (const e of REPERTOIRE) {
    const href = e.filedSlug ? `/pitch/${e.filedSlug}` : `/repertoire/${e.id}`
    push('index', e.id, e.name, href, [e.name, ...(e.aka ?? [])], { grip: e.grip, movement: e.movement, relationship: e.relationship, contextNote: e.contextNote })
  }
  for (const c of CRAFTSMEN) {
    const person = c.kind === 'craftsman' ? c.name : undefined
    push('craftsmen', c.slug, c.name, `/craftsmen/${c.slug}`, [c.signaturePitch], c, { pitcherAt: () => person })
  }
  for (const l of LOST_PITCHES) {
    const person = l.kind === 'pitcher' ? l.name.replace(POSSESSIVE_TAIL, '') : undefined
    push('lost', l.slug, l.name, `/lost-pitches/${l.slug}`, [l.name], l, { pitcherAt: () => person, lostKind: l.kind, tier: l.tier })
  }

  // One name, more than one entry.
  const byName = new Map<string, NameLink>()
  for (const e of REPERTOIRE) {
    for (const n of [e.name, ...(e.aka ?? [])]) {
      const key = normalize(n)
      const link = byName.get(key) ?? { name: key, entries: [] }
      if (!link.entries.some((x) => x.id === e.id)) {
        link.entries.push({ id: e.id, name: e.name, href: e.filedSlug ? `/pitch/${e.filedSlug}` : `/repertoire/${e.id}`, status: e.status })
      }
      byName.set(key, link)
    }
  }
  const sharedNames = [...byName.values()]
    .filter((l) => l.entries.length > 1)
    .sort((a, b) => b.entries.length - a.entries.length || a.name.localeCompare(b.name))

  const sharedSpecimens = PITCHES.map((p) => ({
    slug: p.display.slug,
    name: p.canonical.name,
    entries: REPERTOIRE.filter((e) => e.filedSlug === p.display.slug).map((e) => ({ id: e.id, name: e.name, status: e.status })),
  })).filter((s) => s.entries.length > 1)

  return {
    takenOn: meta.takenOn,
    reviewedOn: REVIEWED_ON,
    archive: { commit: meta.commit, committedOn: meta.committedOn },
    entries,
    sources,
    rows,
    sharedNames,
    sharedSpecimens,
  }
}

const wingPrefix: Record<Wing, string> = { specimen: 'pitch', index: 'rep', craftsmen: 'craft', lost: 'lost' }

export interface KindTally {
  kind: Exclude<ClaimKind, 'context'>
  total: number
  holds: number
  described: number
  open: number
  evidence: { grip: number; account: number; measured: number }
}

/** Tallies by claim kind, recomputed from the rows so the page can never drift from its own ledger. */
export function tallies(rows: AuditRow[]): KindTally[] {
  const kinds: KindTally['kind'][] = ['grip', 'movement', 'attribution', 'naming']
  return kinds.map((kind) => {
    const rs = rows.filter((r) => r.kind === kind)
    return {
      kind,
      total: rs.length,
      holds: rs.filter((r) => r.verdict === 'holds').length,
      described: rs.filter((r) => r.verdict === 'described').length,
      open: rs.filter((r) => r.verdict === 'open').length,
      evidence: {
        grip: rs.filter((r) => r.evidence.grip).length,
        account: rs.filter((r) => r.evidence.account).length,
        measured: rs.filter((r) => r.evidence.measured).length,
      },
    }
  })
}
