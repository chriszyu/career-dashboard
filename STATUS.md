# Career Dashboard status

## Current

- Product Design demo with a relationship-first Overview, Network, Pipeline, and Companies. The local workspace uses the same validated record model.
- Static Pages workflow deploys the fictional build from `main` when run manually. Real workspace files live outside the checkout.

## Verified locally

- Type checking, production build, and six workspace tests passed with Node.js 24.
- Chrome browser tests passed at 1440px desktop and 393px emulated mobile widths. They exercised both README stories, hash routes on the Pages subpath, keyboard focus, reload and reset, and automated accessibility checks on the main views and conversation dialog.
- The desktop suite verified that edits and reset stay in sync across tabs. A separate Customer Success workspace loaded from outside the repository, exposed an invalid reference, and kept a long custom stage label within a 320px layout.
- The production artifact contains the static page, CSS, and bundled demo. The local workspace reader is absent from the artifact.

## Verified published

- [GitHub Pages](https://chriszyu.github.io/career-dashboard/) was deployed from `9edec62`. The [deployment](https://github.com/chriszyu/career-dashboard/actions/runs/48091076674) passed its build and publish jobs. The downloaded Pages artifact matched the locally audited build.
- Both README stories, bookmarked interview reload, keyboard focus, and the automated accessibility checks passed on live Pages in desktop Chrome and mobile emulation. The desktop check also verified edits and reset across tabs.

## Pending

- In-product onboarding is a future feature.
