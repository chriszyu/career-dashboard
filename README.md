# Career Dashboard

An open-source dashboard for keeping up with the people, conversations, and follow-ups that move your career forward.

https://github.com/user-attachments/assets/fa87fee3-891e-4e81-a81a-dbe1d4f0b5cc

**[View Demo Dashboard](https://chriszyu.github.io/career-dashboard/)** · [Use it for your field](#use-it-for-your-field) · [Contribute](CONTRIBUTING.md)


## The problem

A good conversation can matter months before there’s a role to apply for. By then, the context for following up can be scattered across inboxes, notes, and calendars. Career Dashboard gives those relationships a place of their own. If an introduction leads to an opportunity, you can link the two and keep the conversation going after the role closes.

## Try it in two minutes 

**[View Demo Dashboard](https://chriszyu.github.io/career-dashboard/)**

You’re Jules, a product designer. Everyone and everything in the demo is fictional. 

1. On **Overview**, open **Thank Rowan for the introduction** under **Keep in touch**. Read Rowan’s introduction and use **Log conversation** to record that you thanked them.
2. Complete the original follow-up. Choose **Schedule follow-up**, enter “Send Rowan a portfolio update,” and pick a date. Return to **Overview** to see it under **Keep in touch**.
3. To follow the introduction to a job, open **Rowan Ellis → Fieldline Studio → Staff Product Designer** and change the role’s stage to **Closed**. Open Rowan again to see the conversation and follow-up.

Your changes stay in this browser. Use **Reset demo** to restore the sample workspace. 

### Explore what else it can do

- **Plan the next six months.** In **Overview**, pick a date or agenda item in **Six-month plan**, which starts today. Select a monthly hiring outlook to see its budget assumption and historical evidence. Open a reapplication reminder to see the earlier decision and the policy behind the timing.
- **Find where applications stall.** In **Pipeline → Application history**, select a gate in the Sankey to see applications that reached it. Use **Performance by source** to compare referrals, cold applications, and recruiter or hiring-team outreach. Search the application history by company or role.
- **Practice for a round.** In **Pipeline → Interviews**, open **Initial recruiter conversation**, confirm it happened, and save a debrief with one thing to practice. Open **Hiring manager chat** to see how an earlier comparable round can inform preparation.
- **Compare companies.** Open **Companies** to compare ranked companies across three dimensions and use Fieldline Studio as the fictional benchmark. Open a company to see the evidence behind its assessments.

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

Start with the two fictional JSON files in [`fixtures/product-design`](fixtures/product-design/) and copy them to a workspace folder outside the repository. Change `context.json` to set your field, target roles, interview gates, and three dimensions of company fit. Replace the examples in `records.json` with your own records in that local workspace.

The [workspace guide](docs/workspaces.md) walks through a Customer Success example and explains the data formats, browser edits, and local launch command.

## Contribute

Bug reports, clearer documentation, and fictional examples for other fields are welcome. The [contributor guide](CONTRIBUTING.md) covers first changes, verification, and what to include in a pull request. If you’re working with a coding agent, point it to [`AGENTS.md`](AGENTS.md) first.

[MIT License](LICENSE)
