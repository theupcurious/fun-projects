# Case 1: "The Month-End Boss Brief" (spec)

_v0.2, 2026-11-23 (updated during the build). The free Financial Analyst case for the MVP. Engine: Univer 1.4.0 (see [../spike-univer/FINDINGS.md](../spike-univer/FINDINGS.md)). The case content is the product, so this spec decides the build._

## 1. At a glance

| | |
|---|---|
| **Role** | Financial Analyst / FP&A, entry to mid level |
| **Time limit** | **25 minutes** (shown as a countdown; the case submits itself at 0:00) |
| **Format** | Brief panel on the left; live 4-tab workbook on the right |
| **Tasks** | 4 chained tasks: clean → summarise → fix → conclude |
| **Score** | 100 points, plus a separate **robustness** result from 3 hidden datasets |
| **After submit** | Readiness report, then the pre-order offer (§9) |
| **Device** | Laptop or desktop only. On a phone: a "send me the link" email box |

## 2. The brief (left panel, verbatim)

> **From:** Dana Reyes, VP Finance · **To:** you · **Subject:** Q3 numbers for the 2pm board deck
>
> Hi, the Q3 regional numbers need to be in the board deck by 2pm. Sam started on the workbook before leaving, but the export is messy and I don't trust the summary.
>
> 1. **Clean up the export** in `Raw_Export` so we only count real Q3 sales, once each.
> 2. **Finish the regional P&L** in `PnL_Summary`: revenue, COGS, gross margin and variance against budget for each region.
> 3. **Check Sam's operating profit section.** Something in it is off. Fix it.
> 4. **Tell me in one line** which region missed budget and what drove it.
>
> Build it with formulas, please. Finance will re-run this workbook on the October export, so it has to work if the data changes. Thanks, Dana

**Rules box under the brief** (also shown on the start screen, so the hidden-data check is never a surprise):
- Use formulas. Typed-in numbers will be marked as hard-coded.
- **Don't delete, sort or retype rows in `Raw_Export` columns A–F.** Exclude bad rows with formulas instead.
- Put your helper columns in `Raw_Export` columns **G–I** exactly as headed. One formula per column, filled down.
- Any correct method counts: XLOOKUP, VLOOKUP, INDEX/MATCH, SUMIFS, SUMPRODUCT, FILTER.
- Your workbook will be re-checked on hidden data after you submit.

## 3. Workbook

### 3.1 `Raw_Export` (inputs A–F, about 40 rows, read-only feel but editable)

| Col | Header | Type | Example |
|---|---|---|---|
| A | Invoice_ID | text | `INV-30417` |
| B | Invoice_Date | date | `2026-08-14` |
| C | Region | text | `North`, `"South "`, `" east"` |
| D | Product_Code | text | `HW-01` |
| E | Revenue | number (some rows **text**) | `4,120` |
| F | COGS | number | `2,390` |
| G | **Region_Clean** | _candidate formula_ | |
| H | **Category** | _candidate formula_ | |
| I | **Include** (TRUE/FALSE) | _candidate formula_ | |

**Planted messiness**, generated per dataset (§7). Every dataset has **all five**:
1. **Spacing and case:** 25–35% of `Region` values have leading or trailing spaces or wrong case (`"South "`, `" east"`, `"NORTH"`). SUMIFS ignores case but not spaces, so TRIM is required, and PROPER is optional.
2. **Exact duplicate row:** 1 invoice appears twice, all fields identical. Include must be TRUE for exactly one copy, e.g. `COUNTIF($A$2:A2,A2)=1`.
3. **Out-of-period rows:** 2 rows dated in **June** (Q2). Include must be FALSE.
4. **Revenue stored as text:** 2 rows have `Revenue` as text with a thousands separator (`"2,150"`). SUMIFS silently skips them, so the candidate needs a numeric fix, e.g. a VALUE-based helper or SUMPRODUCT with `--`. _Accepted fixes:_ any method where the final regional revenue includes them.
5. **Unmapped-looking code:** 1 row uses a lowercase code (`hw-01`). XLOOKUP and VLOOKUP are case-insensitive, so it maps fine. It's there as a decoy, and exact-match TRUE/FALSE mistakes are caught.

