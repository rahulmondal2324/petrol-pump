# Schema and posting design

```mermaid
erDiagram
  OUTLET ||--o{ USER : grants_roles
  USER ||--o{ SESSION : authenticates
  OUTLET ||--o{ PRODUCT : offers
  PRODUCT ||--o{ TANK : stores
  TANK ||--o{ CHART : calibrates
  DISPENSER ||--o{ NOZZLE : groups
  TANK ||--o{ NOZZLE : feeds
  PRODUCT ||--o{ PRICE : versions
  OUTLET ||--o{ SHIFT : assigns
  SHIFT o|--o{ EVENT : records
  USER ||--o{ EVENT : posts
  EVENT o|--o{ EVENT : follows
  EVENT ||--o{ JOURNAL_LINE : balances
  EVENT ||--o{ MOVEMENT : changes
  TANK ||--o{ MOVEMENT : tracks
  EVENT ||--o{ SALE_LINE : bills
  PRICE o|--o{ SALE_LINE : fixes_rate
  EVENT ||--o{ TENDER : collects
  EVENT ||--o{ ATTACHMENT : supports
  OUTLET ||--o{ PERIOD : locks
```

The outlet is the permission and posting boundary. Outlet IDs scope users, stock, dispenser assignments, price advice and business periods. Operational document types use typed, server-validated Event payloads. `Event.sourceId` links related records including purchase approval, supplier advance allocation, shift review, payments and corrections. A settlement stores matched receipts in its validated payload. Outlet and source references also appear on exports or record pages. Stock and journal interests use normalised relational rows and foreign keys. Supporting files are permission-controlled and content-deduplicated within a record.

| Quantity | Policy |
| --- | --- |
| Litres | Decimal with three places. The tank's declared measurement basis is required. This build only issues ambient nozzle litres from ambient stock, pending an approved conversion integration. |
| INR | Receipt lines, journal amounts and stock value round half up to paise. A mixed basket posts the sum of rounded lines. If amount-first litre rounding cannot reproduce the requested amount, enter actual dispenser litres. |
| Moving average | Pool by tank and grade. Accepted deliveries add accepted landed cost. Transfers carry the source average. Sales, retained tests and own use relieve quantity at the current pool average. A price change leaves stock value untouched. Later valuation postings block backdated movement into an affected tank. |
| Tests | Gross metered litres include tests and generator use. Physical movement contains paired test issue and same-tank return, plus separate valued rows for retained test fuel and own use. Unexplained differences require separate review. |
| Drawer | Each shift has a drawer subledger. Cash tenders and fleet collections debit it. Safe drops, petty payments and refunds credit it. A safe-to-bank deposit credits the safe. |
| Liability | Released deliveries recognise inventory against goods received pending invoice. Invoicing clears the represented receipt value and books the supplier liability. A remaining invoice difference goes to an unmatched invoice control account for accountant review. Applying an advance clears the advance against the payable. |
| Payroll | The authorised inputs drive gross, net payable, employer contributions and reimbursement journal lines. Salary disbursement clears wages payable. Statutory inputs require an approved external calculation and review. |
| Month lock | The month is an outlet-level lock across posting operations. Day, shift and calendar month are separate boundaries. Locks are recorded as events with evidence and an owner reopen workflow. |

The posting transaction locks the outlet row before checking the current period, outlet document keys and stock constraints. Receipt numbers are allocated inside that transaction. PostgreSQL prevents overlapping effective price intervals and checks journals at commit. CSV import, scheduler retry and shift double-submit use database constraints or submission keys. Multi-outlet access still needs an outlet switcher and membership policy before a multi-site rollout.
