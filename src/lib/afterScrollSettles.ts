/** Delay a media upgrade while a fling is moving. Cancel if the card leaves. */
export function afterScrollSettles(start: () => void) {
  let timer: number
  function cancel() {
    window.clearTimeout(timer)
    window.removeEventListener('scroll', schedule)
  }
  function schedule() {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      cancel()
      start()
    }, 180)
  }
  window.addEventListener('scroll', schedule, { passive: true })
  schedule()
  return cancel
}
