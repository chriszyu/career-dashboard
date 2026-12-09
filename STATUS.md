# Career Dashboard status

## Current

- The six-month planner starts on the browser’s local date and advances after midnight. Monthly hiring outlooks in the plan show budget assumptions, comparable historical observations, and disagreement or missing evidence when applicable.
- Network shows five-dot relationship warmth that can be edited in a person profile. Reviewed interviews show a five-dot summary of the rated debrief dimensions. Selected navigation icons use a solid variant.
- Companies shows manual ranks within current and future horizons and three calibrated evidence bars. The benchmark company provides a reference tick for assessed dimensions. Application history search narrows the live funnel selection without changing its counts.
- The demo uses fictional people, companies, priority judgments, and hiring data. The README and workspace guide describe the public flows and customization.

## Verified locally

- Type checking, the production build, and 20 data tests passed with Node.js 24. Checks cover date bounds, comparative history, seasonality thresholds and conflict, ranked horizons, legacy workspace edits, and application history.
- 25 Chrome checks passed across desktop and mobile emulation. They include exact plan start and end dates, local midnight rollover, evidence selection, ranked company search, debrief and warmth indicators, and combined application search and funnel filtering after a cross-tab edit. Three viewport-independent checks ran once on desktop.
- Inspected desktop and mobile renders of the planner, market evidence, Company benchmarks, Network, Reviewed interviews, and application search. Automated accessibility checks passed on the routes covered by the suite. Physical devices and spoken screen-reader behavior were outside this verification.
- Inspected the public fixtures and production build for private records and the local workspace endpoint. The build includes only authored fictional records.

## Verified published

- [GitHub Pages](https://chriszyu.github.io/career-dashboard/) was deployed from `1c5bef6`. The [deployment](https://github.com/chriszyu/career-dashboard/actions/runs/48198905545) passed its build and publish jobs. The downloaded artifact and all three live files matched the audited fictional build.
- Smoke-tested live Chrome at 1440, 720, and 412 CSS pixels. Confirmed the date bounds, monthly historical evidence, day target sizes, five-dot ratings, filled navigation icon, company benchmark, and application history search.
- The [pull request check](https://github.com/chriszyu/career-dashboard/actions/runs/48198752978) passed before merge.

## Pending

- In-product onboarding is a future feature.
