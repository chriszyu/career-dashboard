# Contributing to Career Dashboard

Career Dashboard helps people maintain relationships through a career search. People, conversations, and follow-ups can stand alone or connect to an opportunity. The public Product Design workspace uses fictional data.

## Find a first contribution

- **Report a bug.** Search [open issues](https://github.com/chriszyu/career-dashboard/issues) first. Include the page or route, steps using the fictional demo, expected and observed behavior, and the browser or screen size. A screenshot of the fictional demo helps with visual bugs.
- **Improve a guide or example.** A correction, a clearer walkthrough, or a worked example for another field makes a good first pull request. Use fictional names, companies, and records in any shared example.
- **Propose a feature.** Open an issue for a change to navigation, the workspace format, or a core workflow. Describe the person and task it helps and how you would tell whether it works. This gives maintainers and contributors a chance to agree on scope before implementation.

Keep personal workspaces and copied transcripts outside the repository. Recreate issues with the fictional demo before sharing screenshots, recordings, logs, or fixture data.

## Make and check a change

1. Fork this repository on GitHub and clone your fork. From its root, create a branch for your change.
2. With Node.js 24 and npm, run `npm ci` and `npm run dev`. Open the localhost URL and reproduce the behavior with the fictional data before editing.
3. Run `npm test` and `npm run build`. Pull requests run those same commands on GitHub.
4. For UI or interaction changes, run `npx playwright install chromium` once and `npm run test:browser` after building. Use `npm run test:browser -- tests/reviews.spec.ts` for a targeted review, company fit, and market check. Inspect desktop and mobile rendering and use the keyboard for the affected flow.
5. Push your branch to your fork and open a pull request against this repository’s `main`. Include what changed, why it matters, a related issue if there is one, and the checks you actually ran. Include desktop and mobile screenshots for visible changes.

The Pages workflow is a separate release step. A pull request can be verified locally without deploying GitHub Pages.

## Where to start in the code

| If you’re changing… | Start here |
| --- | --- |
| Sample content or a workspace example | [Product Design fixtures](fixtures/product-design/) and the [workspace guide](docs/workspaces.md) |
| Workspace validation and saved edits | [`src/data.ts`](src/data.ts), [`src/storage.ts`](src/storage.ts), and [data tests](tests/workspace.test.ts) |
| Navigation, Overview, or the Network | [`src/App.tsx`](src/App.tsx) and [`src/views.tsx`](src/views.tsx) |
| The planner or application flow | [`src/Planner.tsx`](src/Planner.tsx), [`src/Funnel.tsx`](src/Funnel.tsx), and [`src/funnel-model.ts`](src/funnel-model.ts) |
| Interviews, company fit, or Market pulse | [`src/Interviews.tsx`](src/Interviews.tsx), [`src/CompanyFit.tsx`](src/CompanyFit.tsx), and [`src/MarketPulse.tsx`](src/MarketPulse.tsx) |

For agent-assisted work, give your agent the issue or a concrete task and point it to [`AGENTS.md`](AGENTS.md). Ask it to use the fictional workspace and include its verification in the pull request.
