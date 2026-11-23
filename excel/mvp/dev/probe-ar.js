// Dev-only: checks the formulas Case 3 relies on behave like Excel in Univer.
import { createCaseUniver } from '../src/engine/univer.js';
import { waitForCalc, s, n } from '../src/engine/sheet.js';

const out = document.getElementById('out');
const { univerAPI } = createCaseUniver('app');
const S = (r) => Object.fromEntries(r.map((v, i) => [i, typeof v === 'string' ? s(v) : n(v)]));
// as-of 2026-10-31 = 46326
const data = {
  id: 'probe', appVersion: '1.4.0', locale: 'enUS', sheetOrder: ['a', 't', 's'],
  sheets: {
    a: { id: 'a', name: 'AR_Open', rowCount: 30, columnCount: 14, cellData: {
      0: S(['Invoice', 'Customer', 'Invoice_Date', 'Terms', 'Open_Balance']),
      1: S(['INV-1', 'Acme', 46326 - 60, 'Net 30', 1000]),
      2: S(['INV-2', 'Acme', 46326 - 120, 'NET 30 ', 2000]),
      3: S(['INV-3', 'Bolt', 46326 - 90, 'Net 60', 4000]),
      4: S(['CN-4', 'Bolt', 46326 - 10, 'Due on receipt', -500]),
      5: S(['INV-5', 'Acme', 46326 + 3, 'Net 15', 700]),
    } },
    t: { id: 't', name: 'Terms', rowCount: 10, columnCount: 4, cellData: {
      0: S(['Terms', 'Days']), 1: S(['Due on receipt', 0]), 2: S(['Net 15', 15]), 3: S(['Net 30', 30]), 4: S(['Net 45', 45]), 5: S(['Net 60', 60]),
    } },
    s: { id: 's', name: 'Aging_Summary', rowCount: 30, columnCount: 14, cellData: {
      0: S(['As of', 46326]),
      2: S(['Customer', 'Current', '1-30 days', '31-60 days', '61-90 days', 'Over 90']),
      3: S(['Acme']), 4: S(['Bolt']),
    } },
  },
};
const wb = univerAPI.createWorkbook(data);
await waitForCalc(univerAPI);
const a = wb.getSheetByName('AR_Open'), sm = wb.getSheetByName('Aging_Summary');
for (let r = 2; r <= 6; r++) {
  a.getRange(`F${r}`).setFormula(`=C${r}+XLOOKUP(TRIM(D${r}),Terms!$A:$A,Terms!$B:$B)`);
  a.getRange(`G${r}`).setFormula(`=Aging_Summary!$B$1-F${r}`);
  a.getRange(`H${r}`).setFormula(`=IF(G${r}<=0,"Current",IF(G${r}<=30,"1-30 days",IF(G${r}<=60,"31-60 days",IF(G${r}<=90,"61-90 days","Over 90"))))`);
  a.getRange(`I${r}`).setFormula(`=IFS(G${r}<=0,"Current",G${r}<=30,"1-30 days",G${r}<=60,"31-60 days",G${r}<=90,"61-90 days",TRUE,"Over 90")`);
  a.getRange(`J${r}`).setFormula(`=LOOKUP(G${r},{-99999,1,31,61,91},{"Current","1-30 days","31-60 days","61-90 days","Over 90"})`);
  a.getRange(`K${r}`).setFormula(`=MAX(0,Aging_Summary!$B$1-F${r})`);
  a.getRange(`L${r}`).setFormula(`=XLOOKUP(G${r},{-99999,1,31,61,91},{"Current","1-30 days","31-60 days","61-90 days","Over 90"},,-1)`);
  a.getRange(`M${r}`).setFormula(`=C${r}+VLOOKUP(TRIM(D${r}),Terms!$A$2:$B$6,2,FALSE)`);
}
sm.getRange('B4').setFormula('=SUMIFS(AR_Open!$E:$E,AR_Open!$B:$B,$A4,AR_Open!$H:$H,B$3)');
sm.getRange('B4').autoFill(sm.getRange('B4:F4'));
sm.getRange('B5').setFormula('=SUMIFS(AR_Open!$E:$E,AR_Open!$B:$B,$A5,AR_Open!$H:$H,B$3)');
sm.getRange('B5').autoFill(sm.getRange('B5:F5'));
sm.getRange('B7').setFormula('=SUMPRODUCT((AR_Open!$B$2:$B$100=$A4)*(AR_Open!$H$2:$H$100=C$3)*AR_Open!$E$2:$E$100)');
sm.getRange('B8').setFormula('=COUNTIFS(AR_Open!$H:$H,"1-30 days")');
sm.getRange('B9').setFormula('=SUMIF(AR_Open!$H:$H,"Over 90",AR_Open!$E:$E)');
await new Promise((r) => setTimeout(r, 1500));
await waitForCalc(univerAPI, { ms: 3000 });
const res = {
  rows: a.getRange('F2:M6').getRawValues(),
  gFmt: a.getRange('G2').getValues?.()?.[0]?.[0] ?? a.getRange('G2').getDisplayValue?.(),
  summary: sm.getRange('B4:F5').getRawValues(),
  sumproduct: sm.getRange('B7').getRawValue(), countifs: sm.getRange('B8').getRawValue(), sumif: sm.getRange('B9').getRawValue(),
};
window.__probe = res;
out.textContent = JSON.stringify(res, null, 1);
