import { useEffect, useRef, useState } from 'react'
import { AUSTIN_GRIPS } from '../../data/grips'

const four = AUSTIN_GRIPS.find(g => g.id === 'four-seam')!
const two = AUSTIN_GRIPS.find(g => g.id === 'two-seam')!
const letters = ['A', 'B']
// Opening stills are crops at 0.75 seconds from Austin's two grip clips.
// The second look uses the original underside photographs in the library.
const front = [
  { grip: four, src: '/grips/read-four.jpg', alt: 'One arc of stitches runs across both fingertips.' },
  { grip: two, src: '/grips/read-two.jpg', alt: 'Each fingertip rests at one end of a U of stitches.' },
]
const underside = [
  { grip: two, src: two.photos.find(p => p.view === 'thumb')!.src, alt: 'A tight curve of stitching around the logo. The thumb hides part of the ball.' },
  { grip: four, src: four.photos.find(p => p.view === 'thumb')!.src, alt: 'Two arcs of stitching frame a wide patch of leather below the thumb.' },
]

export function GripRecognition() {
  const [second, setSecond] = useState(false)
  const [choice, choose] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLParagraphElement>(null)
  const pair = second ? underside : front
  const answer = letters[pair.findIndex(p => p.grip === four)]
  const revealed = choice !== null
  useEffect(() => {
    if (revealed) feedback.current?.focus()
  }, [revealed])

  return (
    <section id="read-the-grip" aria-labelledby="grip-question" className="mt-9 scroll-mt-24 border-t border-bone/15 pt-8">
      <p className="rfx-skick text-cyan">{second ? 'From underneath' : 'Read the grip'}</p>
      <h2 ref={heading} tabIndex={-1} id="grip-question" className="rfx-stitle focus-visible:outline-cyan mt-3 scroll-mt-32 text-[clamp(28px,4vw,44px)]">
        Which one’s the four-seam?
      </h2>
      <div className="mt-5 grid grid-cols-2 gap-3 md:gap-5">
        {pair.map(({ grip, src, alt }, i) => {
          const label = 'Grip ' + letters[i]
          const image = <img src={src} alt={alt} className={'w-full object-cover aspect-square md:aspect-[3/2] ' + (second ? 'scale-125 object-[55%_58%]' : '')} />
          return revealed ? (
            <div key={src}>
              <div className="overflow-hidden rounded-xl">{image}</div>
              <a href={'/grips/#grip-' + grip.id} className="inline-flex min-h-11 items-center text-sm font-bold text-cyan underline underline-offset-4 md:text-base">
                {letters[i]} · {grip.label}
              </a>
            </div>
          ) : (
            <button key={src} type="button" aria-label={label} aria-describedby={'view-' + i}
              className="group overflow-hidden rounded-xl bg-bone/5 ring-1 ring-bone/20 hover:ring-cyan focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan"
              onClick={() => choose(letters[i])}>
              <span className="block overflow-hidden">{image}</span>
              <span id={'view-' + i} hidden>{alt}</span>
              <span className="flex min-h-12 items-center justify-center font-bold text-bone group-hover:text-cyan">{label}</span>
            </button>
          )
        })}
      </div>
      <p ref={feedback} tabIndex={-1} role="status" className="w-fit focus-visible:outline-cyan font-bold text-bone empty:hidden">
        {revealed && (choice === '?' ? 'Fair enough. ' : choice === answer ? 'You’ve got it. ' : 'Take another look. ')}
        {revealed && 'Grip ' + answer + ' is my four-seam.'}
      </p>
      {revealed ? (
        <>
          <p className="mt-2 max-w-[68ch] leading-relaxed text-bone-2">
            {second ? 'You can see my thumb from here. What you can’t see is where the pads of my fingers meet the seams. That’s why I’d want another look before calling either pitch.' :
              'Look at the very ends of my fingers. On my four-seam the pads barely catch across the seam. On my two-seam they ride along the stitches like a train on a track.'}
          </p>
          <button type="button" className="mt-4 min-h-12 rounded-lg bg-cyan px-5 font-bold text-stage"
            onClick={() => {
              choose(null)
              setSecond(!second)
              heading.current?.focus({ preventScroll: true })
              heading.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
            }}>
            {second ? 'Start over' : 'Try another angle'}
          </button>
        </>
      ) : (
        <button type="button" onClick={() => choose('?')} className="mt-3 min-h-12 px-1 font-semibold text-cyan underline underline-offset-4">
          Can’t tell from here
        </button>
      )}
    </section>
  )
}
