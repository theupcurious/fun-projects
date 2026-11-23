# Case 2: "The Budget vs Actual Brief" (spec)

_v0.1, 2026-11-23. First paid case in the Starter Pack (§11). Same engine and grading model as [Case 1](CASE-SPEC.md). This spec only spells out what is different. Formula support was checked in Univer 1.4.0 before writing it (§10)._

**Status (2026-11-23): built.** Page at `/case/budget-vs-actual/`, code in `src/cases/budget-vs-actual/`. The acceptance tests pass in `tests/budget-vs-actual.*.test.js` and `dev/harness-bva.html`. Not yet linked from the landing page or behind payment.

## 1. At a glance

| | |
|---|---|
| **Role** | FP&A Analyst, entry to mid level |
| **Time limit** | **30 minutes** (countdown; submits itself at 0:00) |
| **Format** | Brief panel on the left; live 5-tab workbook on the right |
| **Tasks** | 4 chained tasks: clean → compare → fix → explain |
| **Score** | 100 points, plus the robustness result from 3 hidden datasets |
| **What's new vs Case 1** | The **reporting month changes** on hidden data, the budget is **wide** (months across), and the planted errors live in a forecast |

**Why this case:** monthly Budget vs Actual (BvA) is the most common FP&A deliverable and a standard interview task. It tests skills Case 1 doesn't:
- 2D lookups into a wide budget;
- formulas driven by a month input;
- sign and threshold logic;
- number-vs-text lookup failures;
- drilling into transactions to explain a variance.

## 2. The brief (left panel, verbatim)

> **From:** Priya Nair, FP&A Director · **To:** you · **Subject:** October BvA for tomorrow's business review
>
> Hi, Leo is out today and I need the October budget vs actual for tomorrow morning. The GL export is in, but it's the usual mess.
>
> 1. **Tag the GL export** in `GL_Export`: which P&L line each row belongs to, and whether it's in the reporting month. If an account isn't in the chart of accounts, call it `Unmapped`.
> 2. **Build the BvA** in `BvA_Summary`: actual, budget, variance $ and %, and flag anything over **both 10% and $5,000** either way.
> 3. **Check Leo's full-year outlook** at the bottom. The total looks off to me.
> 4. **Tell me** which line is the biggest problem, what caused it, and how much is sitting in Unmapped.
>
> Use the reporting month in `B1` everywhere. We run this every month, so it has to work when I change that cell. Thanks, Priya

**Rules box** (also on the start screen):
- Use formulas. Typed-in numbers are marked as hard-coded.
- Don't delete, sort or retype rows in `GL_Export` A–E. Exclude rows with formulas.
- Helper columns go in `GL_Export` **F–G** as headed. One formula per column, filled down.
- Variance = **Actual − Budget** (positive = overspend). Var % = Var $ ÷ Budget.
- Your workbook will be re-run on hidden data, **including a different reporting month**.

## 3. Workbook

### 3.1 `GL_Export` (inputs A–E, about 55 rows)

| Col | Header | Type | Example |
|---|---|---|---|
| A | Posting_Date | date | `2026-10-14` |
| B | Cost_Center | text | `CC-110` (noise; not graded) |
| C | Account | number, **some stored as text** | `6200`, `"6200"` |
| D | Description | text | `Figma annual seats`, `Oct accrual - contractors` |
| E | Amount | number (credits negative) | `-6,400` |
| F | **Line** | _candidate formula_ | |
| G | **In_Month** (TRUE/FALSE) | _candidate formula_ | |

**Planted messiness** (every dataset has all five):
1. **Account stored as text:** 18–25% of `Account` cells are text. A lookup against the numeric chart of accounts fails until they're converted (`--C2`, `VALUE`). This is the number-one real-world lookup failure. An `IFERROR(…,"Unmapped")` wrapped around a broken lookup silently mislabels these rows, and rule E1 catches it.
2. **Late postings:** 2 rows dated in the **previous month** (the export window starts on the 28th). In_Month must be FALSE.
3. **Accrual and reversal:** a pair in the same month and account, +X and −X (X = 4,000–9,000). Both must count, because they net to zero. Filtering out negatives (`>0`) overstates that line.
4. **Unmapped account:** 1 account (2–3 rows, 1,000–4,000 in total) not in the chart, e.g. `6450 Cloud hosting`. Line must be `Unmapped`, and the total is a Task 4 answer.
5. **Cause evidence:** on the line with the biggest overspend, the descriptions show the cause (§4, Task 4). The other lines have ordinary descriptions.

