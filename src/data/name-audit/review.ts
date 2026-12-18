/*
  The hand-coded half of the pitch-name audit. Everything here was read, not
  inferred: each tracking page was opened and read on the review date, and each
  disagreement was found in the archive's own notes or in a re-read source.

  TRACKING_REVIEW answers one question per cited page: does the page itself
  report measured pitch-tracking movement (Statcast, Hawk-Eye, PITCHf/x), and
  for whom? Speed or spin alone is not movement. A physics model is not a
  measurement. A page that only describes a pitch in prose is not one either.

  `pitchers` lists the surnames whose measured pitch the page reports. A claim
  can only lean on a pitcher's measurement when it names that pitcher; a claim
  about a pitch type can only lean on a population measurement. That is the
  audit's link rule, and it lives in code (audit.ts), not in judgment calls.
*/

export const REVIEWED_ON = '2026-12-18'

export type TrackingKind = 'pitcher-pitch' | 'pitch-population' | 'physics-model' | 'none'

export interface TrackingReview {
  kind: TrackingKind
  /** True only when the page reports measured movement, not speed or spin alone. */
  movement: boolean
  /** Surnames of the pitchers whose measured pitch the page reports. */
  pitchers: string[]
  /** What the page measures, in our words. */
  subject: string
}

export const TRACKING_REVIEW: Record<string, TrackingReview> = {
  'tht-kagan': { kind: 'pitcher-pitch', movement: false, pitchers: ['Chapman'], subject: 'Fastest four-seamers of 2016: speed and backspin, with a lift model' },
  'tht-rising-fastball-physics': { kind: 'pitcher-pitch', movement: false, pitchers: ['Chapman'], subject: 'Chapman four-seamers: speed and backspin, with a lift model' },
  'mlb-ivb': { kind: 'pitch-population', movement: true, pitchers: [], subject: 'League averages of vertical break for four-seamers and curveballs' },
  'mlb-cole': { kind: 'pitcher-pitch', movement: true, pitchers: ['Cole'], subject: 'Gerrit Cole four-seamer, 2019' },
  'thescore-strider': { kind: 'pitcher-pitch', movement: true, pitchers: ['Strider'], subject: 'Spencer Strider four-seamer' },
  'savant-greene': { kind: 'pitcher-pitch', movement: true, pitchers: ['Greene'], subject: 'Hunter Greene four-seamer, by season' },
  'driveline-ssw': { kind: 'pitch-population', movement: true, pitchers: [], subject: 'League sinkers, 2020: spin-inferred versus observed movement' },
  'driveline-ssw-sinkers': { kind: 'pitch-population', movement: true, pitchers: [], subject: 'League sinkers, 2020, and one athlete\u2019s one-seamer' },
  'savant-valdez': { kind: 'pitcher-pitch', movement: true, pitchers: ['Valdez'], subject: 'Framber Valdez sinker, by season' },
  'savant-webb': { kind: 'pitcher-pitch', movement: true, pitchers: ['Webb'], subject: 'Logan Webb sinker and changeup, by season' },
  'medium-perfect-sinker': { kind: 'pitcher-pitch', movement: true, pitchers: ['Holmes'], subject: 'Clay Holmes sinker: spin-inferred versus observed movement' },
  'savant-kershaw': { kind: 'pitcher-pitch', movement: true, pitchers: ['Kershaw'], subject: 'Clayton Kershaw curveball, by season' },
  'savant-wainwright': { kind: 'pitcher-pitch', movement: true, pitchers: ['Wainwright'], subject: 'Adam Wainwright curveball, 2015 to 2023' },
  'savant-morton': { kind: 'pitcher-pitch', movement: true, pitchers: ['Morton'], subject: 'Charlie Morton curveball, by season' },
  'mlb-williams-airbender': { kind: 'pitcher-pitch', movement: true, pitchers: ['Williams'], subject: 'Devin Williams changeup, 2024' },
  'exp-mlb-airbender-explainer': { kind: 'pitcher-pitch', movement: true, pitchers: ['Williams'], subject: 'Devin Williams changeup, 2024' },
  'exp-fangraphs-unicorn-changeup': { kind: 'pitcher-pitch', movement: true, pitchers: ['Williams'], subject: 'Devin Williams changeup, 2020' },
  'fangraphs-changeup-2011': { kind: 'pitcher-pitch', movement: true, pitchers: ['Hamels'], subject: 'Cole Hamels changeup, 2011' },
  'santana-fangraphs-nohit': { kind: 'pitcher-pitch', movement: false, pitchers: ['Santana'], subject: 'Johan Santana changeup speeds in one game' },
  'gausman-conversation': { kind: 'physics-model', movement: false, pitchers: [], subject: 'Splitter physics, with rough figures and no tracking source' },
  'gausman-jays': { kind: 'none', movement: false, pitchers: [], subject: 'Kevin Gausman splitter results, no movement' },
  'savant-clase': { kind: 'pitcher-pitch', movement: true, pitchers: ['Clase'], subject: 'Emmanuel Clase cutter, by season' },
  'mlb-clase-cutter': { kind: 'pitcher-pitch', movement: true, pitchers: ['Clase'], subject: 'Emmanuel Clase cutter, 2024' },
  'savant-burnes': { kind: 'pitcher-pitch', movement: true, pitchers: ['Burnes'], subject: 'Corbin Burnes cutter, by season' },
  'fangraphs-romo-no-dot': { kind: 'pitcher-pitch', movement: true, pitchers: ['Romo'], subject: 'Sergio Romo slider' },
  'tht-gyro-physics': { kind: 'physics-model', movement: false, pitchers: [], subject: 'Gyro-spin physics' },
  'fangraphs-nathan-pitching-physics': { kind: 'physics-model', movement: false, pitchers: [], subject: 'An interview on pitch physics' },
  'savant-slider-movement': { kind: 'pitch-population', movement: true, pitchers: [], subject: 'Slider movement leaderboard, 2024' },
  'savant-cease': { kind: 'pitcher-pitch', movement: true, pitchers: ['Cease'], subject: 'Dylan Cease slider, by season' },
  'savant-glasnow': { kind: 'pitcher-pitch', movement: true, pitchers: ['Glasnow'], subject: 'Tyler Glasnow slider, by season' },
  'savant-sale': { kind: 'pitcher-pitch', movement: true, pitchers: ['Sale'], subject: 'Chris Sale slider, by season' },
  'mlb-sweeper-explained': { kind: 'pitch-population', movement: true, pitchers: ['Ohtani'], subject: 'League sliders against sweepers, with Ohtani\u2019s sweeper' },
  'mlb-ohtani-2025-statcast': { kind: 'pitcher-pitch', movement: true, pitchers: ['Ohtani'], subject: 'Shohei Ohtani sweeper, 2022 to 2025' },
  'mlb-ohtani-sweeper': { kind: 'pitcher-pitch', movement: true, pitchers: ['Ohtani'], subject: 'Shohei Ohtani sweeper, 2023' },
  'ohtani-mlb-splitter': { kind: 'pitcher-pitch', movement: true, pitchers: ['Ohtani'], subject: 'Shohei Ohtani splitter, 2021' },
  'savant-peralta': { kind: 'pitcher-pitch', movement: true, pitchers: ['Peralta'], subject: 'Freddy Peralta sweeper, by season' },
  'savant-darvish': { kind: 'pitcher-pitch', movement: true, pitchers: ['Darvish'], subject: 'Yu Darvish sweeper, by season' },
  'skenes-mlb-arsenal': { kind: 'pitcher-pitch', movement: true, pitchers: ['Skenes'], subject: 'Paul Skenes splinker' },
  'skenes-fox': { kind: 'pitcher-pitch', movement: true, pitchers: ['Skenes'], subject: 'Paul Skenes splinker' },
  'skenes-mlb-debut': { kind: 'pitcher-pitch', movement: true, pitchers: ['Skenes'], subject: 'Paul Skenes splinker, debut' },
  'skenes-mlb-confidence': { kind: 'pitcher-pitch', movement: true, pitchers: ['Skenes', 'Duran'], subject: 'Skenes splinker beside Duran splitter' },
  'duran-mlb': { kind: 'pitcher-pitch', movement: false, pitchers: ['Duran'], subject: 'Jhoan Duran splinker speeds, spring 2022' },
  'duran-fangraphs': { kind: 'pitcher-pitch', movement: true, pitchers: ['Duran'], subject: 'Jhoan Duran splinker' },
  'miller-mlb': { kind: 'pitcher-pitch', movement: false, pitchers: ['Miller'], subject: 'Mason Miller splinker speeds, two pitches' },
  'bp-forkball': { kind: 'pitcher-pitch', movement: true, pitchers: ['Contreras', 'Linebrink', 'Speier'], subject: 'Forkballs of three pitchers' },
  'fangraphs-senga-ghostfork': { kind: 'pitcher-pitch', movement: true, pitchers: ['Senga'], subject: 'Kodai Senga forkball' },
  'mlb-sasaki-fork': { kind: 'pitcher-pitch', movement: true, pitchers: ['Sasaki'], subject: 'Roki Sasaki forkball and splitter, 2026' },
  'fangraphs-sasaki': { kind: 'pitcher-pitch', movement: true, pitchers: ['Sasaki'], subject: 'Roki Sasaki forkball and splitter, 2026' },
  'fangraphs-dickey-knuckle': { kind: 'none', movement: false, pitchers: [], subject: 'R.A. Dickey knuckleball, video overlays without readable figures' },
  'fangraphs-waldron-knuckle': { kind: 'pitcher-pitch', movement: true, pitchers: ['Waldron', 'Dickey', 'Wakefield'], subject: 'Tracking-era knuckleballers' },
  'ledoux-eephus': { kind: 'pitch-population', movement: false, pitchers: [], subject: 'League eephus pitches: speed and spin' },
  'mlb-greinke-54': { kind: 'pitcher-pitch', movement: false, pitchers: ['Greinke'], subject: 'One Greinke eephus: speed' },
  'mlb-greinke-eephus-curve': { kind: 'pitcher-pitch', movement: false, pitchers: ['Greinke'], subject: 'Greinke slow curveballs: speed' },
  'vivaelbirdos-one-seam': { kind: 'none', movement: false, pitchers: [], subject: 'Adam Wainwright one-seamer, prose' },
  'fangraphs-kick-change': { kind: 'pitcher-pitch', movement: false, pitchers: ['Roupp'], subject: 'Landen Roupp curveball; the kick-change itself is unmeasured' },
  'mlb-dickey-alumni': { kind: 'none', movement: false, pitchers: [], subject: 'R.A. Dickey career news' },
  'exp-azsnakepit-deathball': { kind: 'pitcher-pitch', movement: false, pitchers: ['Nelson', 'Montgomery', 'Diaz'], subject: 'Deathball movement shown only in images' },
  'exp-mlb-dead-fish-valdez': { kind: 'pitcher-pitch', movement: true, pitchers: ['Valdez'], subject: 'C\u00e9sar Valdez changeup, 2021' },
  'exp-baltsun-dead-fish-valdez': { kind: 'pitcher-pitch', movement: true, pitchers: ['Valdez'], subject: 'C\u00e9sar Valdez changeup, 2020' },
  'niekro-fangraphs': { kind: 'none', movement: false, pitchers: [], subject: 'Phil Niekro remembrance, no tracking' },
  'gyro-sabr-brj': { kind: 'pitcher-pitch', movement: true, pitchers: ['Matsuzaka'], subject: '790 Matsuzaka pitches from 2007, no gyroball cluster' },
}

