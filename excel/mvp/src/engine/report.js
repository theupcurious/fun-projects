// Readiness report + Starter Pack offer. Pure DOM, no Univer.
import { CONFIG, isConnected } from '../config.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mmss = (sec) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const BAND_TEXT = {
  'Test-ready': 'You would likely pass a timed Excel case at this level.',
  Borderline: 'You would likely pass a basic Excel screen, not a timed case.',
  'Not yet': 'Work through the notes below before a timed test.',
};

/** Cells to name under the hidden-data check, worst first. */
function hiddenProblems(result, cellName) {
  const out = [];
  for (const c of result.cells) {
    if (c.task === 1 && c.hardcoded) out.push(c.share < 0.2 ? `${cellName(c.addr)} is empty or mostly wrong.` : `${cellName(c.addr)} has typed-in values, not one filled-down formula.`);
    else if (c.task === 1 && c.robust === false) out.push(`${cellName(c.addr)} gave wrong answers on hidden data.`);
    else if (c.why === 'hard-coded') out.push(`${cellName(c.addr)} is typed in, so it won't change with new data.`);
    else if (c.why === 'breaks on hidden data') out.push(`${cellName(c.addr)} is right today but wrong on new data.`);
  }
  for (const addr of result.robust.broken || []) {
    const c = result.cells.find((x) => x.addr === addr);
    if (c?.why && !c.why.startsWith('ok')) continue; // wrong today too, or already explained above
    const name = cellName(addr);
    if (!out.some((s) => s.startsWith(name))) out.push(`${name} is wrong on new data.`);
  }
  return out;
}

// The Starter Pack: the three built cases. The case just taken is marked as a retake on new data.
const STARTER_PACK = [
  { id: 'case1', name: 'Month-End P&L', mins: 25, what: 'clean an export, build a regional P&L, fix a colleague’s section' },
  { id: 'case2', name: 'Budget vs Actual', mins: 30, what: 'tag a GL export, flag variances, fix a full-year outlook' },
  { id: 'case3', name: 'AR Aging', mins: 30, what: 'age open invoices, summarise by customer, fix a bad-debt reserve' },
];

