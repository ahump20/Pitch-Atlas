import { configDefaults, defineConfig } from 'vitest/config'
import type { Plugin, ResolvedConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import reactSsg from 'vite-plugin-react-ssg'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'
import { copyFile, writeFile, readFile, readdir } from 'node:fs/promises'
import { renderSitemapXml } from './src/lib/sitemap'
import { pitchAliasRedirects } from './src/lib/pitch-aliases'
import { PRESENTATION_MEDIA } from './src/data/media/presentation'

/*
  Post-prerender artifacts. Runs after vite-plugin-react-ssg's closeBundle (plugin
  order is execution order), once every route HTML file exists:

  - sitemap.xml is generated from the same data arrays the prerender paths come
    from (src/lib/sitemap.ts), so it cannot drift the way the old hand-written
    public/sitemap.xml did. No lastmod — a build date is not a content date.
  - 404.html is copied from the prerendered /404 route (the NotFound view; the
    splat route is listed by hand in react-ssg.config.ts). With the _redirects
    SPA catch-all removed, Cloudflare Pages serves this file with a real 404
    status for unknown paths instead of a 200 app shell.
*/
function postBuildArtifacts(): Plugin {
  let resolved: ResolvedConfig
  return {
    name: 'pitch-atlas-post-build-artifacts',
    apply: 'build',
    configResolved(config) {
      resolved = config
    },
    async closeBundle() {
      if (resolved.build.ssr) return
      const outDir = path.resolve(resolved.root, resolved.build.outDir)
      await writeFile(path.join(outDir, 'sitemap.xml'), renderSitemapXml())
      await copyFile(path.join(outDir, '404', 'index.html'), path.join(outDir, '404.html'))

      // Append the data-derived name aliases to the copied _redirects. A filed
      // pitch reached by its full name or a common alias (/pitch/four-seam-fastball)
      // 301s to its canonical specimen (/pitch/four-seam) instead of the 404. The
      // block is generated from REPERTOIRE, so it can never drift from the data; a
      // 301 can only live in _redirects, never in a prerendered stub (which would
      // serve 200 and break the prerender-integrity contract).
      const redirectsPath = path.join(outDir, '_redirects')
      const base = await readFile(redirectsPath, 'utf8')
      const block = pitchAliasRedirects()
      if (block) {
        const trimmed = base.replace(/\s+$/, '')
        await writeFile(
          redirectsPath,
          `${trimmed}\n\n# Name-based /pitch aliases (generated from REPERTOIRE — do not hand-edit).\n${block}\n`,
        )
      }

      // Keep 3D vendor preloads out of the shared prerendered head. The chunk
      // split and viewport-gated scene mounts keep the imports on demand.
      const stripThreePreload = (html: string) =>
        html.replace(/<link\b[^>]*\bmodulepreload\b[^>]*>/g, (tag) =>
          /(?:three-core|react-three|three-support)-[\w-]*\.js/.test(tag) ? '' : tag,
        )
      const walkHtml = async (dir: string): Promise<string[]> => {
        const entries = await readdir(dir, { withFileTypes: true })
        const nested = await Promise.all(
          entries.map((e) => {
            const full = path.join(dir, e.name)
            if (e.isDirectory()) return walkHtml(full)
            return Promise.resolve(e.name.endsWith('.html') ? [full] : [])
          }),
        )
        return nested.flat()
      }
      // Ship the first grip with the home document. This style survives the
      // client replacing the prerendered tree, even on a stalled connection.
      const poster = PRESENTATION_MEDIA.homeGripStill.variants.desktop.src
      const still = await readFile(path.join(outDir, poster), 'base64')
      const firstGrip = `<style>#case .rfx-grip{--first-grip:url(data:image/webp;base64,${still})}</style>`
      for (const file of await walkHtml(outDir)) {
        const html = await readFile(file, 'utf8')
        let next = stripThreePreload(html)
        if (file === path.join(outDir, 'index.html')) {
          // Let Safari paint the prerendered home even when asset requests
          // stall. Keep Vite's stylesheet order and root-relative asset URLs.
          const styles = next.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/assets\/[\w.-]+\.css)"[^>]*>/g)
          for (const [link, href] of styles) {
            const css = await readFile(path.join(outDir, href), 'utf8')
            next = next.replace(link, () => `<style>${css}</style>`)
          }
          next = next.replace('</head>', firstGrip + '</head>')
        }
        if (next !== html) await writeFile(file, next)
      }
    },
  }
}

