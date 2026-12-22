# Accessibility checks

Developer notes for verifying StepFree's accessibility claim. The user-facing
statement is at `/accessibility` (`app/accessibility/page.tsx`); this file records
how it was checked and what is still open. Update both together whenever the UI
changes.

## Automated axe audit

Axe-core is injected from the CDN into the running app, so nothing extra needs to
be installed.

1. Start the dev server: `npm.cmd run dev -- -p 3213` (Windows; `npm run dev -- -p 3213` elsewhere).
2. Open the app and run the audit for each target below - either paste the
   snippet in the browser devtools console or drive it with Playwright.

Console snippet (on any page, including with a dialog open):

```js
const s = document.createElement("script");
s.src = "https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js";
s.onload = async () => {
  const result = await axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"] },
  });
  console.table(result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })));
  console.log(result.incomplete.map((v) => ({ id: v.id, nodes: v.nodes.length })));
};
document.head.append(s);
```

With Playwright (global install on this machine:
`$env:NODE_PATH="D:\TQB_STUDIO\tools\npm-global\node_modules"`), the four targets are:

| Target | How to reach it |
| --- | --- |
| Route planner | `/` |
| Report dialog | `/`, then the **Report** button in the left panel |
| QR dialog | `/`, **Edit map**, select a place on the plan, **Share / QR** |
| Accessibility statement | `/accessibility` |

Inject axe after each navigation (the page reloads drop it) and re-run
`axe.run(document)` with the dialog open for the dialog targets. In dev mode the
Next.js dev-tools overlay (`nextjs-portal`) also shows up in the tab order; it is
not part of the app and is ignored in the results.

## Keyboard walkthrough

No mouse or touch - Tab, Shift+Tab, Enter, Space, arrows and Escape only:

- [ ] Tab from the top: every stop has a visible focus indicator and a readable name (quick routes, From/To, swap, toggles, Play route, Copy link, Print route, Report, floor tabs, Edit map, zoom controls, footer links).
- [ ] Open the report dialog from the keyboard: focus starts on the "Where" select, Tab never leaves the dialog, Escape closes it, focus returns to **Report**.
- [ ] Open the QR dialog from the map editor: focus starts on the Link field, Tab stays inside, Escape returns focus to **Share / QR**.
- [ ] In the editor, a place is focusable, Enter selects it, arrow keys nudge it.
- [ ] Route status changes (route found / no route / copied) are announced by a live region, not only shown visually.
- [ ] With reduced motion enabled (`prefers-reduced-motion: reduce`), the route line does not animate.

## Print check

The print stylesheet keeps only `#print-root` (route card, QR door sign) on paper.

- [ ] Plan a route, print preview: only the route card shows, not the app behind it.
- [ ] Open the QR dialog, print preview: only the door sign shows.

In Playwright: `await page.emulateMedia({ media: "print" })`, then check that
`getComputedStyle(document.getElementById("print-root")).display` is `block` and
that every other `document.body` child is `display: none`.

## Current results

Last run: 22 December 2026, axe-core 4.10.2, Chromium 1280×900, desktop.

| Target | Violations | Incomplete | Passes |
| --- | --- | --- | --- |
| Route planner (`/`) | 0 | 1 (color-contrast, 25 nodes) | 28 |
| Report dialog | 0 | 1 (color-contrast, 27 nodes) | 28 |
| QR dialog | 0 | 1 (color-contrast, 26 nodes) | 29 |
| Accessibility statement | 0 | 1 (color-contrast, 2 nodes) | 25 |

- The colour-contrast incompletes are elements drawn over the dotted page
  background or the floor plan image, where axe cannot determine the effective
  background. The main pairs were computed by hand and pass AA:
  `#5E6E64` (muted) on `#F4F6F1` = 4.96:1, on `#FFFFFF` = 5.40:1; `#13251E` (ink)
  on both is above 14:1; `#0B7A55` (route) on white = 5.34:1.
- Keyboard: both dialogs trapped focus for the full walkthrough and returned it
  to their trigger on Escape; every app tab stop had a visible focus indicator.
- Print: `#print-root` was the only visible body child and contained the route
  card.

## Still unverified

- Screen readers (NVDA, JAWS, VoiceOver, TalkBack) - markup was written for them,
  none has been listened to.
- Mobile browsers and touch, including the SVG map interactions.
- 400% zoom / reflow, text-spacing overrides and forced-colors mode.
- Manual contrast of every hover/disabled/empty state (axe only decides some).
- Dark mode: the app is light-only.

The statement page claims only what is in the table above. When one of these is
tested, record the result here and update the page (and its "Last reviewed"
date) in the same change.
