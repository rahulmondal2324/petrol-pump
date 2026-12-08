# Forecourt

Phase 3.2 renders the existing fuel gauge in the first administration HTML, with uninterrupted bootstrap and operation handoff. See [Phase 3.2 implementation and verification](docs/PHASE-3.2.md).

Phase 3.1 replaces the previous administrative loading ring with a central SVG automotive fuel gauge. See [Phase 3.1 loader design, integration and verification](docs/PHASE-3.1.md).

Phase 3 introduces the Riverbend operations console, reporting exports, customer workflows, media management and administration controls. See [Phase 3 scope, verification and limitations](docs/PHASE-3.md).

Phase 2 adds the premium public website, AI-generated local WebP assets and owner-managed public content and enquiries. See [Phase 2 website setup and go-live requirements](docs/PHASE-2.md).

A Next.js App Router and PostgreSQL application for a West Bengal fuel dealership. It ships with an isolated, synthetic outlet and a separate live bootstrap.

## Run locally

Use Node.js **24.16.0**, pnpm **10.32.1** and Docker Compose. The lockfile pins the application packages. On Windows, use the corresponding PowerShell commands.

```powershell
Copy-Item .env.example .env
# Set DEMO_PASSWORD and SCHEDULER_SECRET in .env before running seed or schedule.
docker compose up -d postgres
pnpm install --frozen-lockfile
pnpm migrate
pnpm seed
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in with `owner@forecourt.example` and the value you set in `DEMO_PASSWORD`. The other demo roles follow the same pattern, such as `cashier@forecourt.example` and `auditor@forecourt.example`. Demo passwords must contain at least 12 characters. Running the seed again on the same day updates no opening balance and creates no additional receipt. A later run can add that day's synthetic price confirmation.

### Commands

| Command | Purpose |
| --- | --- |
| `pnpm check` | TypeScript check |
| `pnpm test` | Calculation and parsing tests. PostgreSQL suite is opt-in |
| `pnpm build` · `pnpm start` | Build and serve the production application |
| `pnpm worker` | Process queued outlet checks |
| `pnpm worker --once` | Process at most one queued job |
| `pnpm backup create PATH` | Save a repeatable-read logical snapshot |
| `pnpm backup restore PATH` | Restore into a fresh, separately migrated database and compare trial totals |
| `pnpm test:ui` | Exercise the seeded synthetic outlet in Chromium |

For the PostgreSQL posting suite, set `FORECOURT_DB_TEST=1`, `APP_MODE=demo` and `DATABASE_URL` to a dedicated migrated and seeded **test** database in the shell before `pnpm test`. The suite posts a synthetic shift on the current trading day. For the browser suite, run `pnpm exec playwright install chromium` or set `FORECOURT_BROWSER` to an installed Chromium executable. Set `FORECOURT_BASE_URL` and `DEMO_PASSWORD` in the test shell. The browser suite locks the previous synthetic calendar month in the test database.

## Demo walkthrough

1. Open the public outlet and switch to Bengali. The prices show an effective time, a verification timestamp, and a demo label. Follow an outdated demo without reseeding to see the unavailable state.
2. Open **Sales** and view receipts `R-00000001` and `R-00000002`. These bill 40 L at ₹100 and 60 L at ₹102 for ₹10,120 in total before and after 06:00.
3. Open **Shifts**. The signed handover compares 1,020 gross metered litres with 1,000 billed litres, 10 L of documented generator use and 10 L returned to the same tank. **Inventory** shows 5,990 L book stock and a 5,985 L dip, a shortage of 5 L. **Purchases** retains the tanker shortage separately.
4. Open **Cash & bank** and select the card settlement. The two linked card amounts total ₹10,000, with ₹180 in fees and ₹9,820 in bank credit. The fleet customer owes ₹7,000 after a separate ₹5,000 collection.
5. Open **Reports → Trial balance** and select the previous calendar month. The electricity invoice remains an obligation at that month-end. The demo pays it next month. **Payroll** shows one payslip with ₹20,000 gross, ₹18,800 payable and a separate ₹900 employer contribution.
6. Open **Accounts → Review and lock month**. Select the previous calendar month, confirm the reviews and enter synthetic sign-off evidence. Check an attempted backdated posting in that month is rejected. An owner can reopen with recorded authorisation.

### Fresh day through the staff workspace

Open a shift with a nozzle and float. For an example with synthetic rates, select diesel nozzle D2 and record an opening meter of 500 L. Post 2 L against that nozzle at the current synthetic RSP. At ₹102/L, enter ₹204 split across cash or a referenced digital payment. Record a closing meter of 502 L and enter the drawer denominations. A manager can then review and sign off the business day in **Shifts**. If the shift crosses a price change, take the boundary reading and use separate receipt lines and prices. A shift that crosses the business-date cutoff uses separate receipts on each date.

## Deployment

1. Provision a dedicated PostgreSQL 17 database and leave PostgreSQL on a private network. Use separate databases and secrets for demo and live environments. The migration's interval constraint requires the `btree_gist` extension.
2. Put TLS in front of the web server and use the pinned Node runtime. Configure `DATABASE_URL`, `APP_MODE=live` and a random `SCHEDULER_SECRET` of at least 32 characters. Install from the lockfile, run `pnpm migrate`, run `pnpm build`, then start the web process and worker as separate services. Keep configuration outside Git.
3. Bootstrap the live owner once with `OWNER_EMAIL`, a strong `OWNER_PASSWORD` and an authenticator secret `OWNER_TOTP_HEX` of at least 20 random bytes encoded in hexadecimal. Enrol the equivalent Base32 secret in the authenticator with 6 digits, SHA‑1 and a 30-second step. Run `pnpm seed` against the live database and remove the bootstrap secrets from the service environment afterwards. Privileged live sessions use password and time-based verification. The owner creates outlet-scoped staff accounts from **Outlet setup**. Protect backups and the database because they contain private records and authenticator material.
4. Run an authorised hourly `POST /api/schedule` carrying `Authorization: Bearer <SCHEDULER_SECRET>`. A repeated request in the same hour does not enqueue a duplicate. Supervise `pnpm worker`. Probe `GET /api/health` for database connectivity. Configure your reverse proxy to rate-limit sign-in and feedback.
5. Schedule a daily backup using `pnpm backup create <unique-private-path>` or the database provider's native PostgreSQL backup tool. Store copies encrypted off the app host and set a retention policy. Test a restore regularly into an empty, freshly migrated database. Set `DATABASE_URL` to the **restore destination** before `pnpm backup restore PATH`. The logical snapshot excludes active sessions and sign-in counters. Keep PostgreSQL native snapshots or PITR for full recovery and disaster recovery. The application snapshot is intended for a small outlet database and uses memory proportional to the snapshot size.

## Operating documents

- [Owner and accountant readiness and known gaps](docs/GO-LIVE.md)
- [Schema and posting design](docs/DATABASE.md)
- [Night-manager handover and role matrix](docs/SHIFT-GUIDE.md)
