// Re-run a candidate's workbook on a hidden dataset without showing it. Shared by every case.
//
// The case describes its data sheet through `impl.hidden`:
//   sheet         name of the sheet holding the raw rows (row 1 = headers)
//   firstHelper   0-based column where the candidate's helper columns start
//   lastCol       last 0-based column to carry over (helpers plus any extra columns)
//   rows(ds)      the dataset's raw rows
//   rowCells(r)   { colIndex: cellData } for the input columns of one raw row
//   writeInputs(snapSheetByName, ds)  replace every other input on the other sheets
//   ready(hwb)    true once the hidden unit has calculated (fallback check only)
//
// What it does: every candidate formula is kept. The raw rows are replaced with the hidden ones,
// and helper columns get the row-2 formula filled down (as Excel would). Shared formulas
// (fill handle, paste) are materialised from the live sheet first, and cached values are dropped.
import { rangeCells, colLetter, waitForCalc, snapSheet } from './sheet.js';

export async function runHidden(univerAPI, wb, impl, visibleDs, hiddenDs, id) {
  const H = impl.hidden;
  const snap = structuredClone(wb.save());
  snap.id = id;

  // 1. Materialise every formula on the non-data sheets from the live workbook (resolves shared formulas).
  for (const sh of Object.values(snap.sheets)) {
    if (sh.name === H.sheet) continue;
    const live = wb.getSheetByName(sh.name);
    const rows = Math.max(1, sh.rowCount || 60), cols = Math.max(1, sh.columnCount || 14);
    const fs = live.getRange(`A1:${colLetter(cols - 1)}${rows}`).getFormulas();
    fs.forEach((row, r) => row.forEach((f, c) => {
      if (!f) return;
      sh.cellData[r] = sh.cellData[r] || {};
      const cell = { ...(sh.cellData[r][c] || {}), f };
      delete cell.si;
      sh.cellData[r][c] = cell;
    }));
  }

  // 2. Rebuild the data sheet: hidden input rows + candidate helper formulas filled down from row 2.
  const dataWs = wb.getSheetByName(H.sheet);
  const visRows = H.rows(visibleDs);
  const last = colLetter(H.lastCol);
  const row2 = dataWs.getRange(`A2:${last}2`).getFormulas()[0];
  const visAll = rangeCells(dataWs, `A2:${last}${visRows.length + 1}`);
  const moveRef = univerAPI.getFormula().moveFormulaRefOffset.bind(univerAPI.getFormula());
  const dataSheet = snapSheet(snap, H.sheet);
  const cd = dataSheet.cellData;
  for (const k of Object.keys(cd)) if (Number(k) > 0) delete cd[k];
  H.rows(hiddenDs).forEach((r, i) => {
    const row = H.rowCells(r);
    for (let c = H.firstHelper; c <= H.lastCol; c++) {
      const tpl = row2[c];
      if (tpl) row[c] = { f: moveRef(tpl, 0, i) };
      else if (i < visRows.length) {
        const v = visAll[i][c].v;
        if (v !== null && v !== undefined && v !== '') row[c] = { v }; // typed values stay typed
      }
    }
    cd[i + 1] = row;
  });
  dataSheet.rowCount = Math.max(dataSheet.rowCount || 0, H.rows(hiddenDs).length + 40);

  // 3. Drop cached results so everything recalculates on the new inputs.
  for (const sh of Object.values(snap.sheets)) {
    for (const row of Object.values(sh.cellData)) {
      for (const c of Object.values(row)) if (c && (c.f || c.si)) { delete c.v; delete c.t; }
    }
  }

  // 4. Replace the inputs on the other sheets (values, so they win over any formula a candidate typed there).
  H.writeInputs((name) => snapSheet(snap, name), hiddenDs);

  const hwb = univerAPI.createWorkbook(snap, { makeCurrent: false });
  await waitForCalc(univerAPI, { ready: () => H.ready(hwb) });
  const cells = impl.extract(hwb, hiddenDs);
  univerAPI.disposeUnit(id);
  return cells;
}
