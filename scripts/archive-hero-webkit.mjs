import { expect, devices, webkit } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const origin = (process.argv[2] ?? process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173').replace(/\/+$/, '')
const output = resolve(process.env.ARCHIVE_EVIDENCE ?? '/tmp/pitch-archive-webkit-evidence')
const desktop = { viewport: { width: 1440, height: 900 } }
const iphone = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }

const curatedPoster = /\/presentation\/four-seam-hero-[a-f0-9]+\.webp$/
const curatedMotion = /\/presentation\/four-seam-hero-motion-[a-f0-9]+\.(mp4|webm)$/
const fourSeamPoster = '/grips/four-seam-grip-poster.webp'
const twoSeamPoster = '/grips/two-seam-grip-poster.webp'
const seal = '/brand/seal-128.webp'

await mkdir(output, { recursive: true })
const browser = await webkit.launch()
const results = []

async function scenario(name, options, check) {
  // Requests must reach the fault routes even on the built PWA.
  const context = await browser.newContext({ serviceWorkers: 'block', ...options })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(10_000)
  try {
    await check(page)
    expect(errors, 'Uncaught page errors').toEqual([])
    results.push(name)
    console.log(`Passed ${name}`)
  } catch (error) {
    await capture(page, `${name}-failure`).catch(() => {})
    throw new Error(`${name} failed at ${page.url()}`, { cause: error })
  } finally {
    await context.close()
  }
}

function capture(page, name) {
  return page.screenshot({ path: join(output, `${name}.png`), scale: 'css', timeout: 10_000 })
}

async function openPage(page, path = '/') {
  const response = await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded' })
  expect(response?.ok(), `HTTP response for ${path}`).toBe(true)
}

async function loadedPoster(stage, source) {
  const poster = stage.locator('img.rfx-grip-poster')
  await expect(poster).toHaveAttribute('src', source)
  await expect.poll(() => poster.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true)
  await expect(poster).toHaveCSS('opacity', '1')
  return poster
}

async function playingClip(stage, source) {
  const video = stage.locator('video')
  await expect.poll(() => video.evaluate(el => ({
    source: new URL(el.currentSrc || location.href).pathname,
    decoded: el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && el.videoWidth > 0,
    advanced: el.currentTime > 0,
    muted: el.muted,
    inline: el.playsInline,
  })), { timeout: 10_000 }).toEqual({
    source: expect.stringMatching(source),
    decoded: true,
    advanced: true,
    muted: true,
    inline: true,
  })
  await expect(video).toHaveCSS('opacity', '1')
  const frameTime = await video.evaluate(el => el.currentTime)
  await expect.poll(() => video.evaluate((el, start) =>
    el.ended || (!el.paused && Math.abs(el.currentTime - start) > 0.04), frameTime,
  ), { message: 'The clip plays beyond its initial seek' }).toBe(true)
  return video
}

const heroText = 'h1, h1 em, .v2-hero-lede, .v2-cta'

// Compare the same frame with and without ink to catch a painted-over label.
// A small floor of high-contrast pixels per line tolerates font antialiasing
// without depending on a reference PNG from a particular OS.
async function checkPaintedText(hero, screenshot, name) {
  const page = hero.page()
  await page.waitForFunction(() => document.fonts.status === 'loaded')
  const options = { scale: 'css', animations: 'disabled' }
  const withInk = await page.screenshot({ ...options, path: join(output, `${screenshot}.png`) })
  const withoutInk = await page.screenshot({
    ...options,
    style: `#case :is(${heroText}) { -webkit-text-fill-color: transparent !important; }`,
  })
  const lines = await hero.evaluate(async (section, { selector, withInk, withoutInk }) => {
    async function pixels(base64) {
      const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0))
      const frame = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = frame.width
      canvas.height = frame.height
      const context = canvas.getContext('2d')
      context.drawImage(frame, 0, 0)
      frame.close()
      return context.getImageData(0, 0, canvas.width, canvas.height)
    }
    function linear(byte) {
      const value = byte / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    }
    function luminance(data, offset) {
      return 0.2126 * linear(data[offset]) + 0.7152 * linear(data[offset + 1]) + 0.0722 * linear(data[offset + 2])
    }
    const [ink, background] = await Promise.all([pixels(withInk), pixels(withoutInk)])
    return [...section.querySelectorAll(selector)].flatMap(element =>
      [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()).flatMap(node => {
        const range = document.createRange()
        range.selectNodeContents(node)
        const minimumContrast = element.matches('h1, h1 em') ? 3 : 4.5
        return [...range.getClientRects()].filter(rect => rect.width > 1 && rect.height > 1).map(rect => {
          const left = Math.max(0, Math.floor(rect.left))
          const right = Math.min(ink.width, Math.ceil(rect.right))
          const top = Math.max(0, Math.floor(rect.top))
          const bottom = Math.min(ink.height, Math.ceil(rect.bottom))
          let readable = 0
          for (let y = top; y < bottom; y++) {
            for (let x = left; x < right; x++) {
              const offset = (y * ink.width + x) * 4
              const a = luminance(ink.data, offset)
              const b = luminance(background.data, offset)
              if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= minimumContrast) readable++
            }
          }
          return { text: node.textContent.trim(), minimumContrast, readable, area: (right - left) * (bottom - top) }
        })
      }),
    )
  }, { selector: heroText, withInk: withInk.toString('base64'), withoutInk: withoutInk.toString('base64') })
  expect(lines.length, `${name} painted text lines`).toBeGreaterThanOrEqual(5)
  for (const { text, minimumContrast, readable, area } of lines) {
    expect(readable, `${name} "${text}" pixels at ${minimumContrast}:1 contrast`).toBeGreaterThanOrEqual(Math.max(1, area * 0.02))
  }
}