/**
 * Where the evidence pulls two ways. Each entry names one audited claim by its
 * path and says, in our words, what disagrees with what. Found in the archive's
 * own notes, except where `found` says the re-read source disagreed.
 */
export interface Disagreement {
  path: string
  between: string
  found: 'archive-note' | 'source-reread'
}

export const DISAGREEMENTS: Disagreement[] = [
  { path: 'pitch:four-seam.canonical.gripDetails[3]', between: 'Grip guides split on finger pressure: one says squeeze, another declines to prescribe it.', found: 'archive-note' },
  { path: 'rep:split-finger-fastball.relationship', between: 'The pitcher files his split-finger as a fastball; league tracking files the same grip as an offspeed splitter.', found: 'archive-note' },
  { path: 'rep:sinker.relationship', between: 'League tracking merged sinker and two-seamer into one code; some pitchers and analysts still separate them by intent.', found: 'archive-note' },
  { path: 'rep:slutter.movement', between: 'Outlets disagree on which two pitches the nickname blends.', found: 'archive-note' },
  { path: 'pitch:circle-change.canonical.physics.spinAxis', between: 'Spin-based and observed readings of the axis differ by method.', found: 'archive-note' },
  { path: 'craft:nolan-ryan.signature', between: 'Sources give different dates for the 1974 speed reading.', found: 'archive-note' },
  { path: 'lost:paige-showman-arsenal.whyLost', between: 'The named pitches may all have been fastballs under different names.', found: 'archive-note' },
  { path: 'lost:paige-showman-arsenal.record[2].claim', between: 'The same pitch carries different names from list to list.', found: 'archive-note' },
  { path: 'pitch:twelve-six.masterVariants[1].distinction', between: 'The claim says glove-side run crept in as the arm slot dropped; the cited tracking page shows large glove-side break in every tracked season, 2015 to 2023.', found: 'source-reread' },
]
