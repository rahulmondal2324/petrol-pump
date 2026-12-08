# Phase 3 — Riverbend operations console

## Preview

The existing Next.js / PostgreSQL project has been extended in place. The public website, including the two user-supplied home banner images, and the existing accounting and stock posting logic are preserved. A local clean synthetic demo is available at `http://127.0.0.1:3346/`; the admin sign-in is `/login`. On a separate installation use the URL and demo password configured by the operator under the README instructions.

## Implemented

- Shared navy/orange brand tokens, split-screen login, responsive grouped navigation, active indicators, compact sidebar, module search, breadcrumbs, quick actions, notification menu, persisted light/dark theme, keyboard labels and reduced motion.
- Shared success/error toasts with timed progress, duplicate suppression, dismissal and accessible announcements; concurrent pending-operation overlay, route loading state and error boundary; report downloads use the same feedback system.
- Database-driven operational KPIs, readiness/stock/cash summaries, selectable seven/thirty-day revenue chart, fuel mix, digital business counts and recent records. Empty periods are not populated with invented values.
- Existing sales, purchases, stock, shifts, banking, accounting, payroll and compliance screens use the shared shell. Financial posting and access controls remain intact.
- Digital reports for station directory, fuel price history, contact enquiries, feedback, complaints, franchise applications, offers and activity. Financial reports remain available in the operational report centre. Report filters, date presets, previews, browser-local saved/recent filters, CSV/XLSX/PDF and print are included.
- Owner-only website CMS, station directory records, promotions, customer inbox, complaint and franchise statuses, priority, assignment, internal notes, history and reply queue. Public attachments are access controlled. Media grid/list, search/type filter, usage count, URL copy, preview and checked deletion of unused uploaded assets.
- User permission editing for existing outlet-scoped roles, protected owner access, session invalidation after role change, admin audit trail, remembered sign-in and token-based password recovery with generic responses. Reset links are one-use, hashed, expire after 30 minutes and require HTTPS/SMTP in live mode.
- Sixth Prisma migration (`20261207005000_phase3_workspace`) adds Phase 3 recovery, enquiry workflow and audit data. Apply with `pnpm migrate` against a backed-up database before deploying.

## Verification — 8 December 2026

- TypeScript and production build passed with Node 24.22.3; PostgreSQL 17.9 migrated and seeded three isolated synthetic databases.
- Backend test suite: 24 passing tests, zero skipped/failing, including real PostgreSQL calculations, idempotency and concurrent shift closing.
- Browser suite: 11 of 13 passed initially; two navigation timing assertions failed. After making the tests wait for the destination form, both passed on focused rerun (13 distinct cases verified). These cover original Phase 1 and Phase 2 workflows plus theme, mobile navigation, actual export endpoints, restricted access, login error and non-enumerating recovery.
- Owner route smoke check: HTTP 200 for 21 administrative views, no browser page exceptions; mobile dashboard width 390px without horizontal page overflow. Reviewed captured desktop and mobile screenshots; dark and login screenshots also generated.
- Live SMTP was not configured; no real email was sent. Demo data is explicitly synthetic and has no actual dealer transactions.

## Remaining scope and deployment restrictions

This is a working Phase 3 release candidate, not a claim that every item in the 29-section enterprise specification is complete. In particular:

- The current operational accounting model is outlet-scoped; additional CMS station entries are public directory listings, not independently integrated trading outlets. Cross-station consolidated accounting, station managers' organisation-wide hierarchy, franchise conversion attribution and inter-station comparisons require a multi-outlet organisation model and additional authorisation design.
- The dashboard does not include every specified customer/complaint/marketing chart or comparative KPI sparkline. Campaign views/redemptions and conversion attribution require a real event source. Directory records do not have the proposed full station detail tabs or bulk pricing workflow.
- The existing coarse operational role permissions and owner-only digital tools are retained; per-action configurable permission matrix, central notification read-state, global record search, full audit of every failed login and system settings/profile workflows are not complete. Read-state and report presets are browser-local.
- Report categories cover the available data but not every separately listed report. Digital reports are capped at 10,000 rows (narrow filter for larger ranges); dedicated large-dataset aggregation/export jobs, Unicode PDF font embedding, report charts in PDFs, financial report scheduling and shared server-side report history need further implementation. Current PDF standard fonts transliterate/replace unsupported characters.
- CMS and media work through validated existing content types and single uploads. Advanced rich text editing, cropping, multi-upload, bulk actions, universal sortable/selectable table preferences, complex unsaved-change protection, campaign preview and Kanban workflow are outstanding. Full warning/information/loading toast variants beyond success/error and universal per-field validation need further work.
- Phase 1 live dealer, equipment, bank, tax and payroll readiness gaps in GO-LIVE.md remain. Production requires authorised data, SMTP, TLS, private PostgreSQL connection, strong secrets, live owner MFA bootstrap, backup and restore, and real integration verification. The local preview is not a public cloud deployment or a certified POS/accounting platform.

See README.md for setup and deployment and GO-LIVE.md for operational readiness. Do not run synthetic seeds in production or expose these demo credentials over the public internet.