async function checkHero(page, { touch, screenshot }) {
  const hero = page.locator('#case')
  const title = hero.getByRole('heading', { level: 1, name: 'The pitch, in your hand.' })
  const index = hero.getByRole('link', { name: 'Open the Pitch Index', exact: true })
  const study = hero.getByRole('link', { name: 'Study this grip', exact: true })
  await expect(title).toBeInViewport({ ratio: 1 })
  await expect(hero.locator('.v2-hero-lede')).toBeInViewport({ ratio: 1 })
  await expect(title.locator('em')).toHaveCSS('color', 'rgb(238, 207, 164)')
  await expect(hero.locator('.archive-case-atmosphere')).toHaveCSS('opacity', touch ? '0.12' : '0.3')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2)

  await expect(index).toHaveAttribute('href', '/repertoire')
  await expect(study).toHaveAttribute('href', '/pitch/four-seam#grip-lab')
  const minSize = touch ? 44 : 24
  for (const action of [index, study]) {
    await expect(action).toBeInViewport({ ratio: 1 })
    const { width, height } = await action.boundingBox() ?? {}
    expect(width).toBeGreaterThanOrEqual(minSize)
    expect(height).toBeGreaterThanOrEqual(minSize)
    // The browser hit-tests the control in addition to measuring its box.
    if (touch) await action.tap({ trial: true })
    else await action.click({ trial: true })
    await expect(action).toHaveCSS('isolation', 'isolate')
    expect(await action.evaluate(el => Number(getComputedStyle(el, '::after').zIndex))).toBeLessThan(0)
  }
  expect(await index.evaluate(el => Number(getComputedStyle(el, '::before').zIndex))).toBeLessThan(0)
  await checkPaintedText(hero, screenshot, touch ? 'iPhone emulation' : 'Desktop')
  return { study }
}

async function failRequests(page, pattern) {
  let failed = 0
  await page.route(pattern, async route => {
    failed++
    await route.abort('failed')
  })
  return () => failed
}

