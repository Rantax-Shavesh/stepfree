# StepFree build status

StepFree is complete through cycle 5 (Cosmo Hacks 2026): step-free A\* routing across floors, elevator outage simulation, issue reports, the map editor, shareable URLs, an installable offline PWA with an install prompt, a captioned demo video and GitHub Pages deployment. All five cycles are done, the working tree currently passes 10 test files with 68 tests, and both the local build and the GitHub Pages export build succeed.

## Wave stats

| Cycle | Builder | Skills used | What changed | Verification | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | PWA builder | `nextjs-developer`, Cold Vault `progressive-web-app` | Web manifest metadata route (`app/manifest.ts`), hand-written `public/sw.js` (app-shell precache, network-first navigation with offline fallback, cache-first build assets and floor plans, base-path aware) and `components/ServiceWorkerRegister.tsx` (production-only registration, update flow, dev cleanup). | `npm.cmd test`, `npm.cmd run build`; `/manifest.webmanifest` emitted by the export. | Done |
| 2 | PWA hardening fixer | Cold Vault `progressive-web-app` | Hardened the worker against the audit findings: navigation cache keys strip query/hash, network timeout with cache fallback, 503 instead of a rejected `respondWith`, `activate` deletes only `stepfree-*` caches, and the base path is derived from the registration scope rather than hard-coded. | `node --check public/sw.js`, `npm.cmd test`, Pages export build. | Done |
| 3 | UI builder | `nextjs-developer`, `frontend-design` | UX upgrades: quick route presets, copy link with a manual-copy fallback, elevator outage visualization with the honest "no step-free route" panel, and the mobile layout (stacked panels, route framing, larger touch targets). | `npm.cmd test`, `npm.cmd run build`. | Done |
| 4 | Docs/presentation fixer | `code-documenter` | README, ARCHITECTURE, TASKS and STATUS rewritten to match the code, 1920x1080 screenshots (`docs/screenshots/`), and the captioned demo video (`demo.mp4`, `demo.srt`). | Relative links checked; `npm.cmd test` (5 files, 41 tests); screenshots captured at 1920x1080. | Done |
| 5 | Install/offline UX builder | `nextjs-developer`, Cold Vault `progressive-web-app`, `frontend-design` | Rasterized the app mark into PNG icons (`public/icons/icon-192.png`, `icon-512.png`, maskable `icon-maskable-512.png`, plus `app/apple-icon.png` 180x180), listed them in `app/manifest.ts` with iOS `appleWebApp` metadata, mounted `InstallPrompt` (beforeinstallprompt, hidden when standalone or dismissed) and `OfflineIndicator` ("Offline - routes still work") in the header, added component tests, and made `sw.js` precache both floor plans and the manifest icons explicitly. | `npm.cmd test` (10 files, 68 tests), `npm.cmd run build`, Pages export build; PNG dimensions checked; Playwright header checks for online, offline and installable states. | Done |

## Next targets

- Check the service worker in a browser on the deployed URL: install, offline reload and the update flow (the PWA is in the repo; it is live only after the next Pages deploy).
- Owner actions: upload the demo video to YouTube, submit on Devpost, submit workshop attendance forms.
