# Site Register — Development Tracker

A shared tool for tracking real estate development projects: phase, milestone
timelines (Gantt view), and an approvals/permits register. Built with
Next.js (App Router) and Vercel Postgres so every project manager who opens
the link sees the same live data.

## Deploy to Vercel

1. **Import the project.** In the Vercel dashboard, "Add New… → Project",
   and import this repository (`leydugma/blank`, branch
   `claude/web-page-artifact-92losl` or whichever branch you deploy from).
2. **Add a Postgres database.** In the new project, go to the **Storage**
   tab → **Create Database** → **Postgres** (Neon-backed). Accept the
   default name and connect it to the project — this automatically sets the
   `POSTGRES_URL` (and related) environment variables.
3. **Create the tables.** The app ships with `schema.sql` and a migration
   script. Run it once against the new database:
   ```bash
   npm install
   vercel link          # link this checkout to the Vercel project
   vercel env pull .env.local
   npm run db:migrate
   ```
   (`db:migrate` just applies `schema.sql`, and is safe to re-run — every
   statement is `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`.)
4. **Deploy.** Push to the branch Vercel is tracking, or run `vercel --prod`.
   Share the resulting URL with your project managers — no login is required,
   anyone with the link can view and edit.

If you open the deployed URL before step 3 is done, the dashboard shows a
"Database not connected" notice instead of erroring.

## Local development

```bash
npm install
vercel env pull .env.local   # requires `vercel link` first, see above
npm run dev
```

## Data model

- **projects** — name, location, phase/status, description, start/target
  completion dates.
- **milestones** — per-project timeline entries with a start/end date and
  status, rendered as Gantt bars on the project page.
- **approvals** — per-project permit/approval register with authority, due
  date, and status (Not Started → Submitted → Under Review → Approved /
  Rejected).

See `schema.sql` for the exact table definitions.

## Notes

- All edits are server-rendered (Next.js Server Actions) and write straight
  to Postgres, so any open browser tab reflects the latest state on refresh.
- There's no authentication — anyone with the URL can add, edit, or delete
  data. Put it behind Vercel's password protection (Project Settings →
  Deployment Protection) if you want a lightweight gate later.