### 3.2 `Chart_of_Accounts`
Account (number) → Line. 6 lines: `Salaries`, `Contractors`, `Software`, `Travel`, `Marketing`, `Rent`, with 2–3 accounts each.

### 3.3 `Budget` (wide)
Row 1: `Line`, then **12 month columns with real dates** (1st of each month, shown as `Jan-26`). Rows 2–7: the six lines in the same order as `BvA_Summary`. The candidate needs a 2D lookup (`INDEX/MATCH`, `XLOOKUP` on the header row, or `SUMIFS` across the row) keyed on `B1`.

### 3.4 `Prior_YTD`
Line → actual spend from January through the **previous** month. Used only by Leo's outlook.

### 3.5 `BvA_Summary`

| | A | B | C | D | E | F |
|---|---|---|---|---|---|---|
| 1 | Reporting month | **`2026-10-01`** (input, shown `Oct-26`) | | | | |
| 3 | Line | Actual | Budget | Var $ | Var % | Flag |
| 4–9 | Salaries … Rent | _task 2_ | _task 2_ | _task 2_ | _task 2_ | _task 2_ |
| 10 | **Total** | _task 2_ | _task 2_ | _task 2_ | _task 2_ | (blank) |
| 12 | **Full-year outlook (Leo)** | | | | | |
| 13 | Line | Prior YTD | Month Actual | Remaining Budget | Latest Estimate | FY Budget |
| 14–19 | Salaries … Rent | `=XLOOKUP(...Prior_YTD...)` ✓ | `=B4` ✓ | `=SUM(Budget!K2:M2)` ← **planted error A** | `=B14+C14+D14` ✓ | `=SUM(Budget!B2:M2)` ✓ |
| 20 | **Total** | `=SUM(B14:B19)` ✓ | ✓ | ✓ | `=SUM(E14:E18)` ← **planted error B** | ✓ |

- **Planted error A (double count and hard-coded):** Remaining Budget sums **Oct–Dec**, but October is already in Month Actual, so it's counted twice. It's also a fixed range, so it breaks when `B1` changes. The fix is months after `B1`, e.g. `=SUMIFS(Budget!$B2:$M2,Budget!$B$1:$M$1,">"&$B$1)`.
- **Planted error B (range misses a row):** Total Latest Estimate leaves out Rent.
- Both errors are the same in every dataset; only the numbers change. `B1` is an **input** that hidden datasets replace.

## 4. Tasks and expected answers

The reference calculation is in JS, as in Case 1. The workbook is never the source of truth.

### Task 1: Tag the export (20 pts)
| Cell(s) | Expected | Pts |
|---|---|---|
| F Line | line from the chart, text accounts converted; `Unmapped` for accounts not in the chart | 10 |
| G In_Month | TRUE when Posting_Date is in the month of `B1`; FALSE for late postings | 10 |

Graded per column (share of rows correct × points), with the Case 1 hard-coding and robustness rules. **Hidden datasets change `B1`, so a G formula with a typed date (`>=DATE(2026,10,1)`) fails them.**

### Task 2: BvA table (35 pts)
| Cell(s) | Expected | Pts |
|---|---|---|
| B4:B9 Actual | SUM of Amount where Line matches and In_Month (credits included) | 10 |
| C4:C9 Budget | the Budget value in the column whose header = `B1` | 8 |
| D4:D9 Var $ | B − C | 4 |
| E4:E9 Var % | D ÷ C | 5 |
| F4:F9 Flag | `AND(ABS(E)>10%, ABS(D)>5000)` | 4 |
| Row 10 totals | B/C/D sums; E10 = D10 ÷ C10 | 4 |

Tolerance: 0.5 on money, 0.0005 on percentages. Flag accepts TRUE/FALSE or 1/0.

### Task 3: Fix Leo's outlook (25 pts)
| Cell(s) | Expected | Pts |
|---|---|---|
| D14:D19 Remaining Budget | budget for months **after** `B1`, as a formula that follows `B1` | 12 |
| E20 Total Latest Estimate | SUM of all six lines | 8 |
| "What was wrong" checkboxes (panel) | ☑ "The outlook counts this month twice" ☑ "The total leaves out a line". Decoys: ☐ "Prior YTD includes this month" ☐ "FY Budget is quarterly, not monthly" | 5 |

