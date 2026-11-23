# Case 3: "The AR Aging Brief" (spec)

_v0.1, 2026-11-23. Third case in the Starter Pack. Same engine and grading as [Case 1](CASE-SPEC.md) and [Case 2](CASE-2-SPEC.md); only the differences are here. The formulas below were probed in Univer 1.4.0 (`dev/probe-ar.html`)._

**Status (2026-11-23): built.** Page at `/case/ar-aging/`, code in `src/cases/ar-aging/`. The acceptance tests pass in `tests/ar-aging.*.test.js` and `dev/harness-ar.html`. Not yet linked from the landing page or behind payment.

## 1. At a glance

| | |
|---|---|
| Role | AR / staff accountant, FP&A |
| Time | 30 minutes (full time points at 25:00, zero at 30:00) |
| Manager | Marcus Reid, Controller. Tom built last quarter's reserve and is on leave. |
| Skills | Lookups with TRIM, date math off an input cell, bucketing with nested IF / IFS / LOOKUP, 2-D SUMIFS, checking someone else's formulas |
| Hidden data | As-of date in `Aging_Summary!B1` changes: Nov 30 (50 rows), Jun 30 (55 rows), Oct 31 with a longer export (90 rows) |

## 2. Workbook

| Tab | Contents |
|---|---|
| `AR_Open` | A Invoice, B Customer, C Invoice_Date, D Terms, E Open_Balance (inputs). Helpers to fill: **F Due_Date, G Days_Past_Due, H Bucket** |
| `Terms` | Terms → Days: Due on receipt 0, Net 15, Net 30, Net 45, Net 60 (fixed, tamper-checked) |
| `Aging_Summary` | B1 as-of date (input). Rows 4–11: 8 fixed customers; row 12 Total. B–F buckets, G Total, H % Over 90 |
| | Rows 16–22: Tom's bad-debt reserve. A bucket, B balance (`=B12`…`=F12`), C rate (1%, 3%, 10%, 25%, 50%; inputs), D reserve, D22 total |

Bucket labels (also the summary headers): `Current` (≤ 0 days), `1-30 days`, `31-60 days`, `61-90 days`, `Over 90` (≥ 91). Days_Past_Due = B1 − Due_Date; `MAX(0, …)` is accepted too.

**Customers are the same 8 in every dataset** (they're pre-filled in column A); roles and amounts change per seed.

## 3. The mess (Task 1 traps)

1. Terms text with trailing spaces (≥ 3 rows) and odd case (≥ 2 rows). XLOOKUP is case-insensitive but needs `TRIM`.
2. `Due on receipt` terms (0 days).
3. Boundary rows: at least one each at exactly 30, 31, 60, 61, 90 and 91 days past due.
4. Two or three credit notes (`CN-…`, negative balances). They age by their own date like everything else.
5. Row 2 is always a clean `Net 30` invoice (formulas are filled down from it).

## 4. Tasks and points

| Task | What | Points |
|---|---|---|
| 1 Tag the open items | F Due_Date 6, G Days_Past_Due 6, H Bucket 8 (per column: share right × formula/robustness multiplier) | 20 |
| 2 Aging summary | 40 bucket cells 20, G totals 5, H % Over 90 5, row 12 totals 5 | 35 |
| 3 Fix Tom's reserve | D18 6, D21 6, D22 8 (only the cells Tom got wrong; his typed D18 earns nothing, and D22 gets cascade credit only once D18 and D21 are fixed), checkboxes 5 | 25 |
| 4 Explain it | Credit-hold customer 5 (2 if consistent with their own table), total Over 90 $ 5 | 10 |
| Time | Scaled by work done | 10 |

**Tom's planted errors:** (A) `D21 = B21*C20`, so Over 90 is reserved at the 61–90 rate; (B) `D18` is a typed number that is right today and wrong on any other data. `D22 = SUM(D17:D21)` is correct.

**Task 3 checkboxes:** right: "Over 90 is reserved at the 61–90 rate", "The 1–30 reserve is a typed number". Decoys: "Current balances shouldn't carry a reserve", "Credit notes should be left out of the reserve".

**Task 4 answer:** the customer with the most money over 90 days. A different customer (the decoy) has the largest total balance, mostly current. The total Over 90 is `F12`.

## 5. Generator guarantees (every dataset, hidden ones too)

- The answer customer leads Over 90 by ≥ 15% and ≥ $3,000; the decoy has the largest total by ≥ 10% and isn't the answer.
- No customer other than the answer has Over 90 above 60% of its total and over $8,000 (keeps "biggest problem" unambiguous).
- §3's mess counts hold; credit notes belong to non-answer customers.

## 6. Feedback rules

| ID | Trigger | Message gist |
|---|---|---|
| A1 | Most trailing-space Terms rows wrong in F | Terms have trailing spaces; wrap in TRIM |
| A2 | Rows at exactly 30/60/90 days land one bucket late (or 31/61/91 one early) | Bucket boundaries: 30 days is 1-30, 91 is Over 90 |
| A3 | A helper formula uses `TODAY(` | Age off B1, not TODAY(): the aging is as of month-end |
| A4 | G right now, wrong on hidden | Days_Past_Due uses a typed date; use B1 |
| A5 | Bucket cells hard-wired / break on hidden | Summary must follow the helper columns |
| A6 | % Over 90 divided by the grand total | Each customer's % is over its own total |
| A7 | D21 still uses C20 | Over 90 reserved at the 61-90 rate |
| A8 | D18 still typed | Typed reserve won't update |
| A9 | Picked the decoy customer | Largest balance ≠ most overdue |
| A10 | Ranges stop at the last row and break on the longer export | Use whole columns |
| A11 | Other typed cells | Generic typed-in message |

## 7. Acceptance (harness `dev/harness-ar.html` + unit tests)

- Reference (XLOOKUP+TRIM, nested IF, SUMIFS) and alternative (VLOOKUP+TRIM, LOOKUP array, SUMPRODUCT, MAX(0,…)): 100, 3/3.
- No TRIM: A1, 0/3. Boundary off-by-one (`<30`): A2. TODAY(): A3, 0/3. Typed as-of date: A4, 1/3 (passes only the longer October set). Tom's section untouched: A7 + A8.
- Empty submission: 0.
