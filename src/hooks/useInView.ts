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
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [rootMargin])

  return { ref, inView }
}
