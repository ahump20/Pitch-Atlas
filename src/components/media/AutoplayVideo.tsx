import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { GripClip } from '../../data/grips'
import { useAutoplayGuard } from '../../hooks/useAutoplayGuard'
import { useMotionPref } from '../refractor/material/motionPref'
import { autoplayDecision, clipPlays } from './autoplayDecision'
import { afterScrollSettles } from '../../lib/afterScrollSettles'

/*
  The viewport-gated <video> shared by GripClip (card window) and MediaStage
  (page-scale hero). Extracted so one IntersectionObserver decides when the clip
  decodes: play on enter, pause on leave, resume on re-entry. Offscreen clips
  stop decoding — wasteful work on the signature media path, worst on mobile,
  is gone.

  The <video> is the DIRECT child of its parent container exactly as before — no
  wrapping element — so every .rfx-grip-img / .pa-stage-media CSS rule and the
  foil/tilt behavior are untouched. The observer watches the video element
  itself, which is why playback can't gate on a `display:contents` box.

  No `autoPlay` attribute: playback is driven only by the observer so the browser
  never decodes a clip that isn't on screen. The hero still autoplays the instant
  it's visible because an IntersectionObserver fires its initial callback as soon
  as it observes an in-view element.

  Guards carried from the old useAutoplayGuard-on-mount model:
    - Reduced motion is the caller's job (it renders the poster <img> instead and
      never mounts this component), so this component always intends to play.
    - Under vitest the hook's play()/pause() are no-ops (jsdom has no media), and
      IntersectionObserver may be undefined — both are handled so the test render
      stays a plain, inert <video>.
    - `blocked` (autoplay refused, e.g. iOS Low Power Mode) bubbles up via the
      render callback so the parent can swap to its poster fallback.
    - The visitor's Pause (the device's motion preference) holds the clip on its
      frame wherever it is; Resume lets it run again once it is on screen. A loop
      that would otherwise run for ever always has a way to stop.
*/
export function AutoplayVideo({
  clip,
  className,
  style,
  decorative = false,
  priority = false,
  loop = true,
  onSettled,
  render,
}: {
  clip: GripClip
  className: string
  /** Inline framing for the frame (the clip's focus point), when its caller sets one. */
  style?: CSSProperties
  /** Backdrop use: hide the clip from assistive tech. */
  decorative?: boolean
  /** Hero-of-the-page media: preload the file eagerly. */
  priority?: boolean
  /** Loop by default; a composed hero reveal can play once and hold its final frame. */
  loop?: boolean
  /** First real frame painted (or a decode failure surfaced the poster). */
  onSettled: () => void
  /** When autoplay is refused, the parent renders its poster fallback instead. */
  render: (blocked: boolean) => React.ReactNode
}) {
  // Media identity: mp4/webm/poster/in-point together name one clip. The
  // hero reuses this instance across slug changes (ChapterHero has no key
  // and pitch/:slug keeps the page mounted), so every piece of per-clip
  // state below follows this identity — a failure or refusal for the old
  // clip must never gate the new one. Keying the <video> on it also remounts
  // the element for a new clip, so the browser runs resource selection
  // again: swapping <source> srcs in place does not reload a <video>.
  const clipId = `${clip.mp4}\n${clip.webm}\n${clip.poster}\n${clip.start ?? ''}`
  const { ref, blocked, play, pause } = useAutoplayGuard<HTMLVideoElement>(clipId)
  const disconnect = useRef<(() => void) | null>(null)
  // A decode failure unmounts the video outright: a mounted <video> with dead
  // sources holds a black frame over the poster beneath it, and the poster's
  // own fallback chain (GripClip) is the guaranteed first frame. The render
  // callback is the same poster path the autoplay-refused case already uses.
  const [errored, setErrored] = useState(false)
  // Reset during render, not in an effect, so the first commit for the new
  // clip already mounts its video instead of holding the old poster for a
  // frame. (The guard clears its own `blocked` the same way, on clipId.)
  const [prevClipId, setPrevClipId] = useState(clipId)
  if (prevClipId !== clipId) {
    setPrevClipId(clipId)
    setErrored(false)
  }
  // The site's Pause holds every loop as well as the cards' turn. The observer says
  // whether the clip is on screen; the visitor's preference says whether it may move.
  const motion = useMotionPref()
  const motionRef = useRef(motion)
  const visibleRef = useRef(false)
  const sync = useCallback(() => {
    if (clipPlays(visibleRef.current, motionRef.current)) play()
    else pause()
  }, [play, pause])
  useEffect(() => {
    motionRef.current = motion
    if (ref.current) sync()
  }, [motion, ref, sync])

  // Open on the composed in-point. The grip clips start on the raise (ball low
  // or out of frame); seeking to clip.start before the first visible frame means
  // the window opens on the seated grip. One seek at load only — the loop still
  // passes through the raise naturally mid-cycle.
  const seekToStart = useCallback(
    (el: HTMLVideoElement) => {
      if (clip.start && el.currentTime < clip.start) el.currentTime = clip.start
    },
    [clip.start],
  )

  // Attach the observer to the <video> element itself the moment it mounts, and
  // keep the hook's ref pointed at it too. Driven by a callback ref so there's no
  // wrapper box — the video stays a direct child and the layout never changes.
  const attach = useCallback(
    (el: HTMLVideoElement | null) => {
      ref.current = el
      disconnect.current?.()
      disconnect.current = null
      visibleRef.current = false
      if (!el) return
      // a cached file can arrive with metadata already parsed — seek right away
      if (el.readyState >= 1) seekToStart(el)
      if (typeof IntersectionObserver === 'undefined') {
        // No observer (jsdom/SSR): a single play attempt so the clip still
        // autoplays rather than sitting paused, unless the visitor paused motion.
        visibleRef.current = true
        sync()
        return
      }
      // A passing card keeps its poster. The hero still starts immediately.
      const defer = !priority && window.matchMedia?.('(pointer: coarse)').matches
      let cancel: (() => void) | undefined
      const observer = new IntersectionObserver(
        (entries) => {
          const decision = autoplayDecision(entries)
          if (decision === 'none') return
          cancel?.()
          const apply = () => {
            visibleRef.current = decision === 'play'
            sync()
          }
          if (defer && decision === 'play') cancel = afterScrollSettles(apply)
          else apply()
        },
        // a sliver on screen counts as visible; start a touch early off the bottom
        { threshold: 0.01, rootMargin: '0px 0px 10% 0px' },
      )
      observer.observe(el)
      disconnect.current = () => {
        cancel?.()
        observer.disconnect()
      }
    },
    [ref, sync, seekToStart, priority],
  )

  if (blocked || errored) return <>{render(true)}</>

  return (
    <video
      key={clipId}
      ref={attach}
      className={className}
      style={style}
      poster={clip.poster}
      muted
      loop={loop}
      playsInline
      preload={priority ? 'auto' : 'none'}
      aria-label={decorative ? undefined : clip.alt}
      aria-hidden={decorative || undefined}
      onLoadedMetadata={(e) => seekToStart(e.currentTarget)}
      onLoadedData={onSettled}
      // a decode failure unmounts the video (see above) instead of holding the
      // stage dark; onSettled still fires so the poster fade can complete
      onError={() => {
        setErrored(true)
        onSettled()
      }}
    >
      {/* mp4 first: for these encodes the H.264 files are smaller than the WebM,
          and browsers take the first source they support */}
      <source src={clip.mp4} type="video/mp4" />
      <source src={clip.webm} type="video/webm" />
    </video>
  )
}
