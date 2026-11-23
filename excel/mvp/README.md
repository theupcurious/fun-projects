# Boss Brief MVP

Timed Excel cases ("Boss Briefs") graded on hidden data, plus a static SEO landing page, built to test demand for Excel interview prep.

| Case | Page | Spec |
|---|---|---|
| 1 · Month-End Boss Brief (25 min, free) | `/case/` | [CASE-SPEC.md](CASE-SPEC.md) |
| 2 · Budget vs Actual Brief (30 min) | `/case/budget-vs-actual/` | [CASE-2-SPEC.md](CASE-2-SPEC.md) |
| 3 · AR Aging Brief (30 min) | `/case/ar-aging/` | [CASE-3-SPEC.md](CASE-3-SPEC.md) |

Cases 2 and 3 are live as pages but not yet linked from the landing page or gated behind payment.

## Run

```bash
npm install
npm run dev      # http://localhost:5190  (landing), /case/, /case/budget-vs-actual/, /case/ar-aging/
npm test         # generator + scorer unit tests (node --test)
npm run build    # dist/ — static files, deploy anywhere
```

Dev-only acceptance harnesses enter known solutions through Univer and grade them with the real pipeline:
- Case 1, http://localhost:5190/dev/harness.html: reference 100 (3/3 hidden), alternative 100 (3/3), hard-coded East flagged D6 with 0/3 hidden, plain SUMIFS flagged D2.
- Case 2, http://localhost:5190/dev/harness-bva.html: reference and alternative 100 (3/3); budget hard-wired to October E4; typed In_Month dates E5; no text-account fix E1; OR flag without ABS E7; Leo's outlook untouched E9 + E10.
- Case 3, http://localhost:5190/dev/harness-ar.html: reference and alternative 100 (3/3); no TRIM A1; `<` boundaries A2; TODAY() A3; typed as-of date A4 (1/3); % Over 90 over the grand total A6; Tom's reserve untouched A7 + A8. `dev/probe-ar.html` checks the formulas Case 3 depends on.

## Layout

| Path | What |
|---|---|
| `index.html`, `src/landing.*` | Landing page. Plain HTML/CSS, about 5 KB, **must never import Univer** |
| `case/index.html`, `case/budget-vs-actual/index.html` | One HTML entry per case (SEO title and description); each loads its case's `main.js` |
| `src/engine/app.js` | Shared case page: start screen, brief panel, timer, autosave/resume, mobile gate, submit |
| `src/engine/grade.js`, `hidden.js` | Visible → tamper check → 3 hidden re-runs (in a throwaway Univer unit) → score |
| `src/engine/credit.js` | Shared credit rules (100 / 60 / 25 / cascade), time points, bands |
| `src/engine/report.js` | Readiness report + Starter Pack offer (price in `CONFIG.packPrice`) |
| `src/engine/sheet.js`, `data.js`, `univer.js` | Cell helpers, seeded random + dates, Univer setup |
| `src/cases/<case>/generate.js` | Deterministic dataset generator (visible seed + hidden seeds) |
| `src/cases/<case>/reference.js` | JS reference answers; the workbook is never the source of truth |
| `src/cases/<case>/score.js` | Pure scorer (cell credit, robustness, feedback rules) |
| `src/cases/<case>/impl.js` | Univer glue: build workbook, extract cells, tamper check, hidden-run spec |
| `src/cases/<case>/ui.js` | The case definition: copy, brief, Task 3/4 panel, report labels |
| `src/config.js` | GA4 ID, Ads conversions, Tally form ID (all unset for now) |
| `src/lib/track.js` | `track()` (GA4) and `openEmailForm()` (Tally popup) |

To add a case, copy `src/cases/budget-vs-actual/`, add an HTML entry under `case/`, and register it in `vite.config.js`.

## Before running ads or sharing the link

Analytics is **Google Analytics 4** (plus optional Google Ads conversions). Email capture is a **Tally** popup. Both stay off until `src/config.js` is filled in, and the UI says so rather than pretending.

1. **Tally form.** Create one form with an *Email* question, then add hidden fields named `kind`, `score`, `band`, `hidden`, `time`, `link`. Put its ID (from `https://tally.so/r/<ID>`) in `CONFIG.tallyFormId`.
   - `kind` tells you which button it came from: `preorder` (the $29 Starter Pack reservation), `notify` (new free cases), or `mobile_link` (phone visitors asking for a reminder).
   - **Mobile reminders need sending.** Tally only collects them. Send them by hand or set up a respondent email in Tally. The "Send the link to myself" share button works without Tally.
2. **GA4.** Put the measurement ID (`G-…`) in `CONFIG.ga4Id`. It never loads on localhost.
   - In GA4, mark `preorder_submit`, `notify_submit` and `case_submit` as key events.
   - To see `score`, `band` and `hidden` in reports, register them as custom dimensions.
3. **Google Ads** (when the account exists): add `preorder_submit: 'AW-…/label'` and, if useful, `case_submit` to `CONFIG.adsConversions`.
4. **Consent.** There is no cookie banner. Target ads at the US first. Before sending EU or UK traffic, add a consent banner with Google Consent Mode.
5. **Canonical URLs.** Add absolute `<link rel="canonical">` tags once there is a domain. Relative ones break the Vite build.

Events tracked:
- Landing page: `landing_view`, `cta_click{where}`.
- Case: `case_view`, `case_start`, `task_first_edit{task}`, `case_submit{score,robust,time,timedOut}`, `case_timeout`, `report_view`, `resume_offer{accepted}`.
- Phone and narrow screens: `mobile_link_request{via}`, `gate_continue`.
- Email buttons: `preorder_click`, `preorder_submit`, `notify_click`, `notify_submit`.

## Univer notes

- Pinned to `1.4.0`. `getValue()/getValues()` return **formatted display strings** for number-formatted cells; always read with `getRawValue()/getRawValues()`.
- Fill handle and paste store **shared formulas** (`si` without `f`) in `wb.save()`. `runHidden` rebuilds the Raw_Export rows from the row-2 formula and materialises PnL formulas from `getFormulas()`, so filled-down work grades correctly (verified in the browser).
- The Univer chunk is 6.9 MB raw / 1.8 MB gzipped and loads after the case page paints.