try {
  await scenario('iphone-slow-grip-network', iphone, async page => {
    // Without scripts, the React fallback chain cannot hide a missing first frame.
    const attempts = await failRequests(page, curatedPoster)
    await failRequests(page, curatedMotion)
    await page.route('**/assets/*.js', route => route.abort('failed'))
    await page.route('**/assets/*.css', route => route.abort('failed'))
    await openPage(page)
    const grip = page.locator('#case .rfx-grip')
    await expect(page.locator('#case h1')).toBeInViewport()
    await expect(grip).toBeInViewport()
    await expect.poll(attempts).toBeGreaterThan(0)
    expect(await grip.locator('img').evaluate(img => img.naturalWidth)).toBe(0)
    const frame = await grip.screenshot({ scale: 'css', path: join(output, 'iphone-slow-grip.png') })
    const lightFraction = await page.evaluate(async encoded => {
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0, 100, 100)
      image.close()
      const pixels = context.getImageData(25, 25, 50, 50).data
      let light = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] > 100 && pixels[i + 1] > 100 && pixels[i + 2] > 100) light++
      }
      return light / 2500
    }, frame.toString('base64'))
    expect(lightFraction, 'The ball and fingers paint while external media is unavailable').toBeGreaterThan(0.2)
  })

  await scenario('iphone-prerendered-poster', iphone, async page => {
    await page.route('**/assets/*.js', route => route.abort('failed'))
    await page.route(curatedMotion, route => route.abort('failed'))
    await openPage(page)
    await loadedPoster(page.locator('#case .rfx-grip'), curatedPoster)
    for (const layer of await page.locator('#case .v2-enter').all()) {
      await expect(layer).toHaveCSS('animation-name', 'none')
    }
    await capture(page, 'iphone-prerendered-poster')
  })

  await scenario('iphone-defers-offscreen-media', iphone, async page => {
    const offscreenAssets = new Set()
    const libraryClip = /\/grips\/(?:four-seam|twelve-six)-grip\.(mp4|webm)$/
    const seamModelChunk = /\/assets\/(?:three-core|react-three|three-support|AlignedSeamScene|BallScene)-[^/]+\.js$/
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (libraryClip.test(path) || seamModelChunk.test(path)) offscreenAssets.add(path)
    })
    await openPage(page)
    await playingClip(page.locator('#case .rfx-grip'), curatedMotion)
    expect([...offscreenAssets], 'The first screen leaves offscreen clips and 3D assets unloaded').toEqual([])

    const discovery = page.locator('.archive-discovery .rfx-grip')
    await discovery.scrollIntoViewIfNeeded()
    await playingClip(discovery, libraryClip)

    const bridge = page.locator('#refraction')
    const seamStage = bridge.locator('.archive-seam-stage')
    expect([...offscreenAssets].filter(path => seamModelChunk.test(path))).toEqual([])
    await seamStage.scrollIntoViewIfNeeded()
    await expect(seamStage.locator('svg.archive-seam-drawing')).toBeVisible()
    if (await bridge.getAttribute('data-webgl') === 'true') {
      const model = seamStage.locator('.archive-seam-model[data-ready="true"]')
      await expect(model.locator('canvas')).toBeVisible({ timeout: 15_000 })
      await expect(model).toHaveCSS('opacity', '1')
    }
    await capture(page, 'iphone-seam-exhibit')
  })

  await scenario('iphone-scroll-composition', iphone, async page => {
    await openPage(page)
    await expect(page.locator('#case .rfx-grip-poster')).toHaveClass(/\bis-loaded\b/)
    await expect(page.locator('.masthead-glass')).toHaveCSS('backdrop-filter', 'none')
    await expect(page.locator('.grain-overlay')).toHaveCSS('mix-blend-mode', 'normal')
    for (const section of ['#case', '#set']) {
      const texture = await page.locator(section).evaluate(el => getComputedStyle(el, '::after').animationName)
      expect(texture, 'Scrolling should not repaint a full-section texture').toBe('none')
    }
    await expect(page.locator('#case .rfx-card')).toHaveCSS('animation-name', 'none')
    await expect(page.locator('#case .rfx-card canvas')).toHaveCount(0)
    for (const selector of ['#case', '.archive-discovery', '#set']) {
      const card = page.locator(selector + ' .rfx-card').first()
      for (const surface of [card, card.locator('.rfx-field')]) {
        await expect(surface).not.toHaveCSS('background-image', /feTurbulence/)
      }
      expect(await card.evaluate(el => getComputedStyle(el.querySelector('.rfx-field'), '::after').animationName)).toBe('none')
    }
    const heading = page.getByRole('heading', { name: 'Every grip opens a story.' })
    await heading.scrollIntoViewIfNeeded()
    await expect(heading).toBeInViewport({ ratio: 1 })
    await capture(page, 'iphone-first-section')
    const card = page.locator('#set .v2-flip').first()
    await card.scrollIntoViewIfNeeded()
    await expect(card).toHaveCSS('animation-name', 'none')
    await expect(card).toBeInViewport({ ratio: 1 })
    const front = card.locator('.v2-face:not(.v2-face-back)')
    const back = card.locator('.v2-face-back')
    await expect(front).toBeVisible()
    await expect(back).toBeHidden()
    await capture(page, 'iphone-filed-card')
    const flip = page.locator('#set').getByRole('button', { name: /Flip Four-seam to its sourced back/i })
    await flip.tap()
    await expect(back).toBeVisible()
    await expect(front).toBeHidden()
    await capture(page, 'iphone-filed-card-source')
  })

  await scenario('desktop-motion', desktop, async page => {
    await openPage(page)
    const stage = page.locator('#case .rfx-grip')
    await loadedPoster(stage, curatedPoster)
    const video = await playingClip(stage, curatedMotion)
    await expect.poll(() => video.evaluate(el => el.ended)).toBe(true)
    await checkHero(page, { touch: false, screenshot: 'desktop-motion-settled' })
    await page.locator('#case').getByRole('link', { name: 'Open the Pitch Index', exact: true }).click()
    await expect(page).toHaveURL(/\/repertoire\/?$/)
  })

  await scenario('iphone-motion-and-media-error', iphone, async page => {
    const invalidMedia = '/presentation/webkit-acceptance-invalid.mp4'
    const failedMedia = await failRequests(page, new URL(invalidMedia, origin).href)
    await openPage(page)
    const stage = page.locator('#case .rfx-grip')
    await loadedPoster(stage, curatedPoster)
    const video = await playingClip(stage, curatedMotion)
    await expect.poll(() => video.evaluate(el => el.ended)).toBe(true)
    await checkHero(page, { touch: true, screenshot: 'iphone-motion-settled' })
    // Fail the already-visible element's next resource selection. WebKit emits
    // a real media error while the component still owns the original element.
    await video.evaluate((el, src) => { el.src = src }, invalidMedia)
    await expect.poll(failedMedia).toBeGreaterThan(0)
    await expect(video).toHaveCount(0)
    await loadedPoster(stage, curatedPoster)
    await capture(page, 'iphone-media-error-recovered')
  })

  await scenario('iphone-reduced-motion', { ...iphone, reducedMotion: 'reduce' }, async page => {
    await openPage(page)
    const hero = page.locator('#case')
    const stage = hero.locator('.rfx-grip')
    await loadedPoster(stage, curatedPoster)
    await expect(stage.locator('video')).toHaveCount(0)
    for (const entrance of await hero.locator('.v2-enter').all()) {
      await expect(entrance).toHaveCSS('animation-name', 'none')
      await expect(entrance).toHaveCSS('opacity', '1')
    }
    const { study } = await checkHero(page, { touch: true, screenshot: 'iphone-reduced-motion' })
    await study.tap()
    await expect(page).toHaveURL(/\/pitch\/four-seam\/?#grip-lab$/)
    await expect(page.locator('#grip-lab')).toBeInViewport()
  })

  for (const { name, blocked, fallback } of [
    { name: 'iphone-video-blocked', blocked: [], fallback: curatedPoster },
    { name: 'iphone-library-poster', blocked: [curatedPoster], fallback: fourSeamPoster },
    { name: 'iphone-brand-seal', blocked: [curatedPoster, fourSeamPoster], fallback: seal },
    { name: 'iphone-warm-stage', blocked: [curatedPoster, fourSeamPoster, seal] },
  ]) {
    await scenario(name, iphone, async page => {
      const faults = await Promise.all([curatedMotion, ...blocked].map(pattern =>
        failRequests(page, typeof pattern === 'string' ? new URL(pattern, origin).href : pattern),
      ))
      await openPage(page)
      const stage = page.locator('#case .rfx-grip')
      for (const count of faults) {
        await expect.poll(count, 'The asset fault was exercised').toBeGreaterThan(0)
      }
      await expect(stage.locator('video')).toHaveCount(0)
      if (fallback) {
        const poster = await loadedPoster(stage, fallback)
        if (fallback === seal) await expect(poster).toHaveCSS('object-fit', 'contain')
      } else {
        const poster = stage.locator('img.rfx-grip-poster')
        await expect(poster).toHaveAttribute('src', seal)
        await expect.poll(() => poster.evaluate(img => img.complete && img.naturalWidth === 0)).toBe(true)
        await expect(poster).toHaveCSS('opacity', '0')
        await expect(stage).toHaveCSS('background-image', /rgb\(46, 36, 26\).*rgb\(29, 22, 16\)/)
      }
      await capture(page, name)
    })
  }

  await scenario('iphone-chapter-clip-switch', iphone, async page => {
    const failedPoster = await failRequests(page, new URL(fourSeamPoster, origin).href)
    const failedVideo = await failRequests(page, /\/grips\/four-seam-grip\.(mp4|webm)$/)
    await openPage(page, '/pitch/four-seam/')
    const stage = page.locator('main .rfx-grip').first()
    await expect.poll(failedPoster).toBeGreaterThan(0)
    await expect.poll(failedVideo).toBeGreaterThan(0)
    await loadedPoster(stage, seal)
    await expect(stage.locator('video')).toHaveCount(0)
    // WebKit's timeOrigin readings can drift by a few milliseconds. Hold the
    // document itself so a reload still fails even when it is very fast.
    const originalDocument = await page.evaluateHandle(() => document)
    await page.getByRole('navigation', { name: 'Pitch chapters' }).getByRole('link', { name: /next specimen.*two-seam/i }).tap()
    await expect(page).toHaveURL(/\/pitch\/two-seam\/?$/)
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toHaveCount(1)
    await expect(heading).toHaveText('Two-seam fastball')
    expect(await originalDocument.evaluate(original => original === document), 'Chapter switch stays in the same document').toBe(true)
    await originalDocument.dispose()
    await stage.scrollIntoViewIfNeeded()
    await loadedPoster(stage, twoSeamPoster)
    await playingClip(stage, /\/grips\/two-seam-grip\.(mp4|webm)$/)
    await capture(page, 'iphone-chapter-clip-switch')
  })
} finally {
  await browser.close()
  await writeFile(join(output, 'results.json'), JSON.stringify({
    origin,
    browser: 'Playwright WebKit',
    mobile: 'iPhone 13 emulation, 390×844 CSS px',
    physicalIPhoneSafari: 'unverified',
    results,
  }, null, 2))
  console.log(`WebKit evidence: ${output}`)
}
