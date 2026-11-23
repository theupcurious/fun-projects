# Univer test: findings

_2026-11-23. Univer `@univerjs/presets` 1.4.0 (Apache-2.0), pinned to a release more than 2 weeks old. Run with `npm run dev` here, or the `excel-spike-univer` entry in `.claude/launch.json`._

**Verdict: use Univer for the MVP.** All 15 checks passed. The only real cost is download size, which is manageable (see below).

## What was tested (`src/main.js`)
A workbook like the "Boss Brief": `Raw` (50 messy rows with leading and trailing spaces in region names), `Map` (a product-code lookup table) and `Summary`. The candidate's answers were entered as formulas. One cell (East revenue) was deliberately **hard-coded** with the correct value for the visible data.

| Check | Result |
|---|---|
| TRIM, XLOOKUP, SUMIFS (whole-column refs), INDEX/MATCH, IFERROR | ✔ all correct |
| Read the **formula** in a cell as well as its value (`getFormulas()`) | ✔ e.g. `=SUMIFS(Raw!$D:$D,Raw!$F:$F,A2)` |
| Spot a hard-coded cell (it has a value but no formula) | ✔ |
| Re-run the candidate's workbook on a **hidden dataset** (different numbers, 14 more rows) as a second, non-visible workbook | ✔ real formulas recalculated correctly |
| The hidden re-run **catches the hard-coded cell** | ✔ got 20,283, hidden data needs 48,728 |
| The visible grid stays untouched; the hidden workbook is cleaned up afterwards | ✔ |
| Split a formula into its parts for feedback (`sequenceNodesBuilder`) | ✔ `SUMIFS Raw!$D:$D Raw!$F:$F A2` |
| Click a cell, type `=SUMIFS(D:D,F:F,"North")`, press Enter | ✔ value 36,500, matches the summary |
| Other functions the cases may need (from the library source) | UNIQUE, FILTER, LET, LAMBDA, TEXTSPLIT, SUMPRODUCT, EOMONTH, ROUND, CLEAN, COUNTIFS all implemented |

**Timings (dev build on a laptop):** start Univer in about 10 ms, first workbook load and calculation about 745 ms, hidden re-run about 110 ms.

## Download size: the one real cost
- Main bundle: **6.8 MB raw / 1.8 MB gzipped**, plus 17 KB of CSS. Hyphenation dictionaries for other languages download separately, only when needed.
- On a mobile 4G connection, expect a few seconds to load. That's fine for a case people chose to start, but too heavy for SEO pages.
- **What this means for the build:**
  - SEO and landing pages must be plain static pages with **no Univer**.
  - Load Univer only on the case page, in the background while the candidate reads the brief.
  - Later, try the formula web worker (`workerURL`) and trimming the preset's unused features to reduce size.

## How the hidden-data re-run works (carry this into the grader)
1. Save the candidate's workbook with `wb.save()`.
2. Clone it and replace **only the input columns** with hidden data. Keep every candidate formula, and fill their row-2 formulas down for any extra rows, the way Excel would.
3. Remove cached values from formula cells, then load the clone with `createWorkbook(data, { makeCurrent: false })`.
4. Wait for `calculationEnd`, read the answer cells, compare them with answers calculated separately in JavaScript, then `disposeUnit()`.

## Still to check during the build
- **Candidates who delete rows** (e.g. removing the duplicate by hand) break the cell positions the input swap relies on. The brief has to say formulas must keep working if the data changes, and the grader needs to handle inserted or deleted rows.
- **Copy-paste and keyboard shortcuts** (Ctrl+D, F4) inside Univer. Typing and Enter work; the rest is untested.
- **Pivot tables:** none in the core preset (expected). That matches the v1 scope.
- **Sheets-core vs Univer Pro:** v1 doesn't need any paid features.