E14:E19 and the other row-20 cells are already correct. They're checked only for tampering: if they change value on visible data without the inputs changing, they get the D6-style "you broke a working cell" feedback.

### Task 4: Explain it (10 pts, all in the brief panel)
- **Biggest problem (dropdown, 4 pts):** the one line with the largest **unfavourable** flagged variance. The generator guarantees exactly one.
- **Cause (dropdown, 4 pts):** one of the options below. The generator plants exactly one cause on that line:

  | Option | Evidence planted in GL rows for that line |
  |---|---|
  | One large one-off invoice | one row ≥ 55% of the overspend, description like `Annual license - prepaid 12 months` |
  | More spend across many invoices | overspend spread over 5+ rows, each about the usual size, more rows than other months' run-rate |
  | Accrual not reversed | an accrual row `Sep accrual - …` with no matching reversal, ≥ 60% of the overspend |
  | Budget phasing | decoy (never correct) |
  | Data error | decoy (never correct) |

- **Unmapped total (number field, 2 pts):** the In_Month total of Unmapped rows, ±0.5.
- **Consistency credit:** if the candidate's own table points to a different line and they picked it, 2 of 4 for the line (as in Case 1).
- **Note to Priya:** free text, not scored, shown in the report.

## 5. Grading

Same as Case 1 §5–6:
- per-cell credit is 100 / 60 / 25 / 60 (cascade) / 0;
- 3 hidden datasets, plus a tamper check on `GL_Export` A–E and the input sheets;
- time points scale with work done;
- bands 85+ / 70–84 / under 70, capped at Borderline unless the hidden check is 3/3.

**Hidden datasets (what makes this case different):**

