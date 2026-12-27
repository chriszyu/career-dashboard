# Career Dashboard status

## Current

- The six-month planner starts on the browser’s local date and advances after midnight. Its calendar uses previous and next carousel controls and adapts the number of visible months to the available width. Monthly hiring outlooks in the plan show budget assumptions, comparable historical observations, and disagreement or missing evidence when applicable.
- Network shows five-dot relationship warmth beside each person’s name. Reviewed interviews show a five-dot summary of the rated debrief dimensions and have four fictional examples. Selected navigation icons use a solid variant.
- Companies shows manual ranks within current and future horizons and three calibrated evidence bars. The benchmark company provides a reference tick for assessed dimensions. Application history search narrows the live funnel selection without changing its counts.
- The demo uses fictional people, companies, priority judgments, and hiring data. The README opens with a captioned product tour of interview ratings, company rankings, application history, the planner, and Network. The workspace guide documents customization.
- A toolbar **Workspace** switcher lets visitors and maintainers self-serve directly on the hosted app using local folders (File System Access API with automatic disk save, external-edit reload, and conflict protection) or universal JSON import/export backed by IndexedDB, plus blank starter templates.

## Verified locally

- Type checking, the production build, `npm run verify:public`, and 23 data/workspace-I/O tests passed with Node.js 24. Checks cover date bounds, comparative history, seasonality thresholds and conflict, ranked horizons, legacy workspace edits, application history, starter templates, JSON bundle/pair imports, and folder write-back conflict detection.
- 27 Chrome checks passed across desktop and mobile emulation (3 viewport-independent checks ran once on desktop). Coverage includes carousel boundaries, Page Up and Page Down across partial months, focus after resize, local midnight rollover, reviewed fixture ratings, warmth column order, independent funnel filtering, external `dev:local` loading, and browser-native Workspace JSON import/reload persistence/demo return with zero axe WCAG 2.1 AA violations.
- Inspected desktop and mobile renders of the Workspace switcher badge and dialog alongside Overview. Automated accessibility checks passed on all covered routes and dialogs. Physical devices, Safari manual testing, and spoken screen-reader behavior were outside this verification.
- `scripts/check-public-build.mjs` confirmed the production build (`dist/`, 3 files) includes only authored fictional records and no local dev workspace endpoint.

## Verified published

- [GitHub Pages](https://chriszyu.github.io/career-dashboard/) was deployed from `cd7f6f1`. The [deployment](https://github.com/chriszyu/career-dashboard/actions/runs/48206525239) passed, and the downloaded Pages artifact and all three live files matched the locally audited fictional build.
- At 1440, 720, and 412 CSS pixels, verified carousel navigation without horizontal scrolling, warmth column order, four reviewed examples, and the original funnel count.
- Verified the 54.6-second tour plays inline on GitHub. The public MP4 matches the reviewed original. The [pull request check](https://github.com/chriszyu/career-dashboard/actions/runs/48206362475) passed before merge.

## Discoverability update (pending review)

- Added generated structural input JSON Schemas in docs/schemas, a static public about page, sitemap, llms.txt and descriptive page metadata. Runtime checks remain authoritative; no personal workspace JSON is included in the build.
- Local verification: schema generation/check and both fictional fixtures passed Draft 2020-12 validation; npm test (24 tests), npm run build and npm run verify:public passed. Browser render verification is pending because Chromium is unavailable in this environment. Published status remains unchanged pending merge and deployment.

## Pending

- In-product onboarding is a future feature.
