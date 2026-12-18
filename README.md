# Crystal Group Performance

A monthly check-in workspace for one manager and 20 employees. Managers score output quality, attendance and teamwork from 1 to 5, write feedback and publish one review per employee per month. Employees see their own review timeline, feedback and recent score trend.

## Run locally

Use Node.js 22.12+ (22.x) or 24.x.

```sh
npm ci
cp -n .env.example .env
```

In your Supabase dashboard, open **Connect → Session pooler** and copy the PostgreSQL URL on port 5432 into `DATABASE_URL`. Replace the password placeholder with your database password and percent-encode reserved characters in it. The app, SQL migrations, and seed all use this connection. Set `SESSION_SECRET` with `openssl rand -hex 32`, add `GEMINI_API_KEY`, and set `DEMO_ACCESS_CODE` if you want to gate demo sign-in. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000). Sign in as **Ananya Rao** to review **Aarav Mehta**, then switch accounts to see the published review on Aarav’s timeline. The seed inserts sample history and preserves existing reviews when rerun.

Managers can resume saved drafts, jump to any review month, and use the in-app overdue reminder to open pending reviews. Reviews are due at the end of their month in Asia/Kolkata. The Reports section compares six cycles using the current roster, shows department completion, and exports a manager-only CSV. Employees can acknowledge published feedback and confirm a next step from their timeline.

## Browser tests

Set `TEST_DATABASE_URL` in `.env.test` or your shell to a dedicated PostgreSQL test database. The suite applies migrations, seeds demo accounts and runs a production build against that database. It covers login, role access, month loading, filters, review publishing and employee visibility.

```sh
npx playwright install chromium --only-shell
npm test
```

## Technical design

- **App** uses the Next.js App Router and TypeScript. Server Components query Supabase PostgreSQL with `pg` and parameterized SQL. Server Actions verify manager access before writes. Employee reads are scoped to the signed-in employee.
- **Storage** includes three scores, a comment, a review month, employee and manager IDs, and the publication timestamp. PostgreSQL enforces the score range and the unique employee/month pair. The SQL migrations enable row-level security on the app tables. The server connects as their database owner.
- **Demo identity:** The account picker creates a signed, expiring HTTP-only session. Use seeded data for an evaluation deployment. Production use would require individual authentication and manager-to-team assignments.

## Why Gemini

Managers can ask Gemini to identify a gap between their ratings and their written feedback, suggest one question to resolve it, and offer a rewrite grounded in the draft. A manager can use or edit the suggested wording before publishing. The coach sends scores and draft text only, runs on demand, and has a 30-request daily demo limit. Review publishing stays available during Gemini outages. The default is the [Gemini 3.5 Flash-Lite free-tier model](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite).

With more time, I would test the coach against real manager-written examples with permission, measure whether the resulting feedback becomes more specific, and add individual sign-in and a review audit trail before using it with employee data.

## Deployment

Apply the migration and seed to the evaluation database before deploying. Push the repository to GitHub and import it into [Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs). In the Vercel Production environment, use the Supabase **Session pooler** URI for `DATABASE_URL`. Its host ends in `.pooler.supabase.com` and it uses port `5432`. Set the remaining server environment variables there and redeploy after any changes. Use `npm run build` for deployment builds. For sign-in failures, filter the Vercel runtime logs for `Demo sign-in failed`. Open the hosted URL and repeat the manager-to-employee walkthrough before submitting the hosted and GitHub links.

Photo by [Adrian Sulyok on Unsplash](https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d).