| Set | Reporting month (`B1`) | GL rows | Why |
|---|---|---|---|
| 1 | **Nov-26** | ~50 | Anything hard-coded to October breaks (budget column, In_Month dates, Leo's Oct–Dec range) |
| 2 | **Jun-26** | ~55 | Mid-year: the remaining-budget fix must sum 6 months, not 2 |
| 3 | Oct-26 | ~90 | Ranges that stop at the visible last row break |

They replace: `GL_Export` A–E, `Budget` B2:M7, `Prior_YTD` B, the chart of accounts (same lines, a different unmapped account) and `BvA_Summary!B1`. F–G are filled down from row 2, as in Case 1.

**Cascade check:** recompute Task 2 from the candidate's own F–G columns, as in Case 1.

### 5.1 Rule-based feedback

| ID | Trigger | Message |
|---|---|---|
| E1 | Text-account rows get `Unmapped` or `#N/A` in F | "Some account numbers are stored as text, so the lookup can't find them. Convert with `--` or VALUE first." |
| E2 | A line's actual is short by exactly the credits on it | "Your totals drop negative amounts. The accrual and its reversal both count; they net to zero." |
| E3 | In_Month TRUE on a late posting | "Two rows are dated last month. Filter by the reporting month in B1." |
| E4 | Budget cells right on visible data, wrong on another month | "Your budget lookup always reads October. Look up the column that matches B1." |
| E5 | G column right on visible data, wrong on another month | "In_Month uses a typed date. Compare against B1 so it works next month." |
| E6 | Var % = D ÷ B (divided by actual) | "Var % is Var $ ÷ Budget, not ÷ Actual." |
| E7 | Flag misses the favourable line (no ABS) | "Underspends over both thresholds should be flagged too. Use ABS." |
| E8 | Flag TRUE on the >10% but <$5k line (OR instead of AND) | "Flag only when a line is over both 10% and $5,000." |
| E9 | D14:D19 still include the current month | "The outlook still counts this month's budget on top of its actual." |
| E10 | E20 still misses a row | "Total Latest Estimate still leaves out Rent." |
| E11 | Unmapped total missing or wrong | "Account 6450 isn't in the chart of accounts. Priya needs to know how much is sitting there." |
| E12 | Any Task 2 cell typed in | Same as Case 1 D6. |
| E13 | Ranges stop at the last visible row | Same as Case 1 D11. |

## 6. Data generation guarantees

`generateCase2(seed, { month, rows })` must guarantee (retrying until true):
- all five messiness types from §3.1;
- **exactly one** line with Var % > +10% **and** Var $ > 5,000 (the Task 4 answer), carrying one planted cause;
- **exactly one** favourable line with Var % < −10% and |Var $| > 5,000 (tests ABS);
- **exactly one** line with |Var %| > 10% but |Var $| < 5,000 (tests AND);
- the other lines within ±8%;
- the accrual pair is not on the answer line, so the two traps don't overlap;
- planted error A changes the total Latest Estimate by ≥ 3%;
- for the "many invoices" cause, the answer line has ≥ 5 rows and no single row is ≥ 35% of its overspend;
- for the other two causes, the evidence row meets the thresholds in §4.

## 7. Report additions

- The hidden-data line names the month that broke it: "On **November**'s data, your budget lookup still read October."
- Task 4 feedback quotes the evidence row for wrong cause answers: "The Contractors overspend is mostly one row: *Annual license - prepaid 12 months* (18,000)."

## 8. Acceptance tests

1. **Reference** (`--` lookup with IFERROR→Unmapped, EOMONTH In_Month, SUMIFS actuals, INDEX/MATCH budget, SUMIFS `">"&B1` remaining) → 100, 3/3.
2. **Alternative** (VALUE + VLOOKUP exact, MONTH/YEAR In_Month, SUMPRODUCT actuals, XLOOKUP on the header row, OFFSET remaining) → 100, 3/3.
3. **October hard-coded** in the budget lookup → right on visible, fails hidden sets 1–2, E4.
4. **No text conversion** (plain lookup + IFERROR Unmapped) → F wrong on text rows, cascade credit in Task 2, E1, and the Unmapped total is wrong.
5. **`SUMIFS(…,">0")`** on amounts → E2.
6. **Flag with OR, no ABS** → E7 and E8.
7. **Leo's D column fixed for October only** (`=SUM(Budget!L2:M2)`) → right on visible, fails sets 1–2, E9 on hidden.
8. **Generator:** 1,000 seeds × 3 months meet §6.
9. **Timing:** a finance volunteer finishes the reference in ≤ 25 minutes.

## 9. Engine changes (shared by every new case)

Case 1's code is specific to Case 1. Before building Case 2, move the case-specific parts behind a case definition. Nothing about the hidden-run trick changes.

| Now (Case 1 only) | Becomes |
|---|---|
| `workbook.js` knows Raw_Export/PnL addresses | `cases/<id>/definition.js`: sheets, input ranges replaced on hidden runs, helper columns to fill down, graded cells, tamper ranges |
| `generate.js`, `reference.js`, `score.js` | per case: `generate`, `reference`, `diagnose` (E-rules); **shared** `credit.js` for per-cell credit, robustness, bands and time |
| `runHidden` replaces fixed cells | generic: replace every declared input range, fill declared helper columns from row 2, materialise shared formulas |
| Panel markup in `app.js` | per case: brief HTML, checkbox options, dropdowns, **number field** (new for Case 2) |
| `/case/` | `/case/<slug>/` per case, e.g. `/case/budget-vs-actual/`, each with its own SEO title and description; the paid ones check the unlock (§11) |

Case 1 must still pass its 12 tests and the harness after the refactor.

## 10. Univer formula check (done)

Each of these was run in Univer 1.4.0 and matched Excel's result:
- `XLOOKUP(--"6200", …)` and a text-vs-number lookup returning the if-not-found value;
- `INDEX/MATCH` and `XLOOKUP` on a date header row;
- `SUMIFS` and `SUMPRODUCT` across a row with `">"&date` and `"<="&date`;
- `EOMONTH`, `TEXT(…,"mmm-yy")`, `OFFSET`.

## 11. Starter Pack context

- **Free:** Case 1, Month-End P&L.
- **Starter Pack, about $29, one payment:**
  - Case 1 with new data on every attempt;
  - **Case 2, Budget vs Actual** (this spec);
  - **Case 3, AR Aging** (next spec): dates, ageing buckets, messy customer names, credit notes.
- **Unlock:** a Lemon Squeezy license key checked in the browser (to confirm), or a small Worker. Paid case data can still be pulled out of the bundle by a determined user, which is accepted for now.

## 12. Open questions

- **Price:** $29 for 3 cases, or $19 for this starter and a bigger pack later? The research found competitors at $19/39/59.
- **Cost centers:** add a cost-center dimension (a 2-criteria SUMIFS) in a later "hard mode" rather than here. It adds time without testing a new skill.
- **Signs:** the brief fixes the sign convention (Actual − Budget). Some companies show favourable as positive. Teaching that difference belongs in the report, not the grading.
