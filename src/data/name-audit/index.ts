import type { AuditSnapshot, ClaimKind, Verdict } from './audit'
import snapshotJson from './snapshot-2026-12-18.json'

/*
  The published pitch-name audit: one dated snapshot, frozen. The page reads
  this file, never the live archive, so the numbers on it describe exactly the
  archive the audit read. A new snapshot is a new file (npm run audit:names).
*/
export const NAME_AUDIT = snapshotJson as unknown as AuditSnapshot

export type ScoredKind = Exclude<ClaimKind, 'context'>

export const KIND_META: Record<ClaimKind, { label: string; needs: string }> = {
  grip: { label: 'The grip', needs: 'A documented grip or release' },
  movement: { label: 'The movement', needs: 'Movement measured on the pitch it describes' },
  attribution: { label: 'Who threw it', needs: 'The pitcher\u2019s account, or that pitcher\u2019s measurement' },
  naming: { label: 'What a name means', needs: 'The source of record, or the pitcher\u2019s own usage' },
  context: { label: 'Context', needs: 'Biography, records, and seam geometry, kept but not scored' },
}

export const VERDICT_META: Record<Verdict, { label: string; glyph: string; tone: string }> = {
  holds: { label: 'Holds', glyph: '\u25CF', tone: 'text-[color:var(--color-ok-bright)]' },
  described: { label: 'Described', glyph: '\u25D0', tone: 'text-[color:var(--color-amber-bright)]' },
  open: { label: 'Open', glyph: '\u25CB', tone: 'text-[color:var(--color-tier-unverified)]' },
  context: { label: 'Context', glyph: '\u00B7', tone: 'text-ink-3' },
}

export const EVIDENCE_META = {
  grip: 'Grip on file',
  account: 'Pitcher or coach',
  measured: 'Measured',
} as const

export type EvidenceKey = keyof typeof EVIDENCE_META

export const SCORED_KINDS: ScoredKind[] = ['grip', 'movement', 'attribution', 'naming']

/** The two cases the abstract named, as entry keys into the snapshot. */
export const CASES = [
  { key: 'rep:running-fastball', title: 'Running fastball', also: ['rep:two-seam-fastball', 'rep:sinker'] },
  { key: 'craft:gyroball', title: 'Gyroball', also: ['rep:gyroball'] },
] as const
