# Career Dashboard

An open-source dashboard for managing career relationships, tracking application funnels, reviewing interviews, and comparing companies.

https://github.com/user-attachments/assets/554e07d7-bfbb-4a61-9c31-1b97885c4e15

**[View Demo Dashboard](https://chriszyu.github.io/career-dashboard/)** · [Use it for your field](#use-it-for-your-field) · [Contribute](CONTRIBUTING.md)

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

Start with the two fictional JSON files in [`fixtures/product-design`](fixtures/product-design/) and copy them to a workspace folder outside the repository. Change `context.json` to set your field, target roles, interview gates, and three dimensions of company fit. Replace the examples in `records.json` with your own records in that local workspace.

The [workspace guide](docs/workspaces.md) walks through a Customer Success example and explains the data formats, browser edits, and local launch command.

## Contribute

Bug reports, clearer documentation, and fictional examples for other fields are welcome. The [contributor guide](CONTRIBUTING.md) covers first changes, verification, and what to include in a pull request. If you’re working with a coding agent, point it to [`AGENTS.md`](AGENTS.md) first.

[MIT License](LICENSE)
