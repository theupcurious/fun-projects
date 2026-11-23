// Case page controller shared by every case: start screen, brief panel, timer, autosave/resume,
// grading, report. The case supplies its copy and panel through a definition (cases/<slug>/ui.js).
// Univer (about 1.8 MB gzipped) is imported dynamically so the page shell paints first.
import './app.css';
import { CONFIG } from '../config.js';
import { track, openEmailForm, preloadForms, initAnalytics } from '../lib/track.js';
import { renderReport } from './report.js';

const mmss = (sec) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = document) => el.querySelector(sel);

/**
 * @param {{
 *   id: string, saveKey: string, limitSec: number, caseLabel: string, eyebrow: string, title: string,
 *   managerFirst: string, startLede: string, startHint: string, shareText: string,
 *   briefHtml: (ds) => string,                   // mail + rules + any reference blocks
 *   checks: { title: string, hint: string, items: { name: string, label: string }[] },        // Task 3
 *   answers: { title: string, fields: object[], notePlaceholder: string },                     // Task 4
 *   missing: (answers) => string[],
 *   visibleDataset: () => object,
 *   loadImpl: () => Promise<object>,
 *   report: { cellName: (addr: string) => string, noteTitle: string },
 * }} def
 */
export function mountCase(def) {
  const LIMIT = def.limitSec;
  const ds = def.visibleDataset();
  const root = document.getElementById('root');
  const blankAnswers = () => ({
    task3: Object.fromEntries(def.checks.items.map((i) => [i.name, false])),
    task4: Object.fromEntries(def.answers.fields.map((f) => [f.name, ''])),
  });
  const state = { phase: 'start', elapsedBefore: 0, startedAt: 0, answers: blankAnswers(), note: '', firstEdits: new Set() };
  let univerAPI = null, wb = null, impl = null, engine = null, timerId = 0, saveId = 0;
  const elapsed = () => state.elapsedBefore + (state.phase === 'running' ? (Date.now() - state.startedAt) / 1000 : 0);

  // ------------------------------------------------------------ save / resume
  const readSave = () => { try { const s = JSON.parse(localStorage.getItem(def.saveKey) || 'null'); return s?.v === 1 ? s : null; } catch { return null; } };
  const writeSave = () => {
    if (state.phase !== 'running' || !wb) return;
    try { localStorage.setItem(def.saveKey, JSON.stringify({ v: 1, snap: wb.save(), elapsed: elapsed(), answers: state.answers, note: state.note })); } catch { /* quota or private mode */ }
  };
  const clearSave = () => { try { localStorage.removeItem(def.saveKey); } catch { /* ignore */ } };

  // ------------------------------------------------------------ device gate
  const isSmall = () => window.matchMedia('(max-width: 860px)').matches || (window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches);

  function renderMobile() {
    root.innerHTML = `
    <main class="gate">
      <p class="eyebrow">${esc(CONFIG.brand)} · ${esc(def.caseLabel.split(' · ')[0])}</p>
      <h1>${esc(def.title)}</h1>
      <p>This is a ${Math.round(LIMIT / 60)}-minute spreadsheet case, the kind finance teams send before an interview. It needs a keyboard and a bigger screen.</p>
      <p><strong>Open this page on a laptop or desktop.</strong> Send yourself the link so it's there when you sit down:</p>
      <div class="gate-actions">
        <button class="btn primary" id="share-link">Send the link to myself</button>
        ${CONFIG.tallyFormId ? '<button class="btn" id="remind">Email me a reminder</button>' : ''}
      </div>
      <p class="form-msg" id="mobile-msg" role="status"></p>
      <p class="gate-continue"><button class="btn link" id="continue-anyway">I'm on a computer. Continue anyway</button></p>
    </main>`;
    $('#continue-anyway').addEventListener('click', () => { track('gate_continue'); startDesktop(); });
    const msg = $('#mobile-msg');
    $('#share-link').addEventListener('click', async () => {
      const url = location.href;
      try {
        if (navigator.share) {
          await navigator.share({ title: def.title, text: def.shareText, url });
          track('mobile_link_request', { via: 'share' });
          return;
        }
        await navigator.clipboard.writeText(url);
        msg.textContent = 'Link copied. Paste it into a message to yourself.';
        track('mobile_link_request', { via: 'copy' });
      } catch (e) {
        if (e?.name !== 'AbortError') msg.textContent = `Copy this link: ${url}`;
      }
    });
    $('#remind')?.addEventListener('click', async () => {
      const res = await openEmailForm('mobile_link', { link: location.href });
      if (res === 'submitted') { track('mobile_link_request', { via: 'email' }); msg.textContent = 'Got it. Look out for the email on your laptop.'; }
      else if (res === 'failed') msg.textContent = 'The form didn’t load. Please try again.';
    });
  }

  // ------------------------------------------------------------ main layout
  const opt = (v, label = v) => `<option value="${esc(v)}">${esc(label)}</option>`;
  function fieldHtml(f) {
    if (f.type === 'select') {
      return `<label class="field">${esc(f.label)}
        <select name="${f.name}">${opt('', f.placeholder || 'Choose…')}${f.options.map((o) => opt(o)).join('')}</select></label>`;
    }
    if (f.type === 'number') {
      return `<label class="field">${esc(f.label)}
        <input type="text" inputmode="decimal" name="${f.name}" placeholder="${esc(f.placeholder || '')}" autocomplete="off"></label>`;
    }
    return '';
  }

  function renderApp() {
    root.innerHTML = `
    <div class="app" id="app">
      <header class="bar">
        <a class="brand" href="/">${esc(CONFIG.brand)}</a>
        <span class="case-name">${esc(def.caseLabel)}</span>
        <span class="timer" id="timer" aria-live="off" title="Time left">${mmss(LIMIT)}</span>
        <button class="btn primary" id="submit" disabled>Submit to ${esc(def.managerFirst)}</button>
      </header>
      <aside class="panel" id="panel">
        ${def.briefHtml(ds)}
        <section class="block" id="t3">
          <h2><span class="num">3</span> ${esc(def.checks.title)}</h2>
          <p class="hint">${esc(def.checks.hint)}</p>
          ${def.checks.items.map((i) => `<label class="check"><input type="checkbox" name="${i.name}"> ${esc(i.label)}</label>`).join('')}
        </section>
        <section class="block" id="t4">
          <h2><span class="num">4</span> ${esc(def.answers.title)}</h2>
          ${def.answers.fields.map(fieldHtml).join('')}
          <label class="field">Note to ${esc(def.managerFirst)} <span class="muted">(optional, not scored)</span>
            <textarea name="note" rows="2" maxlength="280" placeholder="${esc(def.answers.notePlaceholder)}"></textarea>
          </label>
        </section>
      </aside>
      <main class="sheet" id="sheet" aria-label="Workbook"></main>
    </div>
    <div class="overlay" id="overlay" role="dialog" aria-modal="true"></div>`;

    $('#t3').addEventListener('change', (e) => { if (e.target.name in state.answers.task3) { state.answers.task3[e.target.name] = e.target.checked; firstEdit(3); } });
    const onT4 = (e) => {
      if (e.target.name === 'note') { state.note = e.target.value; return; }
      if (e.target.name in state.answers.task4) { state.answers.task4[e.target.name] = e.target.value; firstEdit(4); }
    };
    $('#t4').addEventListener('change', onT4);
    $('#t4').addEventListener('input', onT4);
    $('#submit').addEventListener('click', confirmSubmit);
  }

  function syncPanel() {
    for (const [k, v] of Object.entries(state.answers.task3)) { const el = $(`#t3 [name=${k}]`); if (el) el.checked = v; }
    for (const [k, v] of Object.entries(state.answers.task4)) { const el = $(`#t4 [name=${k}]`); if (el) el.value = v; }
    $('#t4 [name=note]').value = state.note;
  }

  function firstEdit(task) {
    if (state.phase !== 'running' || !task || state.firstEdits.has(task)) return;
    state.firstEdits.add(task);
    track('task_first_edit', { task });
  }

  // ------------------------------------------------------------ overlays
  function overlay(html) {
    const el = $('#overlay');
    el.innerHTML = html ? `<div class="card">${html}</div>` : '';
    el.classList.toggle('open', !!html);
    return el;
  }

  function startScreen(save) {
    const resume = save && save.elapsed < LIMIT;
    overlay(`
      <p class="eyebrow">${esc(def.eyebrow)}</p>
      <h1>${esc(def.title)}</h1>
      <p class="lede">${def.startLede}</p>
      <ul class="facts">
        <li><strong>4 chained tasks</strong>: ${esc(def.taskShape || 'clean, summarise, fix, conclude')}</li>
        <li><strong>A real spreadsheet</strong> with Excel formulas and shortcuts</li>
        <li><strong>Hidden-data check</strong>: after you submit, your formulas are re-run on 3 datasets you haven't seen. Typed-in numbers won't survive.</li>
      </ul>
      <p class="hint">${def.startHint}</p>
      <div class="actions">
        ${resume ? `<button class="btn primary" id="resume" disabled>Resume (${mmss(LIMIT - save.elapsed)} left)</button><button class="btn" id="restart" disabled>Start over</button>`
          : `<button class="btn primary" id="start" disabled>Start the ${Math.round(LIMIT / 60)}-minute case</button>`}
        <span class="loading" id="loading">Loading the spreadsheet…</span>
      </div>`);
    if (resume) {
      track('resume_offer_shown');
      $('#resume').addEventListener('click', () => { track('resume_offer', { accepted: true }); begin(save); });
      $('#restart').addEventListener('click', async () => { track('resume_offer', { accepted: false }); clearSave(); await loadWorkbook(null); begin(null); });
    } else {
      $('#start').addEventListener('click', () => begin(null));
    }
  }

  function enableStart() {
    for (const id of ['start', 'resume', 'restart']) { const b = document.getElementById(id); if (b) b.disabled = false; }
    const l = $('#loading'); if (l) l.textContent = '';
  }

  // ------------------------------------------------------------ spreadsheet
  async function bootUniver(save) {
    const [{ createCaseUniver }, sheetMod, gradeMod, implMod] = await Promise.all([
      import('./univer.js'), import('./sheet.js'), import('./grade.js'), def.loadImpl(),
    ]);
    engine = { waitForCalc: sheetMod.waitForCalc, gradeAttempt: gradeMod.gradeAttempt };
    impl = implMod;
    ({ univerAPI } = createCaseUniver('sheet'));
    window.univerAPI = univerAPI; // handy for debugging; harmless
    await loadWorkbook(save);
    univerAPI.addEvent(univerAPI.Event.SheetValueChanged, (p) => {
      try { for (const r of p.effectedRanges || []) firstEdit(impl.editTask(r.getSheetName(), r.getRow() + 1)); } catch { /* tracking only */ }
    });
  }

  async function loadWorkbook(save) {
    const prev = univerAPI.getActiveWorkbook();
    if (prev) univerAPI.disposeUnit(prev.getId());
    wb = univerAPI.createWorkbook(save ? save.snap : impl.buildWorkbookData(ds, def.id));
    await engine.waitForCalc(univerAPI, { ms: 4000 });
  }

  function begin(save) {
    state.answers = blankAnswers();
    if (save) {
      state.elapsedBefore = save.elapsed;
      Object.assign(state.answers.task3, save.answers?.task3);
      Object.assign(state.answers.task4, save.answers?.task4);
      state.note = save.note || '';
    } else {
      state.elapsedBefore = 0;
    }
    syncPanel();
    state.phase = 'running';
    state.startedAt = Date.now();
    overlay('');
    $('#submit').disabled = false;
    track('case_start', { case: def.id, resumed: !!save });
    tick();
    timerId = setInterval(tick, 500);
    saveId = setInterval(writeSave, 10000);
    window.addEventListener('beforeunload', writeSave);
    window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') writeSave(); });
  }

  function tick() {
    const left = LIMIT - elapsed();
    const t = $('#timer');
    t.textContent = mmss(left);
    t.classList.toggle('warn', left <= 5 * 60);
    t.classList.toggle('danger', left <= 60);
    if (left <= 0 && state.phase === 'running') { track('case_timeout', { case: def.id }); submit(true); }
  }

  function confirmSubmit() {
    if (state.phase !== 'running') return;
    const missing = def.missing(state.answers);
    overlay(`
      <h2>Submit to ${esc(def.managerFirst)}?</h2>
      <p>You have <strong>${mmss(LIMIT - elapsed())}</strong> left. Your workbook will be graded and re-run on 3 hidden datasets.</p>
      ${missing.length ? `<p class="hint warn-text">Not filled in yet: ${missing.join(', ')}.</p>` : ''}
      <div class="actions"><button class="btn primary" id="yes">Submit</button><button class="btn" id="no">Keep working</button></div>`);
    $('#yes').addEventListener('click', () => submit(false));
    $('#no').addEventListener('click', () => overlay(''));
  }

  async function submit(timedOut) {
    if (state.phase !== 'running') return;
    const elapsedSec = Math.min(LIMIT, elapsed());
    state.elapsedBefore = elapsedSec;
    state.phase = 'grading';
    clearInterval(timerId); clearInterval(saveId);
    window.removeEventListener('beforeunload', writeSave);
    $('#submit').disabled = true;
    overlay(`<h2>${timedOut ? 'Time’s up.' : 'Checking your work…'}</h2><p id="progress">Reading your workbook…</p><div class="spinner" aria-hidden="true"></div>`);
    try { await wb.endEditingAsync(true); } catch { /* no open editor */ }
    try { await engine.waitForCalc(univerAPI, { ms: 1500 }); } catch { /* ignore */ }

    let result;
    try {
      ({ result } = await engine.gradeAttempt(univerAPI, wb, impl, ds, {
        answers: state.answers, elapsedSec,
        onProgress: (m) => { const p = $('#progress'); if (p) p.textContent = m; },
      }));
    } catch (e) {
      console.error(e);
      overlay(`<h2>Grading failed</h2><p>Something broke while checking your workbook. Your work is saved in this browser. Reload to try again.</p>`);
      state.phase = 'running'; writeSave(); state.phase = 'grading';
      return;
    }
    clearSave();
    track('case_submit', { case: def.id, score: result.total, robust: `${result.robust.passed}/${result.robust.total}`, time: Math.round(elapsedSec), timedOut });
    state.phase = 'report';
    preloadForms();
    overlay('');
    showReport(result, elapsedSec);
  }

  function showReport(result, elapsedSec) {
    const host = document.createElement('div');
    host.className = 'report-host';
    document.body.appendChild(host);
    $('#app').hidden = true;
    renderReport(host, {
      result, elapsedSec, limitSec: LIMIT, note: state.note, caseLabel: def.caseLabel, caseId: def.id, ...def.report,
      track, openEmailForm, onRetake: () => { location.reload(); },
    });
    window.scrollTo(0, 0);
    track('report_view', { case: def.id, score: result.total, band: result.band });
  }

  // ------------------------------------------------------------ boot
  function startDesktop() {
    renderApp();
    const save = readSave();
    startScreen(save);
    bootUniver(save && save.elapsed < LIMIT ? save : null).then(enableStart).catch((e) => {
      console.error(e);
      const l = $('#loading'); if (l) l.textContent = 'The spreadsheet failed to load. Please reload the page.';
    });
  }

  initAnalytics();
  track('case_view', { case: def.id, small: isSmall() });
  if (isSmall()) renderMobile();
  else startDesktop();
}
