import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { gripEntryFor } from '../../data/grips'
import { setMotionPref } from '../refractor/material/motionPref'
import { GripMotion } from '../sections/GripLibrary'
import { AutoplayVideo } from './AutoplayVideo'

/*
  The hold itself. jsdom has no media, so the guard's play()/pause() are swapped for
  spies; everything between the visitor's Pause and those two calls is the real code.
  jsdom has no IntersectionObserver either, so a mounted clip counts as on screen.
*/
const guard = vi.hoisted(() => ({ play: vi.fn(), pause: vi.fn() }))
vi.mock('../../hooks/useAutoplayGuard', async () => {
  const { useRef } = await import('react')
  return {
    useAutoplayGuard: () => ({ ref: useRef(null), blocked: false, play: guard.play, pause: guard.pause }),
  }
})

const clip = gripEntryFor('four-seam')?.clip
if (!clip) throw new Error('four-seam grip clip missing from the library')

// A second, distinct clip: same shape as the library record, different files.
const otherClip = {
  ...clip,
  mp4: '/grips/two-seam-grip.mp4',
  webm: '/grips/two-seam-grip.webm',
  poster: '/grips/two-seam-grip-poster.webp',
  alt: "A looping close-up of Austin's two-seam grip",
  start: 0.6,
}

afterEach(() => {
  act(() => setMotionPref('live'))
  guard.play.mockClear()
  guard.pause.mockClear()
})

describe('the visitor’s Pause on a looping clip', () => {
  it('leaves a skipped touch card on its poster and starts a settled card only once', () => {
    let notify!: IntersectionObserverCallback
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { notify = callback }
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.useFakeTimers()
    try {
      const { unmount } = render(<AutoplayVideo clip={clip} className="rfx-grip-img" onSettled={() => {}} render={() => null} />)
      const visible = (isIntersecting: boolean) => act(() =>
        notify([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver),
      )
      visible(true)
      act(() => { vi.advanceTimersByTime(120) })
      fireEvent.scroll(window)
      act(() => { vi.advanceTimersByTime(120) })
      visible(false)
      act(() => { vi.advanceTimersByTime(500) })
      expect(guard.play).not.toHaveBeenCalled()
      visible(true)
      act(() => { vi.advanceTimersByTime(500) })
      expect(guard.play).toHaveBeenCalledTimes(1)
      visible(false)
      visible(true)
      unmount()
      act(() => { vi.advanceTimersByTime(500) })
      expect(guard.play).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })

  it('holds a running clip and lets it run again on Resume', () => {
    render(<AutoplayVideo clip={clip} className="rfx-grip-img" onSettled={() => {}} render={() => null} />)
    expect(guard.play).toHaveBeenCalled()
    expect(guard.pause).not.toHaveBeenCalled()

    guard.play.mockClear()
    act(() => setMotionPref('paused'))
    expect(guard.pause).toHaveBeenCalled()
    expect(guard.play).not.toHaveBeenCalled()

    act(() => setMotionPref('live'))
    expect(guard.play).toHaveBeenCalled()
  })

  it('keeps a clip still when the Pause was pressed on an earlier page', () => {
    setMotionPref('paused')
    render(<AutoplayVideo clip={clip} className="rfx-grip-img" onSettled={() => {}} render={() => null} />)
    expect(guard.play).not.toHaveBeenCalled()
    expect(guard.pause).toHaveBeenCalled()
  })

  it('holds the grip library’s clip too', () => {
    setMotionPref('paused')
    render(<GripMotion clip={clip} />)
    expect(guard.play).not.toHaveBeenCalled()
    expect(guard.pause).toHaveBeenCalled()
  })
})

describe('a decode error belongs to one clip (PR #287 review r4738035068)', () => {
  const videoFor = (c: typeof clip, onSettled: () => void) => (
    <AutoplayVideo clip={c} className="rfx-grip-img" onSettled={onSettled} render={() => <p>poster fallback</p>} />
  )

  it('mounts the new clip after the old one failed to decode', () => {
    const onSettled = vi.fn()
    const { rerender } = render(videoFor(clip, onSettled))
    const video = screen.getByLabelText(clip.alt)
    fireEvent.error(video)
    expect(onSettled).toHaveBeenCalled()
    // the failed clip is on its poster fallback, with no video mounted
    expect(screen.getByText('poster fallback')).toBeInTheDocument()
    expect(screen.queryByLabelText(clip.alt)).toBeNull()

    rerender(videoFor(otherClip, onSettled))
    const next = screen.getByLabelText(otherClip.alt)
    expect(next.tagName).toBe('VIDEO')
    expect(next).toHaveAttribute('poster', otherClip.poster)
    expect(next.querySelector('source[type="video/mp4"]')).toHaveAttribute('src', otherClip.mp4)
    expect(next.querySelector('source[type="video/webm"]')).toHaveAttribute('src', otherClip.webm)
    expect(screen.queryByText('poster fallback')).toBeNull()
  })

  it('remounts the video element for a new clip, so the browser loads the new sources', () => {
    // Swapping <source> srcs in place does not reload a <video>; only a
    // fresh element runs resource selection for the new clip.
    const { rerender } = render(videoFor(clip, () => {}))
    const first = screen.getByLabelText(clip.alt)
    rerender(videoFor(otherClip, () => {}))
    const next = screen.getByLabelText(otherClip.alt)
    expect(next).not.toBe(first)
    expect(next.querySelector('source[type="video/mp4"]')).toHaveAttribute('src', otherClip.mp4)
  })

  it('still falls back to the poster when the new clip fails too', () => {
    const { rerender } = render(videoFor(clip, () => {}))
    fireEvent.error(screen.getByLabelText(clip.alt))
    rerender(videoFor(otherClip, () => {}))
    fireEvent.error(screen.getByLabelText(otherClip.alt))
    expect(screen.getByText('poster fallback')).toBeInTheDocument()
    expect(screen.queryByLabelText(otherClip.alt)).toBeNull()
  })
})
