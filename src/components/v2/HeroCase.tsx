import '../../styles/archive.css'
import { Link } from 'react-router-dom'
import { Button } from '../ds/Button'
import type { PitchAtlasEntry } from '../../data/types'
import { accentForSlug } from '../refractor/accents'
import { ChapterMark } from './ChapterMark'
import { PitchSpecimenCard } from '../refractor/PitchSpecimenCard'
import { PresentationBackdrop } from '../media/PresentationMedia'
import { PRESENTATION_MEDIA } from '../../data/media/presentation'

/* The archive opens with a stable reading plane and its original chase card.
   Native scroll moves the light and card at separate depths; the media and
   specimen view-transition identity stay with the existing card. */
export function HeroCase({ featured }: { featured: PitchAtlasEntry }) {
  const accent = accentForSlug(featured.display.slug)

  return (
    <section
      id="case"
      data-scene-tint={accent.c3}
      className="v2-stage v2-tooth archive-case relative overflow-hidden"
      style={{ '--c3': accent.c3 } as React.CSSProperties}
    >
      {/* Phones keep the atmosphere quiet (0.12) so the tan emphasis holds
          contrast at first paint; desktop can carry the fuller 0.3 blend. */}
      <PresentationBackdrop
        asset={PRESENTATION_MEDIA.homeThreadAtmosphere}
        eager
        className="archive-case-atmosphere opacity-[0.12] mix-blend-screen md:opacity-[0.3]"
      />
      <div className="archive-case-light" aria-hidden="true" />
      {/* Phones lead with the read and primary action; the specimen follows.
          Desktop keeps the off-axis specimen composition beside the read. */}
      <div className="v2-hero-grid relative z-[1] mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-7 px-5 pb-16 pt-6 md:min-h-[calc(100dvh-4.5rem)] md:grid-cols-12 md:gap-6 md:px-8 md:pb-24 md:pt-12">
        {/* the read, lower-left */}
        <div className="v2-hero-read order-1 md:col-span-6 md:self-center">
          {/* the index line yields on severely short viewports (landscape phones):
              the deploy gate requires the Pitch Index action fully inside a
              568x320 first viewport, and the mark's 31px is exactly what pushed
              it out. Height-gated, not width-gated, so every portrait phone
              keeps the chapter sequence. */}
          <div className="v2-enter mb-4 [@media(max-height:420px)]:hidden" style={{ '--i': 0 } as React.CSSProperties}>
            <ChapterMark n="01" name="The Specimen" accent={accent.c3} delivery={[1, 1]} />
          </div>
          <h1
            className="archive-case-title v2-enter"
            style={{ '--i': 1 } as React.CSSProperties}
          >
            The pitch,<br />{' '}
            <em>in your hand.</em>
          </h1>

          <p
            className="v2-hero-lede v2-enter mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-bone-2 md:mt-5 md:text-base"
            style={{ '--i': 2 } as React.CSSProperties}
          >
            A grip to inspect. A seam to follow. A story that brings you back to the ball.
          </p>

          <div
            className="v2-enter mt-5 flex flex-wrap items-center gap-3 md:mt-7"
            style={{ '--i': 3 } as React.CSSProperties}
          >
            <Button as={Link} to="/repertoire" variant="chrome" arrow>
              Open the Pitch Index
            </Button>
            <Button as={Link} to={`/pitch/${featured.display.slug}#grip-lab`} variant="ghost" className="v2-secondary-cta" arrow>
              Study this grip
            </Button>
          </div>

        </div>

        {/* the specimen, upper-right, with its raking accent light. Capped small
            on phones so the headline and primary CTA stay above the fold; full
            size from md up where the split layout gives it room. */}
        <div className="order-2 flex justify-center md:col-span-6 md:justify-end">
          <div className="v2-refract archive-case-card relative mx-auto w-full max-w-[290px] sm:max-w-[360px] md:mx-0 md:max-w-[460px]">
            <div className="v2-rim" aria-hidden="true" />
            <div className="v2-enter relative" style={{ '--i': 4 } as React.CSSProperties}>
              {/* the card carries its own specimen plate; no second stamp over it */}
              <PitchSpecimenCard
                entry={featured}
                maxWidth={460}
                foil
                mode="hero"
                priority
                className="is-hero-specimen"
                clipPresentation={{
                  playback: 'once',
                  sourceOverride: {
                    mp4: PRESENTATION_MEDIA.homeGripStill.motion.mp4.src,
                    webm: PRESENTATION_MEDIA.homeGripStill.motion.webm.src,
                    poster: PRESENTATION_MEDIA.homeGripStill.variants.desktop.src,
                    alt: PRESENTATION_MEDIA.homeGripStill.alt,
                  },
                  mediaClassName: 'rfx-grip-img--hero',
                }}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="archive-case-footer" aria-hidden="true"><span>The living collection</span><span>Grip / History / Craft</span></div>
    </section>
  )
}
