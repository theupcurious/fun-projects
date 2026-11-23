// Grading rules shared by every case (CASE-SPEC.md §5-6). Pure, no Univer.

export const MONEY_TOL = 0.5;
export const PCT_TOL = 0.0005;

export const toNumber = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const n = Number(v.replace(/,/g, '').trim());
    return v.trim() !== '' && Number.isFinite(n) ? n : NaN;
  }
  return NaN;
};
export const isTrue = (v) => v === true || v === 1 || (typeof v === 'string' && v.trim().toUpperCase() === 'TRUE');
export const hasFormula = (c) => !!(c && typeof c.f === 'string' && c.f.trim().startsWith('='));
export const num = (c) => toNumber(c?.v);
export const close = (a, b, pct) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= (pct ? PCT_TOL : MONEY_TOL);
export const round1 = (x) => Math.round(x * 10) / 10;

/**
 * Per-cell credit (spec §5.1).
 * robust: true (all hidden sets right) | false (some wrong) | null (not re-checked)
 * cascadeOk: wrong value but consistent with the candidate's own upstream cells
 */
export function cellCredit({ valueOk, formula, robust, cascadeOk = false }) {
  if (valueOk && formula && robust !== false) return robust === null ? { credit: 0.6, why: 'ok (not re-checked)' } : { credit: 1, why: 'ok' };
  if (valueOk && formula) return { credit: 0.6, why: 'breaks on hidden data' };
  if (valueOk) return { credit: 0.25, why: 'hard-coded' };
  if (formula && cascadeOk) return { credit: 0.6, why: 'right method, wrong input from an earlier task' };
  return { credit: 0, why: 'wrong' };
}

/** Helper-column credit multiplier: typed columns 25%, not re-checked 60%, broken on hidden 60%. */
export const columnMultiplier = (allFormula, robust) => (!allFormula ? 0.25 : robust === null ? 0.6 : robust ? 1 : 0.6);

/** Full time points up to `fullSec`, sliding to 0 at `zeroSec`, scaled by the share of task points earned. */
export function timePoints(elapsedSec, { fullSec, zeroSec, max = 10, earned, earnable }) {
  const s = elapsedSec ?? zeroSec;
  const raw = s <= fullSec ? max : s >= zeroSec ? 0 : (max * (zeroSec - s)) / (zeroSec - fullSec);
  return raw * Math.min(1, earned / earnable);
}

/** Band from score; capped at Borderline unless the hidden check passed every set. */
export function bandFor(total, robustFailed) {
  let band = total >= 85 ? 'Test-ready' : total >= 70 ? 'Borderline' : 'Not yet';
  if (band === 'Test-ready' && robustFailed) band = 'Borderline';
  return band;
}
