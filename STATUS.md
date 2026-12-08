# Career Dashboard status

## Current

- The Product Design demo includes a six-month planner and a stage-aligned Sankey in Application history. Applied branches show recorded cold, referral, inbound recruiter, inbound hiring team, recruiter submission, and unrecorded sources. Application records retain dated submissions, reached gates, decisions, notes, and scoped reapplication policy reviews.
- Interviews groups Upcoming, Needs debrief, and Reviewed. Confirmed rounds support a three-dimension debrief and one practice step, which can appear on an upcoming comparable round. Interview attendance and debriefs are independent of recorded application progress.
- Companies compares exactly three configurable dimensions, with dated assessments, evidence, people, and roles in each company profile. Overview includes a dated, fictional Market pulse and a qualitative outlook alongside the planner. The README walks through all three features and the local-workspace configuration.

## Verified locally

- Type checking, the production build, and 16 data tests passed with Node.js 24. Coverage includes the validated company rubric, legacy edits, independent debriefs and application history, complete-month market comparisons, planner dates, reapplication policy scope, funnel alignment, and source comparisons.
- 20 Chrome browser checks passed across desktop and mobile emulation. They exercise cancellation and restoration, keyboard and edit focus, feedback validation, persisted debriefs with unchanged funnel counts, three-dimension comparison, renamed criteria, missing and incomparable market data, expired deadlines, the alternate workspace, and relationship and application history workflows. Two viewport-independent checks ran once on desktop.
- Inspected the rendered Interviews, debrief, Companies, and Market pulse views on desktop and mobile. Automated accessibility checks passed. Physical-device and spoken screen-reader behavior were outside this local verification.
- Inspected the production artifacts and public fixture changes. The build bundles the authored fictional workspace and omits the local workspace endpoint.

## Verified published

- [GitHub Pages](https://chriszyu.github.io/career-dashboard/) was deployed from `9edec62`. The [deployment](https://github.com/chriszyu/career-dashboard/actions/runs/48091076674) passed its build and publish jobs. The downloaded Pages artifact matched the locally audited build.
- Both README stories, bookmarked interview reload, keyboard focus, and the automated accessibility checks passed on live Pages in desktop Chrome and mobile emulation. The desktop check also verified edits and reset across tabs.

## Pending

- Deploy and smoke-test the current revision through the manual GitHub Pages workflow.
- In-product onboarding is a future feature.
