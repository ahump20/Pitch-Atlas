import '../styles/name-audit.css'
import { useSeoMeta } from '@unhead/react'
import { Link } from 'react-router-dom'
import { SITE } from '../config/site'
import { canonicalUrl, contentJsonLd } from '../lib/seo'
import { StructuredData } from '../components/seo/StructuredData'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { StageTierMarker } from '../components/layout/StageTierMarker'
import { asOfDate } from '../lib/format'
import { NAME_AUDIT, CASES } from '../data/name-audit'
import { AuditExplorer, ClaimRow } from '../components/name-audit/AuditExplorer'

/*
  When a pitch name isn't a pitch type: the archive audited against itself.
  The page reads one frozen snapshot (src/data/name-audit), so every count on it
  describes the exact archive commit the audit read. Nothing here is a pitch
  measurement: the numbers are counts of claims, and the claims keep their own
  sources and confidence labels.
*/

const SHORT_SHA = 7

const TITLE = 'When a pitch name isn\u2019t a pitch type'
const DESCRIPTION =
  'Every claim in the Pitch Atlas archive, read for the evidence behind it: a documented grip, a pitcher\u2019s own account, and movement measured on the pitch itself.'

export function NameAuditPage() {
  const snap = NAME_AUDIT
  const scored = snap.rows.filter((r) => r.verdict !== 'context')
  const disagreements = snap.rows.filter((r) => r.disagreement)

  useSeoMeta({
    title: `${TITLE} | ${SITE.siteName}`,
    description: DESCRIPTION,
    ogTitle: `${TITLE} | ${SITE.siteName}`,
    ogDescription: DESCRIPTION,
    ogUrl: canonicalUrl('/name-audit'),
  })

  return (
    <section>
      <StructuredData
        graph={contentJsonLd({
          type: 'CreativeWork',
          url: canonicalUrl('/name-audit'),
          name: TITLE,
          description: DESCRIPTION,
          breadcrumb: [{ name: 'The Atlas', to: '/' }, { name: 'Sources', to: '/sources' }, { name: 'Name audit' }],
        })}
      />
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
        <Breadcrumb trail={[{ label: 'The Atlas', to: '/' }, { label: 'Sources', to: '/sources' }, { label: 'Name audit' }]} />
        <StageTierMarker index="04.1" label="Name audit" as="span" />

        <h1 className="rfx-stitle max-w-[20ch] text-4xl leading-[1.04] md:text-6xl">{TITLE}</h1>
        <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-ink-2">
          A pitch name can mean how the ball is held, how it moves, or what the pitcher meant to throw. This
          audit reads all {scored.length} scored claims in the archive and asks whether each one carries the
          evidence its kind needs.
        </p>
        <dl className="mono-label mt-8 grid max-w-3xl grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-3">
          <div>
            <dt className="opacity-70">Snapshot</dt>
            <dd className="mt-2 leading-normal">{asOfDate(snap.takenOn)}</dd>
          </div>
          <div>
            <dt className="opacity-70">Archive</dt>
            <dd className="mt-2 leading-normal">
              <a
                href={`https://github.com/ahump20/Pitch-Atlas/commit/${snap.archive.commit}`}
                className="underline decoration-ink-3/40 underline-offset-2 hover:decoration-seam"
                rel="noreferrer noopener"
                target="_blank"
              >
                {snap.archive.commit.slice(0, SHORT_SHA)}
              </a>
              , {asOfDate(snap.archive.committedOn)}
            </dd>
          </div>
          <div>
            <dt className="opacity-70">Tracking pages read</dt>
            <dd className="mt-2 leading-normal">{asOfDate(snap.reviewedOn)}</dd>
          </div>
        </dl>

        <AuditExplorer
          snapshot={snap}
          between={
            <>
              <section className="mt-24">
                <h2 className="rfx-skick mb-6">One name, more than one file</h2>
                <div className="grid gap-10 md:grid-cols-2">
                  <ul className="flex flex-col gap-5">
                    {snap.sharedNames.map((n) => (
                      <li key={n.name}>
                        <p className="font-serif text-xl capitalize text-ink">{n.name}</p>
                        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-2">
                          {n.entries.map((e) => (
                            <Link key={e.id} to={e.href} viewTransition className="underline decoration-ink-3/40 underline-offset-2 hover:decoration-seam">
                              {e.name}
                              <span className="mono-label ml-1.5">{e.status}</span>
                            </Link>
                          ))}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <ul className="flex flex-col gap-5">
                    {snap.sharedSpecimens.map((s) => (
                      <li key={s.slug} className="border-l-2 border-ink/20 pl-4">
                        <Link to={`/pitch/${s.slug}`} viewTransition className="font-serif text-xl text-ink underline decoration-ink-3/40 underline-offset-2 hover:decoration-seam">
                          {s.name}
                        </Link>
                        <p className="mt-1 text-sm text-ink-2">
                          Reached from {s.entries.map((e) => e.name).join(' and ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="mt-24">
                <h2 className="rfx-skick mb-6">Two cases</h2>
                <div className="flex flex-col gap-16">
                  {CASES.map((c) => {
                    const keys = [c.key, ...c.also]
                    const rows = snap.rows.filter((r) => keys.includes(r.entry as never) && r.verdict !== 'context')
                    return (
                      <div key={c.key}>
                        <h3 className="font-serif text-3xl text-ink">{c.title}</h3>
                        <div className="mt-4">
                          {rows.map((r) => (
                            <ClaimRow key={r.path} row={r} snapshot={snap} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className="mt-24">
                <h2 className="rfx-skick mb-6">Where the evidence pulls two ways</h2>
                <div>
                  {disagreements.map((r) => (
                    <ClaimRow key={r.path} row={r} snapshot={snap} />
                  ))}
                </div>
              </section>
            </>
          }
        />

        <section className="mt-24 grid gap-10 border-t border-ink/15 pt-10 md:grid-cols-12">
          <h2 className="rfx-skick md:col-span-4">How a claim is read</h2>
          <div className="flex max-w-[64ch] flex-col gap-4 text-sm leading-relaxed text-ink-2 md:col-span-8">
            <p>
              The unit is the claim, not the pitch, so one entry can hold a grip that stands and an attribution
              that doesn&rsquo;t. Each claim keeps the names it sits under, its source, the date that source was
              checked, and its confidence label from the archive.
            </p>
            <p>
              Three kinds of evidence are recorded separately. A documented grip or release, which a tracking page
              alone never supplies. The pitcher&rsquo;s own words or a coach&rsquo;s firsthand report. And movement
              measured on the pitch the claim is about: a named pitcher&rsquo;s claim needs that pitcher&rsquo;s
              measurement, and a claim about a pitch type needs a measured population. Speed or spin alone is not
              movement, and a physics model is not a measurement.
            </p>
            <p>
              A claim <strong className="text-ink">holds</strong> when it has the evidence its kind needs, is{' '}
              <strong className="text-ink">described</strong> when a cited reference states it without that evidence,
              and stays <strong className="text-ink">open</strong> when it is relayed secondhand, unverified, or
              filed as legend. Biography, records, and seam geometry stay in the ledger as context.
            </p>
            <p>
              Every cited page that could carry tracking data was opened and read on the review date. The other
              sources were classed by their publisher and title, not reread. The rules live in{' '}
              <span className="font-mono text-ink">src/data/name-audit</span>, and{' '}
              <span className="font-mono text-ink">npm run audit:names</span> writes a new dated snapshot.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}
