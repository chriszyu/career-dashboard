# Adapt Career Dashboard to your field

First [clone and install the app](../README.md#run-locally). Start with a workspace folder outside the repository. The example below works in a Unix shell. On other systems, copy the same two files to a folder outside the checkout and pass its path to the local command.

```sh
mkdir -p "$HOME/career-dashboard-data"
cp -n fixtures/product-design/{context,records}.json "$HOME/career-dashboard-data/"
npm run dev:local -- --workspace "$HOME/career-dashboard-data"
```

Open the local workspace URL printed in the terminal. Refresh after editing either file.

| File | What to change |
| --- | --- |
| `context.json` | Change the name and discipline shown on **Overview**. Update target roles shown in **Pipeline**, the three dimensions of company fit, the pipeline stage labels, and the ordered interview gates and practice guidance. |
| `records.json` | Replace the companies, people, opportunities, applications, interviews, conversations, follow-ups, and optional planning windows and market observations. Keep the collection names and use an empty array for any you’re starting without. |

For example, set `discipline` to **Customer Success**, add **Customer Success Lead** to `targetRoles`, and change your criteria to **Working hours**, **Compensation**, and **Account scope**. Rename an interview stage by changing its label and keeping its ID. Change the title of a related opportunity in `records.json`, then check **Pipeline** and its company profile.

Use unique, lowercase IDs with letters, numbers, and hyphens. An opportunity’s `companyId` and `stageId` refer to existing records. Applications refer to opportunities, and interviews refer to applications. Conversations and follow-ups refer to people. A conversation’s optional `opportunityId` links it to a role when relevant. Keep dates in `YYYY-MM-DD` format. Add an optional `deadline` to a lead to show it on **Overview** while the deadline is current. Local dates display as entered. The demo uses `anchorDate` to shift its scheduled activities, application history, and company evidence together. Market pulse dates stay as authored.

## Application history and reapplication

Record each submission as its own application. Set its optional `source` to `cold`, `referral`, `recruiter-outreach`, `hiring-team-outreach`, `recruiter`, or `other`. Choose an outreach source when the recruiter or hiring team first contacted you and the conversation led to an application. Choose Recruiter submission for other applications submitted on your behalf by a recruiter. Earlier records can leave the source unrecorded. Add dated `gateHistory` entries only for interview gates you reached, and record a `decision` with its date if known. Scheduling an interview creates a separate interview record. The funnel uses the last recorded gate to place a rejection and keeps unknown gates or dates visible.

The six-month planner uses the next six full calendar months. Optional `planWindows` entries specify suggested outreach, preparation, or research periods and the reason for the date range. Scheduled interviews, follow-ups, application deadlines, and dated policy reviews also appear when they fall inside the window.

A company’s optional `reapplyPolicy` records the wait in calendar months after rejection, its source, and whether it covers the same role or the whole company. Use a shared `roleKey` on opportunities at the same company when a new posting is confirmed to be the same role. The example policy is fictional. Check the employer’s current policy and application portal, since applicant tracking systems can merge duplicate submissions or apply configurable repeat-application limits. [Greenhouse on auto-merge](https://support.greenhouse.io/hc/en-us/articles/208063316-Auto-merge) · [Greenhouse on application limits](https://support.greenhouse.io/hc/en-us/articles/24412757660443-Set-application-limits-for-job-posts)

## Interview debriefs

Open an interview linked to an application. Once the interview has taken place, confirm attendance and write a debrief. Rate answer fit, ownership and evidence, and reasoning under follow-up on a behavior-based 1–3 scale. Select **Not observed** whenever a round gave you no evidence for a dimension. The debrief captures one observed moment and one practice step. You can paste a short excerpt from your notes or Granola and record attributed interviewer feedback separately. An upcoming interview with the same `gateId` can show the most recent practice step from an earlier reviewed round. The application funnel reads the application’s `gateHistory`; debriefs and attendance are stored on the interview.

## Your three company dimensions

In `context.json`, add or edit `companyRubric`. Include exactly three entries with distinct, stable IDs. Change labels or descriptions to fit your search. Keeping an ID when you rename a dimension preserves its existing evidence. Assign a new ID when the underlying meaning changes.

```json
"companyRubric": [
  { "id": "family", "label": "Working hours", "description": "Hours, travel, and time zone overlap." },
  { "id": "compensation", "label": "Compensation", "description": "Base pay, equity, and benefits." },
  { "id": "career", "label": "Account scope", "description": "Customer segment, autonomy, and room to grow." }
]
```

Edit assessments in a company profile, or seed them in a company’s `assessments` object in `records.json`, keyed by dimension ID. Each entry has a `level` of `supported`, `partial`, `concern`, `blocked`, or `unknown`. Record the reason and evidence date (`reviewedOn`) for any assessment other than Unknown. Use `source` to capture where the evidence came from. Use **Unknown** when facts are missing and **Blocked** when evidence confirms a dealbreaker. Older workspaces get the defaults, and their `evaluationCriteria` appear as profile notes.

## Market pulse

Add optional `marketPulse` data to `records.json` with a `metric`, `scope`, and `source` (plus optional `sourceUrl`). Use the same job-board query, title and geography filters, and counting method throughout the series. Add observations with `month` (`YYYY-MM`), `observedOn` (`YYYY-MM-DD`), a count in `value`, and `coverage` of `complete` or `partial`. Record a complete month once it has ended and omit missing observations. A comparison appears only for two consecutive complete months. An optional qualitative `outlook` includes `summary`, `basis`, `asOf`, and `through`. Use it to record what you’ll do and when you’ll reevaluate. The sample counts and outlook are fictional.

The local server binds to your computer’s loopback interface. The files you give it stay in the workspace folder. Edits from the interface are saved separately in this browser for the workspace and localhost URL. They leave the JSON files intact and may override values for the same record IDs after a reload. Clear the local site’s browser data to return to the JSON values.
