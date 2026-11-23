// Small Univer helpers shared by every case. No case knowledge here.

export const STRING = 1; // CellValueType.STRING: keeps "2,150" or "6200" as text
export const s = (v, extra = {}) => ({ v, t: STRING, ...extra });
export const n = (v, extra = {}) => ({ v, ...extra });

export const colLetter = (i) => {
  let s = '';
  for (let x = i + 1; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
};

/** Resolve when formulas have finished (calculationEnd), with a polling fallback. */
export function waitForCalc(univerAPI, { ms = 8000, ready } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (why) => { if (done) return; done = true; sub?.dispose?.(); clearInterval(poll); clearTimeout(to); resolve(why); };
    const sub = univerAPI.getFormula().calculationEnd(() => setTimeout(() => finish('calculationEnd'), 30));
    // Fallback only: if calculationEnd never fires (nothing dirty), accept a ready state after 2.5 s.
    const started = performance.now();
    const poll = setInterval(() => { try { if (performance.now() - started > 2500 && ready?.()) finish('poll'); } catch { /* not ready */ } }, 250);
    const to = setTimeout(() => finish('timeout'), ms);
  });
}

/**
 * Raw values + formula text for a range. Always raw: getValues() returns formatted display
 * strings ("29,120", "2026-07-12") for number-formatted cells.
 */
export function rangeCells(ws, a1) {
  const vals = ws.getRange(a1).getRawValues();
  const fs = ws.getRange(a1).getFormulas();
  return vals.map((row, i) => row.map((v, j) => ({ v, f: fs[i][j] || '' })));
}

export const cellAt = (ws, a1) => rangeCells(ws, a1)[0][0];

/** Sheet data object inside a workbook snapshot, by sheet name. */
export const snapSheet = (snap, name) => snap.sheets[Object.keys(snap.sheets).find((k) => snap.sheets[k].name === name)];
