# Career Dashboard

An open-source, local-first career CRM and job search dashboard for managing professional relationships, tracking applications, reviewing interviews and comparing companies. Personal career records stay on your device.

https://github.com/user-attachments/assets/554e07d7-bfbb-4a61-9c31-1b97885c4e15

**[View Demo Dashboard](https://chriszyu.github.io/career-dashboard/)** · [Use it for your field](#use-it-for-your-field) · [About the dashboard](https://chriszyu.github.io/career-dashboard/about/) · [Contribute](CONTRIBUTING.md)

## The problem

Follow-ups, application outcomes, interview feedback, and company research often live in separate places. Career Dashboard brings them into one workspace so you can see who to contact, where your applications stall, and what to do next. Conversations and follow-ups stay with the relationship after a role closes.

## Explore the dashboard

- **Track relationships.** In [Network](https://chriszyu.github.io/career-dashboard/#network), scan relationship warmth, open a contact’s conversation history, and schedule a follow-up. Upcoming follow-ups appear under **Keep in touch** on Overview.
- **Compare application paths.** In [Application history](https://chriszyu.github.io/career-dashboard/#pipeline/applications), select a Sankey branch to see which applications reached a gate. Compare referrals, cold applications, and inbound outreach at the same milestone, or search the history by company or role.
- **Review interview performance.** In [Interviews](https://chriszyu.github.io/career-dashboard/#pipeline/interviews), scan five-dot ratings and open a debrief to see which behaviors were rated and what to practice next.
- **Rank companies.** In [Companies](https://chriszyu.github.io/career-dashboard/#companies), compare your current priorities and future options. Read the three evidence bars against the benchmark, then open a company to see what supports each assessment.
- **Plan your next six months.** On [Overview](https://chriszyu.github.io/career-dashboard/#home), use the calendar arrows to browse months from today. Review upcoming deadlines, reapplication reminders, and each month’s hiring outlook.

The Product Design demo uses fictional records. Changes stay in your browser. **Reset demo** restores the sample workspace.

## Run locally

Use Node.js 24 and npm.

```sh
git clone https://github.com/chriszyu/career-dashboard.git
cd career-dashboard
npm ci
npm run dev
```

Open the localhost URL printed in your terminal.

## Use it for your field

Open the [live dashboard](https://chriszyu.github.io/career-dashboard/) and click the **Fictional demo** workspace button in the top bar—no installation or account required:

- **Open local folder** (Chrome, Edge, Brave, Arc): pick any folder on your computer containing `context.json` and `records.json`, or select an empty folder to initialize blank starter files. Edits save straight back to `records.json` on disk, and external edits reload automatically when you return to the tab.
- **Import / Export JSON** (Safari, Firefox, mobile): download a blank template, import a workspace bundle (or `context.json` + `records.json` together) into private browser storage, and export updated JSON anytime.

Your personal records stay strictly on your device—nothing is uploaded to GitHub Pages. For local development against an external folder, `npm run dev:local` is also available. The [workspace guide](docs/workspaces.md) walks through a Customer Success example and explains the file formats.

## How this repo works (for humans and coding agents)

This repository is the **single public frontend source of truth**. Code, UI, schema, and tests live here using fictional fixtures only (`fixtures/product-design/`). Every user's real career data lives in a **separate local folder outside the clone** (for example `~/career-data/` containing `context.json`, `records.json`, and optional private refresh instructions like `REFRESH.md`) and connects at runtime through the browser **Workspace** switcher.

When pointing a coding agent at this repo, pick the matching workflow:

- **Design, UI, or feature changes:** Edit only this repo using the fictional fixtures. Follow [`AGENTS.md`](AGENTS.md), run `npm test`, `npm run build`, `npm run verify:public`, and the affected Playwright checks (`npm run test:browser`), then merge to `main`. GitHub Pages auto-deploys from `main`, so your browser immediately renders your local data with the updated UI.
- **Personal workspace setup or data refresh:** Never write or commit real people, companies, emails, transcripts, or exports inside this repo. Create or update `context.json` and `records.json` in the user's external local folder following the Zod schema in [`src/data.ts`](src/data.ts) (`contextSchema`, `recordsSchema`, `parseWorkspace`) and [`docs/workspaces.md`](docs/workspaces.md), then validate the external folder without copying it into the clone:

```sh
npm run validate:workspace -- "$HOME/career-data"
```

After validation passes, refocus or reload the open dashboard tab to pick up the updated `records.json` automatically.

### Quick data contract (`src/data.ts`)

Machine-readable input schemas: [context.schema.json](docs/schemas/context.schema.json) and [records.schema.json](docs/schemas/records.schema.json). These are generated from the Zod definitions, not personal records. The [workspace guide](docs/workspaces.md) and runtime validator remain authoritative for cross-file relationships and refinements.

| File | Required structure |
| --- | --- |
| `context.json` | `discipline`, `profileName`, `targetRoles`, `stages`, optional 3-item `companyRubric`, and ordered `interviewGates`. |
| `records.json` | `anchorDate` (`YYYY-MM-DD`) plus `companies`, `people`, `opportunities`, `applications`, `interviews`, `interactions`, `followUps`, and optional `planWindows` and `marketPulse`. |

All IDs use unique lowercase letters, numbers, and hyphens (`^[a-z0-9][a-z0-9-]*$`). Keep `people`, `interactions`, and `followUps` valid even when there are zero active opportunities.

## Contribute

Bug reports, clearer documentation, and fictional examples for other fields are welcome. The [contributor guide](CONTRIBUTING.md) covers first changes, verification, and what to include in a pull request. If you’re working with a coding agent, point it to [`AGENTS.md`](AGENTS.md) first.

[MIT License](LICENSE)
