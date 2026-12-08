# Career Dashboard

An open-source dashboard for staying in touch with people, following through on conversations, and seeing how those relationships connect to career opportunities over time.

[Try the fictional Product Design demo](https://chriszyu.github.io/career-dashboard/)

## Walk through the demo

You’re Jules, a product designer with several leads, interviews in progress, and a network of former teammates, peers, and recruiters. The people, companies, records, and LinkedIn interactions are fictional.

1. **Keep a conversation going.** On **Overview**, open **Share the revised case study**. Read Mina’s portfolio feedback, log that you sent the revision, and complete the original follow-up. Use **Schedule follow-up** to set a date to check in. Return to **Overview** to see it under **Keep in touch**. Mina’s relationship can be tracked without attaching it to a job.
2. **Trace an introduction.** In **Network**, open Rowan Ellis and read the simulated LinkedIn introduction. Open **Fieldline Studio**, then **Staff Product Designer** and **Portfolio review**. Return to the opportunity and set its stage to **Closed**. See the outcome in **Pipeline → Application history**. Rowan’s conversation and follow-up are still available in **Network**.
3. **Start over.** **Reset demo** restores the sample records and starts their dates relative to today. Changes stay in the current browser and the dashboard records activity you enter manually.

## Run the demo locally

Use Node.js 24 and npm.

```sh
git clone https://github.com/chriszyu/career-dashboard.git
cd career-dashboard
npm ci
npm run dev
```

Open the localhost URL printed in the terminal.

## Adapt it to your field

Start with a workspace folder outside the repository. The example below works in a Unix shell. On other systems, copy the same two files to a folder outside the checkout and pass its path to the local command.

```sh
mkdir -p "$HOME/career-dashboard-data"
cp -n fixtures/product-design/{context,records}.json "$HOME/career-dashboard-data/"
npm run dev:local -- --workspace "$HOME/career-dashboard-data"
```

Open the local workspace URL printed in the terminal. Refresh after editing either file.

| File | What to change |
| --- | --- |
| `context.json` | Change the name and discipline shown on **Overview**. Update target roles shown in **Pipeline**, the evaluation criteria shown on company profiles, and the pipeline stage labels. |
| `records.json` | Replace the companies, people, opportunities, applications, interviews, conversations, and follow-ups. Keep the collection names and use an empty array for any you’re starting without. |

For example, set `discipline` to **Customer Success**, add **Customer Success Lead** to `targetRoles`, and change your criteria to **Renewal ownership** and **Portfolio size**. Rename an interview stage by changing its label and keeping its ID. Change the title of a related opportunity in `records.json`, then check **Pipeline** and its company profile.

Use unique, lowercase IDs with letters, numbers, and hyphens. An opportunity’s `companyId` and `stageId` refer to existing records. Applications refer to opportunities, and interviews refer to applications. Conversations and follow-ups refer to people. A conversation’s optional `opportunityId` links it to a role when relevant. Keep dates in `YYYY-MM-DD` format. Add an optional `deadline` to a lead to show it on **Overview**. Local dates display as entered. The demo uses `anchorDate` to shift its sample dates together.

The local server binds to your computer’s loopback interface. The files you give it stay in the workspace folder. Edits from the interface are saved separately in this browser for the workspace and localhost URL. They leave the JSON files intact and may override values for the same record IDs after a reload. Clear the local site’s browser data to return to the JSON values.

## Build and verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The production build in `dist/` uses the checked-in fictional Product Design files. GitHub Pages publishes that directory through the **Deploy demo to GitHub Pages** workflow. For a public fork, open **Settings → Pages**, choose **GitHub Actions**, and run that workflow from `main`.

[MIT License](LICENSE)
