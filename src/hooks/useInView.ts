import { useEffect, useRef, useState } from 'react'

/**
 * Tracks whether an element is on screen, so the 3D scene can pause its render
 * loop when scrolled away. Defaults to in-view so content shows before the
 * observer attaches. Pass initiallyVisible: false to defer work until the
 * observer confirms that content is near the viewport.
 */
export function useInView<T extends HTMLElement>(rootMargin = '160px', { initiallyVisible = true } = {}) {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(() =>
    initiallyVisible || (typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined'),
  )

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    // For deferred 3D previews keep the schematic painted through a fling.
    // Only listen for scroll while a newly intersecting preview is pending.
    const defer = !initiallyVisible && window.matchMedia?.('(pointer: coarse)').matches
    let timer: number | undefined
    function cancel() {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', schedule)
    }
    function schedule() {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        cancel()
        setInView(true)
      }, 180)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        if (!entry) return
        cancel()
        if (defer && entry.isIntersecting) {
          window.addEventListener('scroll', schedule, { passive: true })
          schedule()
        } else {
          setInView(entry.isIntersecting)
        }
      },
      { rootMargin },
    )
    observer.observe(el)
    return () => {
      cancel()
      observer.disconnect()
    }
  }, [rootMargin, initiallyVisible])

  return { ref, inView }
}
