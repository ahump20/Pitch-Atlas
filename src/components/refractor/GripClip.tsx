import { useMemo, useState } from 'react'
import type { GripClip as GripClipData } from '../../data/grips'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { AutoplayVideo } from '../media/AutoplayVideo'

/*
  The moving card face: Austin's own grip, looping in the arched window. Only the
  four game-day pitches he actually threw carry a clip, so the motion is a signal,
  not decoration — the situational grips stay still (GripFace) and the reference
  pitches stay schematic (RefractorBall). Muted + autoplay + loop + playsinline so
  it reads like an animated still, never a player video with sound. Honors
  prefers-reduced-motion by swapping to the poster frame, and falls back to the
  poster when the platform refuses autoplay (iOS Low Power Mode) so the window
  never wears the system play-button glyph. The poster covers load and any decode
  failure, so the dark window never breaks. Fills the window via the shared
  .rfx-grip / .rfx-grip-img rules, identical to GripFace.
*/
export type GripClipPlayback = 'loop' | 'once'
export type GripClipSourceOverride = Pick<GripClipData, 'mp4' | 'webm' | 'poster' | 'alt'>

export function GripClip({
  clip,
  priority = false,
  playback = 'loop',
  start,
  sourceOverride,
  mediaClassName = '',
}: {
  clip: GripClipData
  priority?: boolean
  /** Card loops by default; the home hero uses one deliberate reveal and holds. */
  playback?: GripClipPlayback
  /** Route-specific in-point without changing the instructional source record. */
  start?: number
  /** Color-managed/cropped derivative of the same first-party source. */
  sourceOverride?: GripClipSourceOverride
  /** Route-specific framing hook shared by the poster and moving frame. */
  mediaClassName?: string
}) {
  const reduced = useReducedMotion()
  // Two independent fades. The poster is the always-present first layer: the real
  // first frame, painted the instant its bytes arrive so the window is never blank
  // while the heavier clip decodes. It fades up on its own onLoad. The video, when
  // motion is allowed, crossfades ABOVE it once its first frame settles — both
  // layers stacked in the same grid cell (.rfx-grip is display:grid).
  const [posterLoaded, setPosterLoaded] = useState(false)
  const [settled, setSettled] = useState(false)
  // An override swaps the file, so the library clip's in-point does NOT carry over:
  // seeking a 1.2s curated cut to the full clip's 0.8s in-point would burn most of
  // the reveal. An explicit `start` still wins.
  const composedClip = {
    ...clip,
    ...sourceOverride,
    start: start ?? (sourceOverride ? undefined : clip.start),
  }
  // Poster fallback chain: the curated still first, then the library clip's own
  // poster, then the brand seal — so a missing file never leaves a dark window.
  // The warm .rfx-grip stage behind it is the final floor when even the seal
  // fails. The seal is a first-party brand mark, not a photo of a player.
  const posterCandidates = useMemo(
    () => [...new Set([composedClip.poster, clip.poster, '/brand/seal-128.webp'])],
    [composedClip.poster, clip.poster],
  )
  const [posterIndex, setPosterIndex] = useState(0)
  const posterSrc = posterCandidates[posterIndex] ?? '/brand/seal-128.webp'
  const showingSeal = posterSrc === '/brand/seal-128.webp'
  // Media identity: the composed files (override included) plus the library
  // poster behind them. The hero reuses this instance across slug changes,
  // so the poster chain, the poster fade and the video fade all restart for
  // a new clip — otherwise a chain that had stepped down to the seal keeps
  // showing the seal for the next pitch, and both fades arrive already
  // "loaded" before the new media has painted. Reset during render so the
  // first commit for the new clip already shows its own poster, un-faded.
  const mediaId = `${composedClip.mp4}\n${composedClip.webm}\n${composedClip.poster}\n${clip.poster}\n${composedClip.start ?? ''}`
  const [prevMediaId, setPrevMediaId] = useState(mediaId)
  if (prevMediaId !== mediaId) {
    setPrevMediaId(mediaId)
    setPosterIndex(0)
    setPosterLoaded(false)
    setSettled(false)
  }
  const mediaClass = mediaClassName ? ` ${mediaClassName}` : ''
  // the library clip's own focus point; a curated override is a different cut with
  // its own framing (its route's class), so the library's point does not carry over
  const framing = !sourceOverride && clip.focus ? { objectPosition: `${clip.focus.x}% ${clip.focus.y}%` } : undefined

  const poster = (
    <img
      className={`rfx-grip-img rfx-grip-poster media-fade${posterLoaded ? ' is-loaded' : ''}${showingSeal ? ' is-seal' : ''}${mediaClass}`}
      src={posterSrc}
      alt={composedClip.alt}
      style={framing}
      // Hero clips paint their poster eagerly at high priority (the LCP element);
      // off-hero clips stay lazy. The video preload follows the same flag.
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      draggable={false}
      // a cached poster can finish before hydration attaches onLoad — read it off the element
      ref={(el) => {
        if (el?.complete && el.naturalWidth > 0) setPosterLoaded(true)
      }}
      onLoad={() => setPosterLoaded(true)}
      // a missing still steps down the chain instead of holding the window dark;
      // the last candidate (the seal) stays put, so a failed seal can't loop
      onError={() => setPosterIndex((i) => Math.min(i + 1, posterCandidates.length - 1))}
    />
  )

  // Reduced motion holds the poster alone. Otherwise the loop is viewport-gated: it
  // plays when the card is on screen, pauses when it scrolls away, and — if the
  // platform refuses autoplay (iOS Low Power Mode) — renders nothing, leaving the
  // always-present poster beneath as the fallback instead of stacking a second copy.
  return (
    <figure className="rfx-grip">
      {poster}
      {reduced ? null : (
        <AutoplayVideo
          clip={composedClip}
          className={`rfx-grip-img media-fade${settled ? ' is-loaded' : ''}${mediaClass}`}
          style={framing}
          priority={priority}
          loop={playback === 'loop'}
          onSettled={() => setSettled(true)}
          render={() => null}
        />
      )}
    </figure>
  )
}
