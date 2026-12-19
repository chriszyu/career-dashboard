# Career Dashboard

Read README.md and STATUS.md before changing the app. This public repository is the single frontend source of truth for all coding agents (Codex, Claude, Gemini). It uses authored fictional fixtures only; personal workspaces (`context.json`, `records.json`, and private refresh instructions) stay outside the clone and connect at runtime through the browser Workspace switcher. Merges to `main` deploy to GitHub Pages after tests, build, and `npm run verify:public` pass.

Keep the product useful when there are zero active applications. People, conversations, and follow-ups must work independently. Connect them to opportunities through optional links.

For UI changes, run the scoped browser tests and inspect rendered desktop and mobile states. Exercise keyboard focus, reflow, and the affected user journeys. After changing workspace loading or storage, run both test suites and `npm run verify:public` to confirm the demo build contains only the fictional workspace. Use STATUS.md to record observed local and published evidence separately.

Use [CONTRIBUTING.md](CONTRIBUTING.md) for the development commands, code map, and pull request expectations. The [workspace guide](docs/workspaces.md) describes the public file formats. Run `npm test`, `npm run build`, and `npm run verify:public` before submitting a change. Use the browser tests listed in the contributor guide for the affected UI flow.
