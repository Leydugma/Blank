# Site Register — Development Tracker

A shared tool for tracking real estate development projects: status, a
running update log per project, a vendor directory, a map of project
addresses, and a shared calendar. Built with Next.js (App Router) and Vercel
Postgres so every project manager who opens the link sees the same live data.

## Deploy to Vercel

1. **Import the project.** In the Vercel dashboard, "Add New… → Project",
   and import this repository (`leydugma/blank`, branch
   `claude/web-page-artifact-92losl` or whichever branch you deploy from).
2. **Add a Postgres database.** In the new project, go to the **Storage**
   tab and add a database (either the classic **Postgres** option or the
   **Neon** marketplace integration — both are Neon-backed). Connect it to
   the project. Depending on which path Vercel offers you, this sets either
   `POSTGRES_URL` or `DATABASE_URL` — the app checks both, so either is fine.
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
4. **Add the optional integrations** (see below) as environment variables in
   the Vercel project settings, if you want AI summaries and/or email
   reminders.
5. **Deploy.** Push to the branch Vercel is tracking, or run `vercel --prod`.
   Share the resulting URL with your project managers — no login is
   required, anyone with the link can view and edit.

If you open the deployed URL before step 3 is done, the dashboard shows a
"Database not connected" notice instead of erroring.

## Optional integrations

Both of these are optional — the app works fully without them, just without
the AI-summary button or the email-reminder button doing anything.

- **AI project summaries** — set `ANTHROPIC_API_KEY` (an Anthropic API key).
  The "Generate" button on a project page sends its update log to Claude
  (`claude-opus-5`) and writes back a short status summary.
- **Email reminders** — set `RESEND_API_KEY` (a [Resend](https://resend.com)
  API key). The "Email reminder" button on the dashboard sends today's due
  follow-ups to the address you configure in the app. Resend's shared
  `onboarding@resend.dev` sender works out of the box for testing; for
  production sending, verify your own domain in Resend and set
  `REMINDER_FROM_EMAIL` (e.g. `Site Register <notifications@yourdomain.com>`).

## Local development

```bash
npm install
vercel env pull .env.local   # requires `vercel link` first, see above
npm run dev
```

## Data model

- **projects** — name, address, status (Planning / In Progress / On Hold /
  Complete), current vendor, next step, next follow-up date, AI summary, and
  map pin position/style.
- **updates** — a chronological log per project (free-text note, optional
  next step, timeline, follow-up date, vendor) — logging an update refreshes
  the project's current vendor/next-step/follow-up fields.
- **vendors** — contact directory (phone, email, notes), matched to projects
  by the vendor name on their latest update.
- **calendar_events** — meetings, due dates, and reminders, shown alongside
  each project's follow-up date on the calendar.
- **settings** / **reminder_log** — the configured reminder email address and
  a record of which day reminders were last sent (so the button doesn't
  double-send on a page refresh).

See `schema.sql` for the exact table definitions.

## Notes

- All edits are server-rendered (Next.js Server Actions) and write straight
  to Postgres, so any open browser tab reflects the latest state on refresh.
- There's no authentication — anyone with the URL can add, edit, or delete
  data. Put it behind Vercel's password protection (Project Settings →
  Deployment Protection) if you want a lightweight gate later.
- The map geocodes addresses via OpenStreetMap's Nominatim and renders tiles
  from OpenStreetMap — both public, unauthenticated services with light rate
  limits (geocoding runs one address at a time, ~1 request/second).
