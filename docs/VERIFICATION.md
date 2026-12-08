# Verification results

Tested with Node.js 24.16.0, Next.js 16.5.0 and PostgreSQL 17.9 on a synthetic database. PostgreSQL was run directly on Windows. The Docker Compose definition was supplied for local setup and was not exercised in this environment.

| Check | Result |
| --- | --- |
| Production build | Passed, including TypeScript and route generation |
| Migration and synthetic seed | Four migrations applied successfully on a fresh database. Replaying the seed on the same day preserved existing transactions |
| Node and PostgreSQL suites | 17 passing cases, including calculation fixtures, feed parsing, idempotent receipt, role checks and concurrent shift close |
| Browser suite | Four passing cases in Chromium. Exercised public Bengali and feedback, private data isolation, the synthetic month lock, restricted payslip access, and a full staff shift including opening, receipt, closing, review and business-day close |
| Scheduler and worker | Authenticated requests queued one job and then zero duplicates in the same hour. Worker completed the check on the synthetic outlet |
| Backup restoration | Restored into a clean migrated PostgreSQL database and matched the known total debits and credits of ₹17,85,948.57 each |

The 06:00 receipt pair billed ₹10,120. The tank closed at 5,990 L on the ledger against a 5,985 L dip. Card reconciliation produced a ₹9,820 credit against ₹10,000 gross. The supplier advance and the fleet collection cleared their own balances. The synthetic payroll preserved the separate employer contribution payable.

The local integrations exercised were PostgreSQL and Prisma migrations, app authentication and UI authorisation, direct and scheduled posting paths, the scheduler/worker, and the logical backup/restore. Mapped CSV adapters were exercised for parsing and duplicate and conflict handling. Live dealer advice, dispenser and gauge connections, acquirer and bank statements, payments, tax filing, configured wage rules and external notifications were not exercised. See [go-live readiness](GO-LIVE.md) for the remaining functional scope and dealer records.