### 3.2 `Products` (lookup table)

| Product_Code | Category |
|---|---|
| HW-01, HW-02 | Hardware |
| SW-01, SW-02 | Software |
| SV-01 | Services |

### 3.3 `Budget` (given)

| Region | Q3_Revenue_Budget |
|---|---|
| North, South, East, West | numbers (§7 sets them) |

### 3.4 `PnL_Summary`

Pre-filled labels, with Sam's opex section in rows 8–14 (the errors are in rows 13–14):

| | A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|---|
| 1 | Region | Revenue | COGS | Gross Profit | GM % | Budget | Var % vs Budget |
| 2–5 | North / South / East / West | _task 2_ | _task 2_ | _task 2_ | _task 2_ | _task 2_ | _task 2_ |
| 6 | **Total** | _task 2_ | _task 2_ | _task 2_ | _task 2_ | _task 2_ | _task 2_ |
| 8 | **Operating expenses** (Sam's) | | | | | | |
| 9 | Salaries | value | | | | | |
| 10 | Rent | value | | | | | |
| 11 | Marketing | value | | | | | |
| 12 | Freight | value | | | | | |
| 13 | Total Opex | `=SUM(B9:B12)+B12` ← **planted error A** (double-counts Freight) | | | | | |
| 14 | Operating Profit | typed number ← **planted error B** (hard-coded, stale) | | | | | |

Opex values (rows 9–12) are inputs, swapped on hidden datasets. Sam's typed Operating Profit is the correct value **for the previous month's numbers**, so it's wrong on the visible data too. It's wrong by an amount that looks plausible (5–12%), so the candidate has to check it, not just notice it.

## 4. Tasks and expected answers

The correct answer always comes from a JavaScript **reference calculation** on the same dataset (§7). The workbook is never the source of truth.

### Task 1: Clean the export (25 pts)
| Cell(s) | Expected | Pts |
|---|---|---|
| G2:G_n Region_Clean | trimmed, proper-case region | 8 |
| H2:H_n Category | category from `Products` | 7 |
| I2:I_n Include | FALSE for the 2 June rows and the 2nd copy of the duplicate; TRUE otherwise | 10 |

Graded per column: the share of rows correct × points. A column must be **all formulas** to get more than 25% of its points (see §5.2).

### Task 2: Regional P&L (35 pts)
| Cell(s) | Expected | Pts |
|---|---|---|
| B2:B5 Revenue | sum of numeric Revenue where Include, by clean region (text-revenue rows included) | 10 |
| C2:C5 COGS | same for COGS | 6 |
| D2:D5 Gross Profit | B − C | 4 |
| E2:E5 GM % | D / B | 4 |
| F2:F5 Budget | lookup from `Budget` | 3 |
| G2:G5 Var % | (B − F) / F | 4 |
| Row 6 totals | sums; total GM % = total D / total B (not an average of %) | 4 |

**Tolerance:** absolute 0.5 on money, 0.0005 on percentages. Formatting is ignored.

### Task 3: Fix Sam's section (20 pts)
| Cell | Expected | Pts |
|---|---|---|
| B13 Total Opex | `SUM` of rows 9–12 exactly once | 8 |
| B14 Operating Profit | Total Gross Profit (D6) − Total Opex (B13), **as a formula referencing those cells** | 8 |
| "What was wrong" checkboxes (in the brief panel) | ☑ "Freight counted twice" ☑ "Operating profit was typed in" (2 true, 2 decoys) | 4 |

### Task 4: One-line takeaway (10 pts)
- **Region dropdown (brief panel):** the one region with Var % < −10%. Every dataset guarantees exactly one (§7). **5 pts**
- **Driver dropdown (brief panel):** options are `Hardware volume`, `Software volume`, `Services volume`, `Discounting`, `Data error`. The correct answer is the category with the largest shortfall, where shortfall = region budget × prior-quarter share of that category − actual Q3 revenue in that category (Include rows only). The prior-quarter mix is a small table in the brief panel. **5 pts**
- **Consistency credit:** if the candidate's own (wrong) table points to a different region and they picked it, give **2 of 5** for the region. They reasoned correctly from bad numbers.
- **Note to Dana (brief panel), free text:** not graded. It's shown back in the report as "your note to Dana".

## 5. Grading engine

### 5.1 Per graded cell
For each graded cell, record: `value_ok` (matches the reference on the visible data), `has_formula` (`getFormulas()` is not empty), and `robust` (matches the reference on **all 3** hidden datasets).

| Situation | Credit |
|---|---|
| value_ok + has_formula + robust | 100% |
| value_ok + has_formula, fails some hidden sets | 60%, and the report names the hidden case that broke it |
| value_ok but **no formula** (hard-coded) | 25%, flagged "hard-coded" |
| wrong value, but **consistent** with the candidate's own upstream cells (cascade) | 60% for Task 2 cells, flagged "correct method, wrong input from Task 1" |
| wrong | 0% |

**Cascade check:** recompute the Task 2 reference using the candidate's **own** G–I columns (as read from the visible workbook) instead of the true ones. If the candidate's B–G cells match that recomputation, the method was right.

### 5.2 Hidden datasets (robustness)
- **3 hidden datasets** per attempt, generated from fresh seeds (§7). They replace **only** these inputs: `Raw_Export` A–F, `Budget` B, `PnL_Summary` B9:B12, and the prior-mix table.
- `Raw_Export` row counts are **35, 40 + 12, and 40**, so at least one set has extra rows. G–I formulas are filled down from the candidate's row-2 formula, the way Excel would.
- **Input-tampering check before the re-run:** compare the candidate's `Raw_Export` A–F with the original. If rows were deleted, sorted or edited, skip the hidden re-run for Task 1 and 2 cells. Cap robustness credit at 60% and show: "You edited the input rows. Dana's October export won't have those edits."
- **Robustness result** in the report: "Passed X of 3 hidden datasets", plus a list of the cells that broke, e.g. "B4 was typed in", "B2 ignores rows where Revenue is text".

### 5.3 Rule-based feedback (no AI)
Each rule runs on the formula text (via the formula tokenizer) and on the values. It produces one line in the report.

| ID | Trigger | Message |
|---|---|---|
| D1 | G column has no TRIM/CLEAN and a padded region exists | "Region names have extra spaces. TRIM them before summing." |
| D2 | Revenue total is short by exactly the text-revenue rows | "2 revenue values are stored as text, so SUMIFS skipped them." |
| D3 | Include TRUE for a June row | "June invoices are Q2. Exclude them by date." |
| D4 | Both duplicate rows Include TRUE | "INV-xxxxx is in the export twice." |
| D5 | VLOOKUP with approximate match (4th arg TRUE or missing) | "VLOOKUP without FALSE does an approximate match. Use exact match." |
| D6 | A Task 2 cell has no formula | "B4 is typed in. It won't update next month." |
| D7 | Total GM % = AVERAGE of the region GM % values | "Total margin should be total GP ÷ total revenue, not an average of percentages." |
| D8 | B13 still double counts | "Freight is still counted twice in Total Opex." |
| D9 | B14 has no formula | "Operating Profit is still a typed number." |
| D10 | A Var % sign is flipped | "Variance is (Actual − Budget) ÷ Budget. Your sign is reversed." |

## 6. Score and readiness bands

- **Score:** Task 1 (25) + Task 2 (35) + Task 3 (20) + Task 4 (10) = 90, **plus 10 for time**: 10 pts if submitted in ≤ 20:00, sliding to 0 at 25:00. Time points are multiplied by (task points ÷ 90), so speed only counts for work done.
- **Bands:**
  - **85–100 "Test-ready"**
  - **70–84 "Borderline. You'd likely pass a basic screen, not a case"**
  - **< 70 "Not yet"**
- **Band cap:** if the hidden-data check is not 3/3 (or was skipped because inputs were edited), the band is at most Borderline, whatever the score.
- The robustness result is shown **separately** from the score ("3/3 hidden datasets"), so it reads as a distinct, serious check.

## 7. Data generation (deterministic)

- `generateCase(seed) → { raw, products, budget, opex, priorMix, reference }`, in plain TypeScript with no Univer dependency, so the reference calculation is unit-testable.
- **Visible dataset:** one fixed seed, the same for everyone, so SEO screenshots and walkthroughs match. **Hidden datasets:** random seeds per attempt, stored with the attempt.
- **Guarantees every generated dataset must satisfy** (the generator retries until they hold):
  - all 5 messiness types from §3.1 are present, and the duplicate is never in row 2;
  - **exactly one** region has Var % < −10%, and the others are > −5%;
  - that region's shortfall is mostly (≥ 60%) in one category, which sets the Task 4 driver;
  - Sam's stale Operating Profit is off by 5–12% from the true value;
  - every region's revenue is between 15% and 40% of the total, so no region is trivial.
- **Planted errors A and B are identical** in every dataset. Only the numbers change.

## 8. Edge cases

| Case | Handling |
|---|---|
| Candidate uses SUMPRODUCT or FILTER and leaves G–I blank | Task 1 scores 0 (columns are required by the brief). Task 2 is still graded on values and robustness |
| Candidate adds extra helper columns beyond I | Allowed. They're filled down on hidden sets the same way as G–I |
| Formula returns an error (`#N/A`, `#VALUE!`) | Treated as wrong. Rule D1/D5 explains the likely cause |
| Candidate rewrites Sam's rows 9–12 values | Tampering check flags it the same way as Raw_Export edits |
| Timer hits 0:00 mid-edit | Commit the active cell editor, then grade |
| Browser refresh mid-case | Save the workbook snapshot and time left to `localStorage` every 10 s; offer to resume once |

## 9. Report and offer

**Report order:**
1. Score and band, with time taken.
2. **Hidden-data check:** "Passed 2 of 3. B4 was typed in; on October's export it was 31% off."
3. Task-by-task bars.
4. Up to 5 feedback lines from §5.3, worst first.
5. Your note to Dana.
6. The offer.

**Offer** (pre-order, since there's no checkout yet):
> **Financial Analyst Interview Pack: 5 timed Boss Briefs.** Month-End P&L (this one, with new data), Budget vs Actual, AR Aging, SaaS Churn, 3-Statement Check. **Launching soon. Pre-order price $39** (then $49).
> [email field] **Reserve my pack**

There's also a softer option for everyone who finishes: **"Email me this report"**, which counts as the cheaper interest signal.

## 10. Events to track

`case_view`, `case_start`, `task_first_edit{1..4}`, `case_submit{score, robust, time}`, `case_timeout`, `report_view`, `report_email`, `preorder_click`, `preorder_submit`, `mobile_link_request`, `resume_offer{accepted}`.

## 11. Acceptance tests (before launch)

1. **Reference solution** (helper columns + SUMIFS) → 100 points, 3/3 hidden.
2. **Alternative solution** (INDEX/MATCH + SUMPRODUCT for the text revenue) → 100 points, 3/3 hidden.
3. **Hard-coded East revenue**, otherwise perfect → East cells get 25% credit, flagged D6, hidden 0/3 on that cell.
4. **Deleted the duplicate row by hand** → tampering message, robustness capped.
5. **No TRIM** → Task 1 G column wrong; Task 2 gets 60% cascade credit; D1 shown.
6. **AVERAGE for total GM %** → D7 shown, that cell 0%.
7. **Approximate VLOOKUP** → D5 shown.
8. **Generator:** 1,000 seeds all satisfy §7's guarantees; reference calculations unit-tested.
9. **Timing:** a finance volunteer finishes the reference solution in ≤ 20 minutes. If not, cut `Raw_Export` to 30 rows.

## 12. Open questions

- ~~Prior-quarter mix table for Task 4~~ Decided: brief panel, with the Task 3 checkboxes and Task 4 dropdowns, so the workbook stays 4 tabs and nothing graded lives in PnL row 16.
- **Google Sheets toggle:** Sheet Drill has one. Skip for v1; Univer behaves like Excel.
- **Same visible dataset for everyone:** it helps SEO and shared walkthroughs, but answers can leak. The hidden datasets keep the score honest, so accept the leak.
