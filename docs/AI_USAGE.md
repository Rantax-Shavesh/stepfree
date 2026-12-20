# AI usage

We used an AI coding assistant while building StepFree for Cosmo Hacks 2026. This page records what we used it for and how we checked its work.

## Tools used

| Tool | What we used it for |
| --- | --- |
| OpenCode with SubQ | Scaffolding the Next.js app, pair programming on the UI and routing code, generating tests, and drafting documentation |

## How we used it

- **Scaffolding:** setting up the Next.js app structure, TypeScript types, and Tailwind styling.
- **Pair programming:** iterating on the route panel, the SVG floor plan, and the A\* implementation in `lib/graph.ts`.
- **Test generation:** writing the Vitest cases in `tests/graph.test.ts` for same-floor routes, cross-floor routes, elevator outages, stairs fallback, and edge cases.
- **Documentation:** drafting this README-adjacent material and the submission checklist.

## Review

Every AI-assisted change was read and reviewed by the developer before it landed. The developer can explain the routing algorithm (A\* over the school graph, with stairs and other inaccessible edges skipped in step-free mode) and walk through the code.

## Additional tools log

Record any other AI tools used later in the project here.

| Tool | Purpose | Date |
| --- | --- | --- |
| _None yet_ | | |
