# Career Dashboard status

## Current

- The local Product Design demo adds a six-month planner and a stage-aligned application Sankey. Application records track a submission date, reached gates, decision dates, and submission or feedback notes. Recorded company policies provide scoped reapplication review dates.
- The calendar distinguishes scheduled events and recorded deadlines from suggestions. The funnel counts documented gate visits and retains earlier application attempts. Private workspaces use the same configurable schema outside the repository.

## Verified locally

- Type checking, production build, and 12 data tests passed with Node.js 24. The data tests cover month boundaries, overlapping rejection dates, policy scope, earlier storage, aligned stage tops, and independent applications.
- 14 Chrome browser checks passed across desktop and mobile emulation. They cover calendar interaction, funnel filtering, keyboard focus, automated accessibility checks, application edits and reload, the dropdown chevron inset, alternate workspaces, and the baseline relationship and interview flows. Two viewport-independent checks ran once on desktop.
- Inspected desktop and mobile renders. The main ribbons align at the top, exits take separate tracks below bypassed gates, and scroll cues identify offscreen columns on narrow screens.
- The production bundle was checked for demo-only inputs and omission of the local workspace endpoint.

## Verified published

- [GitHub Pages](https://chriszyu.github.io/career-dashboard/) was deployed from `9edec62`. The [deployment](https://github.com/chriszyu/career-dashboard/actions/runs/48091076674) passed its build and publish jobs. The downloaded Pages artifact matched the locally audited build.
- Both README stories, bookmarked interview reload, keyboard focus, and the automated accessibility checks passed on live Pages in desktop Chrome and mobile emulation. The desktop check also verified edits and reset across tabs.

## Pending

- Publish and smoke-test the current planner and funnel revision on GitHub Pages.
- In-product onboarding is a future feature.
