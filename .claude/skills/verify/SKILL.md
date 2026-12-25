---
name: verify
description: "Check a change to Pitch Atlas by running the built site and trying to break it. Use before merging or releasing anything a visitor sees, but not for docs or tests alone."
---

Run everything from the repo root.

1. Build: `npm run build`
2. Serve it and keep it running: `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`
3. Run the browser smoke: `npm run test:preview:browser -- http://127.0.0.1:4173` (30 checks, about 90 seconds). Then run `npm run typecheck`, `npm run lint` and `npm test`.
4. Open the pages the change touches, at 1440 and 390 px wide, and try to break it: drag and scroll the ball hard, reload partway down the page, go Back, tab through by keyboard, reduced motion, WebGL off (the page must still teach the grip), a filter that matches nothing.
   **The local site talks to the live database.** Read anything, but send nothing: no post, upload, report, reaction or Support message. To test writing, build with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` pointing at another project.
5. Look at the screenshots, right edge first, and read the console. The page hides anything too wide, so text can be cut off mid-word while the smoke run and a sideways-scroll check both pass. For the ball or the seam, compare the 3D view, the flat drawing and the no-WebGL version; they must agree.
6. Say what you ran, what a visitor now sees and what you couldn't check. If it didn't build or start, give the error.

Reading failures:
- The local preview answers 200 for any address, `/pitch/not-a-pitch` included, so a status code proves nothing. Read the page. Real missing pages and redirects only show on a Cloudflare preview.
- Everything red at once is the setup. Read the first error; it's usually a missing browser (`npx playwright install chromium`).
- Before blaming the change, run the failing check on `main`. As of December 25, 2026, `npm run test:archive:browser -- http://127.0.0.1:4173` fails there: it waits for a "Sourced cue comparison" region the site no longer has.
