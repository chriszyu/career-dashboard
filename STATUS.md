# Career Dashboard status

## Current

- The six-month planner starts on the browser’s local date and advances after midnight. Its calendar uses previous and next carousel controls and adapts the number of visible months to the available width. Monthly hiring outlooks in the plan show budget assumptions, comparable historical observations, and disagreement or missing evidence when applicable.
- Network shows five-dot relationship warmth beside each person’s name. Reviewed interviews show a five-dot summary of the rated debrief dimensions and have four fictional examples. Selected navigation icons use a solid variant.
- Companies shows manual ranks within current and future horizons and three calibrated evidence bars. The benchmark company provides a reference tick for assessed dimensions. Application history search narrows the live funnel selection without changing its counts.
- The demo uses fictional people, companies, priority judgments, and hiring data. The README opens with a captioned product tour of interview ratings, company rankings, application history, the planner, and Network. The workspace guide documents customization.

## Verified locally

- Type checking, the production build, and 20 data tests passed with Node.js 24. Checks cover date bounds, comparative history, seasonality thresholds and conflict, ranked horizons, legacy workspace edits, and application history.
- 25 Chrome checks passed across desktop and mobile emulation. They include carousel boundaries, Page Up and Page Down across partial months, focus after resize, local midnight rollover, reviewed fixture ratings, warmth column order, and independent funnel filtering. Three viewport-independent checks ran once on desktop.
- Inspected desktop and mobile renders of the planner, Network, and Reviewed interviews. Reviewed the encoded product tour for caption legibility and accurate fictional examples. Automated accessibility checks passed on the routes covered by the suite. Physical devices and spoken screen-reader behavior were outside this verification.
- Inspected the public fixtures and production build for private records and the local workspace endpoint. The build includes only authored fictional records.

## Verified published

- [GitHub Pages](https://chriszyu.github.io/career-dashboard/) was deployed from `cd7f6f1`. The [deployment](https://github.com/chriszyu/career-dashboard/actions/runs/48206525239) passed, and the downloaded Pages artifact and all three live files matched the locally audited fictional build.
- At 1440, 720, and 412 CSS pixels, verified carousel navigation without horizontal scrolling, warmth column order, four reviewed examples, and the original funnel count.
- Verified the 54.6-second tour plays inline on GitHub. The public MP4 matches the reviewed original. The [pull request check](https://github.com/chriszyu/career-dashboard/actions/runs/48206362475) passed before merge.

## Pending

- In-product onboarding is a future feature.
