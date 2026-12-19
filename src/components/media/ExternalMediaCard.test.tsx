import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXTERNAL_CONTENT_ITEMS } from '../../data/media/external'
import { PipProvider } from '../embeds/pip'
import { ExternalMediaCard } from './ExternalMediaCard'

const fixture = EXTERNAL_CONTENT_ITEMS.find((candidate) => candidate.platform === 'x')
if (!fixture) throw new Error('Expected an X media fixture')
const item = fixture

let intersectionCallback: IntersectionObserverCallback

class TestIntersectionObserver implements IntersectionObserver {
  readonly root = null
  readonly rootMargin = '300px 0px'
  readonly scrollMargin = '0px'
  readonly thresholds = [0]
  constructor(callback: IntersectionObserverCallback) {
    intersectionCallback = callback
  }
  disconnect = vi.fn()
  observe = vi.fn()
  takeRecords = vi.fn(() => [])
  unobserve = vi.fn()
}

beforeEach(() => {
  window.sessionStorage.clear()
  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver)
  Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: false } })
})

afterEach(() => {
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'connection')
})

function renderCard() {
  return render(<PipProvider><ExternalMediaCard item={item} /></PipProvider>)
}

describe('ExternalMediaCard loading contract', () => {
  it('keeps Peavy’s original link available and loads the official player only on request', () => {
    const peavy = EXTERNAL_CONTENT_ITEMS.find(candidate => candidate.id === 'peavy-cutter-teaching')
    if (!peavy) throw new Error('Missing Peavy cutter media')
    const { container } = render(<PipProvider><ExternalMediaCard item={peavy} /></PipProvider>)
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.getByRole('link', { name: /Original post/ })).toHaveAttribute('href', peavy.canonicalUrl)
    fireEvent.click(screen.getByRole('button', { name: /Load from TikTok/ }))
    const frame = container.querySelector('iframe')
    expect(frame).toHaveAttribute('src', expect.stringContaining('https://www.tiktok.com/player/v1/7241251017742929198?'))
    expect(frame).toHaveAttribute('src', expect.stringContaining('autoplay=0'))
  })

  it('requires an explicit load even when the card enters the viewport', async () => {
    const { container } = renderCard()
    expect(container.querySelector('iframe')).toBeNull()

    act(() => {
      intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(container.querySelector('iframe')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Load from X/i }))
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
    expect(container.querySelector('iframe')).toHaveAttribute('src', expect.stringContaining('dnt=true'))
  })

  it('falls back to a credited source link when the provider frame fails', async () => {
    vi.useFakeTimers()
    const { container } = renderCard()
    act(() => {
      intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    fireEvent.click(screen.getByRole('button', { name: /Load from X/i }))
    expect(container.querySelector('iframe')).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(12_001)
    })
    expect(screen.getByRole('status')).toHaveTextContent(/player did not load/i)
    expect(screen.getByRole('link', { name: /Original post/ })).toHaveAttribute('href', item.canonicalUrl)
    fireEvent.click(screen.getByRole('button', { name: /Retry player/i }))
    expect(container.querySelector('iframe')).not.toBeNull()
    vi.useRealTimers()
  })

  it('mounts one player total when the item moves into the persistent Watch Dock', async () => {
    const { container } = renderCard()
    act(() => {
      intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    fireEvent.click(screen.getByRole('button', { name: /Load from X/i }))
    const frame = await waitFor(() => container.querySelector('iframe') as HTMLIFrameElement)
    fireEvent.load(frame)
    fireEvent.click(screen.getByRole('button', { name: /Watch Dock/ }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
  })

  it('does not duplicate a restored dock item on a destination route card', () => {
    const firstRoute = renderCard()
    act(() => {
      intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    fireEvent.click(screen.getByRole('button', { name: /Load from X/i }))
    fireEvent.click(screen.getByRole('button', { name: /Watch Dock/ }))
    firstRoute.unmount()

    const destinationRoute = renderCard()
    act(() => {
      intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(destinationRoute.getByText('Playing in the Watch Dock')).toBeInTheDocument()
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
  })

  it('pauses offscreen playback without collapsing the opened player geometry', () => {
    const { container } = renderCard()
    fireEvent.click(screen.getByRole('button', { name: /Load from X/i }))
    expect(container.querySelector('iframe')).not.toBeNull()
    const player = container.querySelector<HTMLElement>('.archive-media-player')!
    const openedRatio = player.style.aspectRatio
    expect(openedRatio).not.toBe('')
    act(() => intersectionCallback([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver))
    expect(container.querySelector('iframe')).toBeNull()
    expect(player.style.aspectRatio).toBe(openedRatio)
    expect(container.querySelector('article')).toHaveAttribute('data-player-open', 'true')
    act(() => intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver))
    expect(container.querySelector('iframe')).not.toBeNull()
    expect(player.style.aspectRatio).toBe(openedRatio)
  })

  it('requires a tap when the browser requests reduced data', () => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
    const { container } = renderCard()
    act(() => {
      intersectionCallback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(container.querySelector('iframe')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Data saver · load X/i }))
    expect(container.querySelector('iframe')).not.toBeNull()
  })
})
