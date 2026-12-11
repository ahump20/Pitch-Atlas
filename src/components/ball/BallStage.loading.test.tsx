import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PITCHES } from '../../data/pitches'
import { BallStage } from './BallStage'

vi.mock('../../hooks/useWebGLSupport', () => ({ useWebGLSupport: () => true }))
vi.mock('./three/BallScene', () => ({
  default: ({ onReady }: { onReady: () => void }) => <button data-testid="model-frame" onClick={onReady}>Draw first frame</button>,
}))

afterEach(() => vi.unstubAllGlobals())

describe('BallStage startup', () => {
  it('keeps the schematic through a fast touch scroll and cancels skipped previews', async () => {
    const observers: IntersectionObserverCallback[] = []
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { observers.push(callback) }
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: coarse)', addEventListener() {}, removeEventListener() {},
    }))
    const { container } = render(<BallStage entry={PITCHES[0]} grip interactive={false} />)
    const visible = (isIntersecting: boolean) => act(() =>
      observers[0]([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver),
    )
    vi.useFakeTimers()
    try {
      visible(true)
      act(() => { vi.advanceTimersByTime(150) })
      fireEvent.scroll(window)
      act(() => { vi.advanceTimersByTime(150) })
      visible(false)
      act(() => { vi.advanceTimersByTime(500) })
      expect(container.querySelector('[data-stage-loading] svg')).not.toBeNull()
      expect(screen.queryByTestId('model-frame')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
    visible(true)
    expect(await screen.findByTestId('model-frame')).toBeInTheDocument()
  })

  it('keeps the grip schematic visible until the model reports its first draw', async () => {
    const { container } = render(<BallStage entry={PITCHES[0]} grip faceGrip />)
    expect(container.querySelector('[data-stage-loading] svg')).not.toBeNull()
    const frame = await screen.findByTestId('model-frame')
    // Loading the module alone must not expose an empty canvas.
    expect(container.querySelector('[data-stage-loading] svg')).not.toBeNull()
    expect(frame.parentElement).toHaveStyle({ opacity: '0' })
    fireEvent.click(frame)
    expect(container.querySelector('[data-stage-loading]')).toBeNull()
    expect(frame.parentElement).toHaveStyle({ opacity: '1' })
  })

  it('restores an offscreen card model after WebGL context loss', async () => {
    const observers: IntersectionObserverCallback[] = []
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { observers.push(callback) }
      observe() {}
      disconnect() {}
    })
    const { container } = render(<BallStage entry={PITCHES[0]} grip interactive={false} />)
    const setVisible = (isIntersecting: boolean) => act(() =>
      observers[0]([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver),
    )

    expect(screen.queryByTestId('model-frame')).toBeNull()
    setVisible(true)
    const frame = await screen.findByTestId('model-frame')
    fireEvent.click(frame)
    setVisible(false)
    fireEvent(frame, new Event('webglcontextlost'))
    expect(container.querySelector('[data-stage-loading] svg')).not.toBeNull()
    expect(frame).toBeInTheDocument()

    fireEvent(frame, new Event('webglcontextrestored'))
    setVisible(true)
    fireEvent.click(await screen.findByTestId('model-frame'))
    expect(container.querySelector('[data-stage-loading]')).toBeNull()
  })
})
