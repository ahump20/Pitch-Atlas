import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAutoplayGuard } from './useAutoplayGuard'

/*
  The guard is inert under vitest, where jsdom has no media; these run it as a browser
  would and hand it a video whose play() answers the way a browser's does.
*/
afterEach(() => {
  vi.unstubAllEnvs()
})

function videoAnswering(name: string): HTMLVideoElement {
  const video = document.createElement('video')
  video.play = () => Promise.reject(new DOMException('play() did not start', name))
  video.pause = () => undefined
  return video
}

async function playWith(name: string) {
  vi.stubEnv('MODE', 'production')
  const { result } = renderHook(() => useAutoplayGuard<HTMLVideoElement>())
  result.current.ref.current = videoAnswering(name)
  await act(async () => {
    result.current.play()
  })
  return result.current.blocked
}

describe('useAutoplayGuard', () => {
  it('falls back to the poster when the browser refuses autoplay', async () => {
    expect(await playWith('NotAllowedError')).toBe(true)
  })

  it('keeps the clip when a pause interrupts its start, so Resume can play it', async () => {
    // pause() while play() is still pending rejects that play with an AbortError; that is
    // the visitor's Pause (or the clip leaving the screen), not a refusal
    expect(await playWith('AbortError')).toBe(false)
  })

  it('clears a refusal when the clip changes, so the new clip gets its own play attempt', async () => {
    // The hero reuses the guard across slug changes: a Low Power Mode
    // refusal for one clip must not keep the next clip on its poster. The
    // new clip's play attempt is what re-proves (or re-refuses) autoplay.
    vi.stubEnv('MODE', 'production')
    const { result, rerender } = renderHook(
      ({ mediaKey }: { mediaKey: string }) => useAutoplayGuard<HTMLVideoElement>(mediaKey),
      { initialProps: { mediaKey: 'four-seam-grip.mp4' } },
    )
    result.current.ref.current = videoAnswering('NotAllowedError')
    await act(async () => {
      result.current.play()
    })
    expect(result.current.blocked).toBe(true)
    rerender({ mediaKey: 'two-seam-grip.mp4' })
    expect(result.current.blocked).toBe(false)
  })
})