export function renderReport(host, { result, elapsedSec, limitSec, note, caseLabel, caseId, cellName, noteTitle, track, openEmailForm, onRetake }) {
  const r = result.robust;
  const problems = hiddenProblems(result, cellName);
  const details = r.details || [];
  const hiddenLine = r.skipped
    ? `<p><strong>Not run.</strong> ${esc(r.reason || 'The input rows were changed.')} Your formulas could only be scored on the visible data, so they got partial credit.</p>`
    : r.passed === r.total
      ? `<p><strong>Passed ${r.passed} of ${r.total}.</strong> Your formulas gave the right answers on all three datasets you never saw. That's what "build it so it works next month" means.</p>`
      : `<p><strong>Passed ${r.passed} of ${r.total}.</strong> Your workbook gave wrong answers on data it hadn't seen.</p>`;
  const robustClass = r.skipped ? 'warn' : r.passed === r.total ? 'ok' : 'bad';

  const bars = result.tasks.map((t) => {
    const pct = t.max ? Math.round((t.pts / t.max) * 100) : 0;
    return `<li><span class="t-name">${t.id <= 4 ? `Task ${t.id}: ` : ''}${esc(t.name)}</span>
      <span class="t-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
      <span class="t-pts">${t.pts}/${t.max}</span></li>`;
  }).join('');

  const fb = result.feedback.length
    ? `<ol class="feedback">${result.feedback.map((f) => `<li>${esc(f.msg)}</li>`).join('')}</ol>`
    : '<p>No mistakes found by the rule checks. Nice work.</p>';

  const connected = isConnected();
  host.innerHTML = `
  <main class="report">
    <header class="r-head">
      <a class="brand" href="/">${esc(CONFIG.brand)}</a>
      <span class="case-name">${esc(caseLabel)}</span>
    </header>

    <section class="r-score">
      <div class="score-num"><span>${result.total}</span><small>/100</small></div>
      <div>
        <p class="band band-${result.band.replace(/\s+/g, '-').toLowerCase()}">${esc(result.band)}</p>
        <p>${esc(BAND_TEXT[result.band] || '')}</p>
        <p class="muted">Time: ${mmss(elapsedSec)} of ${mmss(limitSec)}</p>
      </div>
    </section>

    <section class="r-card ${robustClass}">
      <h2>Hidden-data check</h2>
      ${hiddenLine}
      ${details.length ? `<p class="muted">${details.map(esc).join(' ')}</p>` : ''}
      ${problems.length ? `<ul class="problems">${problems.slice(0, 6).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    </section>

    <section class="r-card">
      <h2>By task</h2>
      <ul class="bars">${bars}</ul>
    </section>

    <section class="r-card">
      <h2>What to fix</h2>
      ${fb}
    </section>

    ${note ? `<section class="r-card"><h2>${esc(noteTitle)}</h2><blockquote>${esc(note)}</blockquote></section>` : ''}

    <section class="offer" id="offer">
      <p class="eyebrow">Launching soon</p>
      <h2>Boss Brief Starter Pack</h2>
      <p>3 timed Excel cases, each graded on hidden data like this one:</p>
      <ul class="pack">
        ${STARTER_PACK.map((c) => `<li><strong>${esc(c.name)}</strong> <span class="muted">· ${c.mins} min${c.id === caseId ? ' · the one you just took, on new data' : ''}</span><br>${esc(c.what)}</li>`).join('')}
      </ul>
      <p class="price"><strong>$${CONFIG.packPrice}</strong> one-time <span class="muted">· unlimited retakes on fresh data</span></p>
      <button type="button" class="btn primary big" id="preorder">Reserve the Starter Pack</button>
      <p class="form-msg" id="preorder-msg" role="status"></p>
      <p class="fine">${connected
        ? 'No payment now. We email you once when the pack opens, at this price.'
        : 'Reservations aren’t connected in this build yet. Nothing is charged and no email is sent.'}</p>
    </section>

    <section class="r-card soft">
      <h2>Not ready yet?</h2>
      <p>Get one email when new free cases go live.</p>
      <button type="button" class="btn" id="notify">Tell me when new cases launch</button>
      <p class="form-msg" id="notify-msg" role="status"></p>
    </section>

    <p class="retake"><button class="btn link" id="retake">Retake the case</button> <span class="muted">Same brief; the hidden datasets change every time.</span></p>
  </main>`;

  const wire = (btnId, msgId, kind, clickEvent, submitEvent, okText) => {
    const btn = host.querySelector(`#${btnId}`);
    const msg = host.querySelector(`#${msgId}`);
    btn.addEventListener('click', async () => {
      track(clickEvent, { connected: connected });
      btn.disabled = true;
      const res = await openEmailForm(kind, summary);
      btn.disabled = false;
      if (res === 'submitted') { track(submitEvent, summary); msg.textContent = okText; btn.hidden = true; }
      else if (res === 'not-connected') msg.textContent = 'Email capture isn’t connected in this build yet, so nothing was saved.';
      else if (res === 'failed') msg.textContent = 'The sign-up form didn’t load. Please try again.';
    });
  };
  const summary = { score: result.total, band: result.band, hidden: `${r.passed}/${r.total}`, time: Math.round(elapsedSec) };
  wire('preorder', 'preorder-msg', 'preorder', 'preorder_click', 'preorder_submit', 'You’re on the list. We’ll email you when the Starter Pack opens.');
  wire('notify', 'notify-msg', 'notify', 'notify_click', 'notify_submit', 'Done. One email when new cases go live.');
  host.querySelector('#retake').addEventListener('click', onRetake);
}