// Static build for Cloudflare Pages. The site is a traditional Vite React SPA;
// vite-plugin-react-ssg (apply: 'build' only, so it never touches dev or tests)
// prerenders a real HTML file per route after the build for SEO and first paint.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    reactSsg(),
    postBuildArtifacts(),
    // Offline support for a LIVE, prerendered site. The live build always wins
    // online (NetworkFirst for navigation), only the immutable hashed bundles are
    // precached, and a waiting version activates at the visitor's next route
    // change (registerType 'prompt'). That keeps an installed visitor current
    // without interrupting the page in front of them. manifest:false keeps the hand-written
    // public/site.webmanifest; injectRegister:null because main.tsx registers via
    // the React hook (client-only, never touched by the build-time prerender).
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      manifest: false,
      workbox: {
        // Precache ONLY the content-hashed bundles + self-hosted fonts. NEVER the
        // ~78 prerendered route HTML files — that is the stale-build trap.
        globPatterns: ['assets/**/*.{js,css,woff,woff2}'],
        // Keep every subset on disk for runtime unicode-range (accented names in
        // community content still render), but drop the non-Latin weights from
        // the eager first-visit precache — this site's content is Latin-only.
        // `cyrillic` also covers `cyrillic-ext`; `latin` (no -ext) stays cached.
        // Also drop the lazy 3D vendor chunks (~1.1 MB combined): they load on
        // demand only when a pitch's 3D ball mounts, and `_headers` already gives
        // them immutable year-long HTTP caching — no reason to precache them on a
        // first visit a text reader may never spend in a chapter.
        globIgnores: [
          '**/*-{latin-ext,vietnamese,cyrillic}-*.woff2',
          '**/three-core-*.js',
          '**/react-three-*.js',
          '**/three-support-*.js',
          '**/{AlignedSeamScene,BallScene,FlightLabScene,Studio}-*.js',
          // the specimen inspector and its export compositor load only when a card is
          // opened; React.lazy already gives them their own chunk and stylesheet. The
          // WebM encoder library is a chunk of its own, fetched on the first WebM.
          '**/SpecimenInspector-*.{js,css}',
          '**/webmEncoder-*.js',
        ],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Rolldown can put shared runtime code in a nominally-3D chunk.
            // Cache assets actually requested by a controlled page, so excluding
            // large chunks from eager precache cannot break an offline reload.
            urlPattern: ({ url, request }) => url.origin === self.location.origin &&
              url.pathname.startsWith('/assets/') && ['script', 'style'].includes(request.destination),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pa-loaded-assets',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Pages you've opened read offline; online, the live build always wins.
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pa-pages',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Grip data you've already loaded survives offline, labels intact.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && /supabase\.(co|in)$/.test(url.hostname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pa-supabase-reads',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Same-origin images and posters only. The repository media guard
            // caps each image at 250 KB; 48 entries therefore bounds this cache
            // at 12 MB. Video and narration remain network-required and fall
            // back to their poster / transcript when offline.
            urlPattern: ({ url, request }) =>
              url.origin === self.location.origin && request.destination === 'image',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'pa-images',
              expiration: { maxEntries: 48, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    // The only allowed >500 kB chunk is the lazy Three.js vendor core, pinned by
    // src/test/prerender-integrity.test.ts so this global Vite warning stays useful.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // keep licence comments (/*! ... */, @license): the hand model's MIT notice
        // has to ship with the site, and so do the dependencies' own
        comments: { legal: true },
        strictExecutionOrder: true,
        codeSplitting: {
          // Keep shared dependencies such as React in their automatic chunks.
          // Otherwise the shell imports React through the lazy 3D vendor.
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'three-core',
              test: /node_modules[\\/]three[\\/]/,
              priority: 30,
            },
            {
              name: 'react-three',
              test: /node_modules[\\/]@react-three[\\/]/,
              priority: 25,
            },
            {
              name: 'three-support',
              test: /node_modules[\\/](?:camera-controls|maath|meshline|stats-gl|suspend-react|troika-three-text|troika-worker-utils|use-sync-external-store|zustand)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    css: false,
    restoreMocks: true,
    // The dominant cost is jsdom environment creation (~31s across the suite), paid
    // once per file, so it parallelizes cleanly across a small worker pool. The 3D/R3F code does
    // NOT load in tests: BallStage falls back to the 2D seam schematic when jsdom
    // reports no WebGL, so the lazy BallScene (the sole importer of three/@react-three)
    // is never imported. Two workers keep file parallelism without assuming the test
    // run owns every core. Threads also avoid intermittent fork-worker startup stalls on
    // constrained CI/local runners; the timeout stays as a safety net for async-heavy tests.
    testTimeout: 60000,
    fileParallelism: true,
    pool: 'threads',
    maxWorkers: 2,
    exclude: [
      ...configDefaults.exclude,
      '.claude/**',
      '.codex/**',
      '.qa-shots/**',
      'Pitch-Atlas-iOS/**',
      'Sluggers Hit Card Inspiration examples/**',
      'pitch-atlas-softball/**',
    ],
    // Inline react-tweet so Vite transforms it (and no-ops its bundled CSS module
    // imports under css:false); otherwise Node tries to load .module.css as JS.
    server: { deps: { inline: ['react-tweet'] } },
  },
})
