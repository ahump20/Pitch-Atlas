import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { AuditRow, AuditSnapshot, ClaimKind, Verdict } from '../../data/name-audit/audit'
import { tallies } from '../../data/name-audit/audit'
import { EVIDENCE_META, KIND_META, SCORED_KINDS, VERDICT_META, type EvidenceKey } from '../../data/name-audit'
import { ConfidenceLabel } from '../provenance/ConfidenceLabel'
import { SourceBadge } from '../provenance/SourceBadge'

/*
  The audit's two working surfaces, sharing one filter: the evidence bars (one
  row per kind of claim, one segment per verdict) and the claim ledger. Press a
  segment and the ledger narrows to it. Every number is recomputed from the
  snapshot's rows, so the bars and the ledger can never disagree.
*/

type KindFilter = ClaimKind | 'all'
type VerdictFilter = Verdict | 'all'

const PAGE = 24

export function AuditBars({
  snapshot,
  active,
  onPick,
}: {
  snapshot: AuditSnapshot
  active: { kind: KindFilter; verdict: VerdictFilter }
  onPick: (kind: ClaimKind, verdict: Verdict) => void
}) {
  const rows = tallies(snapshot.rows)
  return (
    <ul className="flex flex-col gap-8">
      {rows.map((t) => (
        <li key={t.kind} className="grid gap-3 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center md:gap-8">
          <h3 className="font-serif text-2xl leading-tight text-ink">{KIND_META[t.kind].label}</h3>
          <div>
            <div className="flex h-11 w-full overflow-hidden border border-ink/20" role="group" aria-label={`${KIND_META[t.kind].label}: ${t.total} claims`}>
              {(['holds', 'described', 'open'] as const).map((v) => {
                const n = t[v]
                if (!n) return null
                const pressed = active.kind === t.kind && active.verdict === v
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => onPick(t.kind, v)}
                    style={{ flexGrow: n, flexBasis: 0 }}
                    className={`audit-seg audit-seg-${v} min-w-[2.75rem] border-r border-ink/20 px-2 text-left font-mono text-sm tabular-nums last:border-r-0 ${pressed ? 'is-pressed' : ''}`}
                    title={`${VERDICT_META[v].label}: ${n} of ${t.total}`}
                  >
                    {n}
                  </button>
                )
              })}
            </div>
            <p className="mono-label mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <span>{t.total} claims</span>
              {(['grip', 'account', 'measured'] as const).map((e) => (
                <span key={e}>
                  {EVIDENCE_META[e]} {t.evidence[e]}
                </span>
              ))}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function VerdictKey() {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2">
      {(['holds', 'described', 'open'] as const).map((v) => (
        <li key={v} className="mono-label inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`audit-swatch audit-seg-${v}`} />
          {VERDICT_META[v].label}
        </li>
      ))}
    </ul>
  )
}

export function VerdictMark({ verdict }: { verdict: Verdict }) {
  const meta = VERDICT_META[verdict]
  return (
    <span className={`mono-label inline-flex items-center gap-1.5 ${meta.tone}`}>
      <span aria-hidden="true">{meta.glyph}</span>
      {meta.label}
    </span>
  )
}

export function EvidenceMarks({ evidence }: { evidence: AuditRow['evidence'] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Evidence">
      {(Object.keys(EVIDENCE_META) as EvidenceKey[]).map((k) => (
        <li
          key={k}
          className={`audit-chip font-mono text-[0.6875rem] ${evidence[k] ? 'is-on' : ''}`}
          aria-label={`${EVIDENCE_META[k]}: ${evidence[k] ? 'yes' : 'no'}`}
        >
          {EVIDENCE_META[k]}
        </li>
      ))}
    </ul>
  )
}

export function ClaimRow({ row, snapshot, showEntry = true }: { row: AuditRow; snapshot: AuditSnapshot; showEntry?: boolean }) {
  const entry = snapshot.entries[row.entry]
  const source = row.source ? snapshot.sources[row.source] : undefined
  return (
    <article className="grid gap-x-8 gap-y-3 border-t border-ink/15 py-5 md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,15rem)]">
      <div className="min-w-0">
        {showEntry ? (
          <Link to={entry.href} viewTransition className="font-serif text-lg leading-snug text-ink underline decoration-ink-3/40 decoration-1 underline-offset-2 hover:decoration-seam">
            {entry.name}
          </Link>
        ) : null}
        <p className="mono-label mt-1">{row.field}{row.pitcher && !entry.name.includes(row.pitcher) ? `, ${row.pitcher}` : ''}</p>
      </div>
      <div className="min-w-0">
        <p className="max-w-[62ch] text-[0.95rem] leading-relaxed text-ink-2">
          {row.approximate ? <span className="mono-label mr-2 align-middle">approx</span> : null}
          {row.text}
        </p>
        {row.note ? <p className="mt-2 max-w-[62ch] text-sm leading-snug text-ink-3">{row.note}</p> : null}
        {row.disagreement ? (
          <p className="mt-2 max-w-[62ch] border-l-2 border-seam pl-3 text-sm leading-snug text-ink">{row.disagreement}</p>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-2">
        {row.verdict !== 'context' ? <VerdictMark verdict={row.verdict} /> : null}
        <EvidenceMarks evidence={row.evidence} />
        <ConfidenceLabel confidence={row.confidence} />
        {source && row.source ? <SourceBadge source={{ id: row.source, ...source }} /> : null}
      </div>
    </article>
  )
}

const KIND_FILTERS: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...SCORED_KINDS.map((k) => ({ value: k as KindFilter, label: KIND_META[k].label })),
  { value: 'context', label: 'Context' },
]

const VERDICT_FILTERS: { value: VerdictFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'holds', label: 'Holds' },
  { value: 'described', label: 'Described' },
  { value: 'open', label: 'Open' },
]

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mono-label mb-2">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className="audit-filter min-h-11 px-3 font-mono text-xs"
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function AuditExplorer({ snapshot, between }: { snapshot: AuditSnapshot; between?: ReactNode }) {
  const [kind, setKind] = useState<KindFilter>('all')
  const [verdict, setVerdict] = useState<VerdictFilter>('all')
  const [split, setSplit] = useState(false)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return snapshot.rows.filter((r) => {
      if (kind === 'all' ? r.kind === 'context' && !split : r.kind !== kind) return false
      if (verdict !== 'all' && r.verdict !== verdict) return false
      if (split && !r.disagreement) return false
      if (!q) return true
      const entry = snapshot.entries[r.entry]
      const hay = `${entry.name} ${entry.names.join(' ')} ${r.pitcher ?? ''} ${r.text} ${r.field}`.toLowerCase()
      return hay.includes(q)
    })
  }, [snapshot, kind, verdict, split, query])

  const pick = (k: ClaimKind, v: Verdict) => {
    setKind(k)
    setVerdict(v)
    setQuery('')
    setSplit(false)
    setShown(PAGE)
    document.getElementById('ledger')?.scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <section className="mt-20">
        <h2 className="rfx-skick mb-4">What the evidence carries</h2>
        <div className="mb-8"><VerdictKey /></div>
        <AuditBars snapshot={snapshot} active={{ kind, verdict }} onPick={pick} />
      </section>

      {between}

      <section id="ledger" className="mt-24 scroll-mt-24">
        <h2 className="rfx-skick mb-6">The ledger</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <Segmented label="Claim" options={KIND_FILTERS} value={kind} onChange={(v) => { setKind(v); setShown(PAGE) }} />
          <Segmented label="Verdict" options={VERDICT_FILTERS} value={verdict} onChange={(v) => { setVerdict(v); setShown(PAGE) }} />
        </div>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="mono-label">Search names and pitchers</span>
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }}
              className="audit-input min-h-11 w-full px-3 font-mono text-sm"
            />
          </label>
          <button type="button" aria-pressed={split} onClick={() => { setSplit((s) => !s); setShown(PAGE) }} className="audit-filter min-h-11 px-3 font-mono text-xs">
            Sources disagree
          </button>
        </div>
        <p className="mono-label mt-6" role="status">
          {filtered.length} {filtered.length === 1 ? 'claim' : 'claims'}
        </p>
        <div className="mt-2">
          {filtered.slice(0, shown).map((r) => (
            <ClaimRow key={r.path} row={r} snapshot={snapshot} />
          ))}
        </div>
        {shown < filtered.length ? (
          <button type="button" onClick={() => setShown((s) => s + PAGE)} className="audit-filter mt-6 min-h-11 px-4 font-mono text-xs">
            Show {Math.min(PAGE, filtered.length - shown)} more
          </button>
        ) : null}
      </section>
    </>
  )
}
