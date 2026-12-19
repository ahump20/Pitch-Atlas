import { useEffect, useRef, useState } from 'react'
import type { ExternalContentItem } from '../../data/media/external'
import { officialEmbedUrl, platformLabel } from '../../data/media/external'
import { usePip } from '../embeds/pipContext'

type LoadState = 'waiting' | 'loading' | 'ready' | 'error'

interface DataSavingNavigator extends Navigator {
  connection?: { saveData?: boolean }
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function trustLabel(item: ExternalContentItem): string {
  if (item.trustLane === 'trusted-mind') return 'Trusted mind'
  if (item.trustLane === 'heritage') return 'Heritage file'
  return 'Community find'
}

function useExplicitEmbed() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [saveData] = useState(
    () => typeof navigator !== 'undefined' && Boolean((navigator as DataSavingNavigator).connection?.saveData),
  )
  const [visible, setVisible] = useState(true)
  const [requested, setRequested] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      setVisible(entries.some(entry => entry.isIntersecting))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  // Consent comes from a button. Removing an offscreen iframe stops playback
  // even for providers without a supported pause message API.
  return { ref, requested, shouldLoad: requested && visible, saveData, load: () => setRequested(true) }
}

export function ExternalMediaCard({ item }: { item: ExternalContentItem }) {
  const provider = platformLabel(item.platform)
  const embedUrl = officialEmbedUrl(item)
  const pip = usePip()
  const [popped, setPopped] = useState(false)
  const [loadState, setLoadState] = useState<LoadState>('waiting')
  const { ref, requested, shouldLoad, saveData, load } = useExplicitEmbed()
  const portrait = item.platform === 'tiktok' || item.platform === 'instagram'
  const inDock = popped || (
    pip.active?.platform === item.platform && pip.active.externalId === item.externalId
  )

  const visibleLoadState = shouldLoad && embedUrl && !inDock && loadState === 'waiting' ? 'loading' : loadState
  // A pulled-down post has nothing to load, so its placeholder must not pretend to
  // be a button: tapping it would do nothing at all.
  const canLoad = Boolean(embedUrl) && item.availability !== 'removed'
  const placeholderFace = (
    <span>
      <img
        src="/brand/seal-128.webp"
        alt=""
        width={48}
        height={48}
        loading="lazy"
        decoding="async"
        className="mx-auto opacity-70"
      />
      <span className="mt-3 block font-mono text-[10px] uppercase tracking-[0.13em] text-bone-2">
        {item.availability === 'removed'
          ? 'Original post unavailable'
          : saveData
            ? `Data saver · load ${provider}`
            : `Load from ${provider}`}
      </span>
    </span>
  )

  useEffect(() => {
    if (visibleLoadState !== 'loading') return
    const timeout = window.setTimeout(() => {
      setLoadState((current) => (current === 'waiting' ? 'error' : current))
    }, 12_000)
    return () => window.clearTimeout(timeout)
  }, [visibleLoadState])

  const popOut = () => {
    setPopped(true)
    pip.open(
      {
        platform: item.platform,
        externalId: item.externalId,
        title: item.title,
        author: item.sourceHandle,
        authorUrl: item.sourceUrl,
        url: item.canonicalUrl,
      },
      () => setPopped(false),
    )
  }

  return (
    <article
      ref={ref}
      className="archive-media-card group flex h-full flex-col overflow-hidden rounded-[18px] border border-bone/14 bg-[linear-gradient(145deg,rgba(255,255,255,0.055),rgba(8,7,6,0.96)_42%)] shadow-[0_24px_60px_-38px_rgba(0,0,0,0.95)]"
      data-external-provider={item.platform}
      data-player-open={requested || inDock ? 'true' : 'false'}
    >
      <header className="flex items-center justify-between gap-3 border-b border-bone/10 px-4 py-3">
        <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-cyan">
          {trustLabel(item)} · {provider}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-bone-2/65">
          {formatDate(item.publishedAt)}
        </span>
      </header>

      <div
        className="archive-media-player relative overflow-hidden border-b border-bone/10 bg-[radial-gradient(circle_at_50%_30%,rgba(95,224,234,0.14),transparent_48%),#050505]"
        style={{ aspectRatio: requested && !inDock ? (portrait ? '9 / 13' : '16 / 10') : undefined }}
      >
        {inDock ? (
          <button
            type="button"
            onClick={() => {
              setPopped(false)
              pip.close()
            }}
            className="absolute inset-0 grid place-items-center px-5 text-center"
          >
            <span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.13em] text-bone-2">
                Playing in the Watch Dock
              </span>
              <span className="mt-2 block font-mono text-[10px] uppercase tracking-[0.13em] text-cyan">
                Return it to this card
              </span>
            </span>
          </button>
        ) : shouldLoad && embedUrl && item.availability !== 'removed' ? (
          <>
            {visibleLoadState === 'loading' ? (
              <div role="status" className="absolute inset-0 grid place-items-center text-center">
                <span className="font-mono text-[10px] uppercase tracking-[0.13em] text-bone-2">
                  Loading from {provider}…
                </span>
              </div>
            ) : null}
            {visibleLoadState !== 'error' ? (
              <iframe
                src={embedUrl}
                title={`${item.title} — ${provider} embed`}
                loading="lazy"
                className={`absolute inset-0 h-full w-full transition-opacity ${visibleLoadState === 'ready' ? 'opacity-100' : 'opacity-0'}`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => setLoadState('ready')}
                onError={() => setLoadState('error')}
              />
            ) : null}
          </>
        ) : canLoad ? (
          <button
            type="button"
            onClick={load}
            className="absolute inset-0 grid place-items-center px-6 text-center"
          >
            {placeholderFace}
          </button>
        ) : (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            {placeholderFace}
          </div>
        )}

        {visibleLoadState === 'error' ? (
          <div role="status" className="absolute inset-0 grid place-items-center px-6 text-center">
            <span className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.12em] text-bone-2">
              The {provider} player did not load. The credited source link still works below.
              <button type="button" className="mt-4 block min-h-11 w-full underline" onClick={() => setLoadState('waiting')}>Retry player</button>
            </span>
          </div>
        ) : null}
      </div>

      <div className="archive-media-story flex flex-1 flex-col px-5 py-5">
        <p className="rfx-athletic text-[clamp(21px,2.6vw,29px)] uppercase leading-[1.02] text-bone">
          {item.title}
        </p>
        <p className="mt-3 text-[14px] leading-relaxed text-bone-2">{item.lede}</p>
        {item.sourceCaption ? (
          <p className="mt-3 line-clamp-3 border-l border-bone/20 pl-3 text-[12px] italic leading-relaxed text-bone-2/75">
            “{item.sourceCaption}”
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          {embedUrl && item.availability !== 'removed' ? (
            <button
              type="button"
              onClick={popOut}
              className="rounded-sm border border-cyan/35 px-3 py-2 any-pointer-coarse:min-h-11 font-mono text-[10px] uppercase tracking-[0.11em] text-cyan transition-colors hover:border-cyan hover:text-bone"
            >
              Watch Dock ↘
            </button>
          ) : null}
          <a
            href={item.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-sm border border-bone/18 px-3 py-2 any-pointer-coarse:min-h-11 font-mono text-[10px] uppercase tracking-[0.11em] text-bone-2 transition-colors hover:border-bone/40 hover:text-bone"
          >
            Original post ↗
          </a>
        </div>
        <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.08em] text-bone-2/55">
          Source:{' '}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-bone">
            {item.sourceName} ({item.sourceHandle})
          </a>
          {embedUrl ? ` · Official ${provider} player` : ''}
        </p>
      </div>
    </article>
  )
}
