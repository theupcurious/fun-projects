// Visible workbook -> tamper check -> hidden re-runs -> the case's pure scorer. Shared by every case.
import { runHidden } from './hidden.js';

export function randomSeeds(n) {
  const base = Math.floor(Math.random() * 1e9);
  return Array.from({ length: n }, (_, i) => base + i * 104729);
}

/**
 * @param {*} univerAPI
 * @param {*} wb      visible workbook facade
 * @param {*} impl    the case implementation (cases/<slug>/impl.js)
 * @param {*} ds      visible dataset
 * @param {{ answers: object, elapsedSec: number, seeds?: number[], onProgress?: (m: string) => void }} opts
 */
export async function gradeAttempt(univerAPI, wb, impl, ds, opts) {
  const progress = opts.onProgress || (() => {});
  const visible = impl.extract(wb, ds);
  const tampered = impl.tamperCheck(wb, ds);
  const seeds = opts.seeds || randomSeeds(impl.HIDDEN_COUNT || 3);
  const sets = impl.hiddenDatasets(seeds);
  const hidden = [];
  for (let i = 0; i < sets.length; i++) {
    const hds = sets[i];
    if (tampered) { hidden.push({ ds: hds, cells: null }); continue; }
    progress(`Re-running your formulas on hidden dataset ${i + 1} of ${sets.length}…`);
    try {
      hidden.push({ ds: hds, cells: await runHidden(univerAPI, wb, impl, ds, hds, `hidden-${i}-${Date.now()}`) });
    } catch (e) {
      console.error('hidden run failed', e);
      hidden.push({ ds: hds, cells: null });
    }
  }
  const result = impl.score({ ds, visible, hidden, tampered, ...opts.answers, elapsedSec: opts.elapsedSec });
  return { result, visible, seeds };
}
