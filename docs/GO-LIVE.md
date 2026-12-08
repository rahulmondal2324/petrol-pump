# Outlet and accountant readiness

## Records required from the dealer

- Confirm the legal entity, OMC and dealer code, depot, district, full public address, facilities, operating hours, tender providers, bank aliases, shift times and cutoff. Confirm whether public OMC attribution is authorised.
- Supply a redacted supplier invoice and statement, delivery record, delivery checklist, dealer price advice and shift sheet. Provide tank calibration and verification records and an opening snapshot at the same agreed cutoff.
- Supply a redacted settlement statement and identify fee, deduction and reversal fields. For read-only POS and tank gauges, provide the vendor's data contract, equipment IDs, units and authorised access.
- Supply a redacted electricity bill, labour coverage decisions and approved wage and contribution calculations. Have the accountant review the chart of accounts, journal and tax mappings, stock valuation, opening liabilities and receivables.
- Have the owner verify licence conditions and current checklists, review the dry-run outlet records, approve backups and sign off the outstanding software items before live operation.

## Integration status

| Interface | Implemented pathway | External requirement |
| --- | --- | --- |
| Retail price advice | Authorised manual entry and dealer CSV with dry run, price-version approval and a scheduled missing-price check | Actual authorised OMC advice or a contracted feed. The pressure-testing fixture supplies only synthetic prices |
| Supplier deliveries | Manual receipt, linked indent, invoice and advance, and private evidence upload | Approved outlet checklist, source formats and sample dealer records |
| Dispenser / ATG / POS | Manual readings, meter events, boundary evidence, itemised or residual sales and canonical CSV imports | Device identity, measurement basis, provider contract and mapping to the supplied format |
| UPI, cards and bank | Manual matching and canonical digital settlement CSV, cash drops and matched deposits | Acquirer, bank and statement schemas, provider mapping and independent bank-line reconciliation |
| Payroll, tax and electricity | Manual reviewed inputs, journals, registers and private payroll records | Accountant-approved wage inputs, applicable rule versions, tax matrix and provider formats |
| Scheduler | Authenticated enqueue, idempotent queue and background worker | Endpoint secret, job runner and outlet supervision |
| Backup | Logical snapshot, checksum and empty-database restore with trial balance comparison | Protected backup destination and retention. Native database backup remains a deployment responsibility |

Price-advice CSV uses `dealer_code,grade,rsp_inr_per_litre,effective_ist,provider,reference,evidence`. Map a contracted feed to that record shape using outlet IDs from a verified dealer-code mapping. Supply absolute timestamps with offsets. Preserve the provider reference and original advice, verify signed files through the provider's documented protocol, and route proposed rows through the dry-run and approval path. Retain failed input and alert the manager. No private or restricted portal is queried.

In **Outlet setup → CSV feed imports**, download the POS, gauge and settlement templates. Enter approved vendor identifiers in the outlet profile. Map a POS row to one metered fuel receipt and one tender. Map a gauge row to one approved depth scale. A digital settlement batch may match several receipts and each row repeats the batch header. Review the dry run and download row errors. Posting imports each accepted document independently. Retain the source file and review an accepted document before replaying changes to its original source reference.

## Items incomplete for the full brief

- Outlet onboarding needs a full wizard, per-party opening schedules and imported opening meters. Replenishment estimates use approved lead time, safety stock and open OMC order references. Dispatch confirmations and arrival-timed forecasts need completion.
- Procurement needs a complete order and shortage claim lifecycle, split invoice allocation, receipt/delivery corrections and detailed landed-cost and tax adjustments. The current fuel invoice matches at most one receipt.
- Stock control needs full ambient/compensated support, authorised disposal, expanded adjustment and approval workflows, audited historical meter and dip corrections, stocktake handling, and SKU batch, MRP and expiry controls.
- Shift operations need timestamped assignments, break and shared-till management, shift and business-day reopen workflows, and offline replay beyond the trusted-terminal forms currently supported. Close compares recorded meter segments with posted litres. Refunds are whole-receipt before settlement and preserve recorded physical issues.
- Fleet and cash management need invoice-level receivable allocations, ageing, vehicle/driver permissions, complete chargeback and statement workflows, and bank line reconciliation. The current bank balance is the book balance.
- Payroll requires rule versions, statutory applicability and remittance, a complete roster, wage calculation and bank advice. The synthetic payroll uses reviewed monetary inputs. Electricity needs richer bill adjustment and period allocation. Compliance maintenance needs linked approvals and configurable renewal notifications.
- Tax and accounting require a dated tax matrix, e-filing workpapers, fixed assets, loan schedules, accrual schedules and richer controls for period review. Reports have CSV and browser print. XLSX, the complete audit/report catalogue and break-even report need completion.
- Price exception approvals require document review. Historical receipts remain immutable. Automatic feeds, external notifications, statutory filing, payment initiation and equipment control require further integration and acceptance.
- Production deployment, current outlet-level legal review, monitoring and production authentication acceptance remain outstanding.

## Official sources for configuration review

| Topic | Source | Production status |
| --- | --- | --- |
| Dealer-specific prices and timing | [IndianOil price enquiry](https://iocl.com/petrol-diesel-price) | IndianOil describes 06:00 changes and indicative SMS enquiry. Confirm the actual dealership advice format. |
| Delivery and service checks | [IndianOil Marketing Discipline Guidelines](https://iocl.com/marketing-discipline-guidelines) | Select the version and circulations relevant to the dealer. |
| Fuel tax and commission | [PPAC state rate tables](https://ppac.gov.in/prices/vat-sales-tax-gst-rates) and [PPAC dealer commission](https://ppac.gov.in/prices/dealers-distributors-commission-on-petrol-diesel-pds-kerosene-domestic-lpg) | Have the accountant record effective dates and applicability. The application leaves authorised RSP as submitted. |
| Product GST treatment | [CBIC sectoral FAQs](https://cbic-gst.gov.in/hindi/sectoral-faq.html) | Review current product-level treatment and registrations. |
| Petroleum licensing | [PESO](https://www.peso.gov.in/) | Verify the actual licence and operating conditions. |
| Wages and deductions | [West Bengal Labour Commissionerate](https://lc.wb.gov.in/), [West Bengal Commercial Taxes](https://comtax.wb.gov.in/), [EPFO](https://www.epfindia.gov.in/) and [ESIC](https://esic.gov.in/) | Confirm coverage, categories, effective dates, wage floors and employee/employer inputs. |
