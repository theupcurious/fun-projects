const phases = [
  {
    name: "Discover",
    title: "Find the real problem",
    prompt: "The sponsor asks for an AI agent. Write three questions you’d ask before committing to a solution, then state your working hypothesis.",
    label: "Discovery notes",
    placeholder: "What would you ask the sponsor and the people who handle tickets?",
    tab: "Brief",
    next: "Continue to analysis",
  },
  {
    name: "Analyze",
    title: "Use the data to pick a target",
    prompt: "Use the ticket snapshot and stakeholder notes. Identify the workflow you’d investigate first, cite two observations, and name a data gap that could change your answer.",
    label: "Diagnosis",
    placeholder: "Which queue matters most to the backlog? What would you verify?",
    tab: "Ticket data",
    next: "Continue to pilot scope",
  },
  {
    name: "Scope pilot",
    title: "Make a pilot decision",
    prompt: "Recommend a two-week pilot. Define who uses it, what they do, a baseline and target, a guardrail, and what result would make you stop or expand.",
    label: "Sponsor recommendation",
    placeholder: "I recommend a two-week pilot in…",
    tab: "Stakeholders",
    next: "Continue to debrief",
  },
  { name: "Debrief", title: "Review your decisions", tab: "Ticket data" },
];

const materials = {
  Brief: `
    <p class="callout">“We need an AI agent to cut the support backlog before the holiday sale. Can we pilot something in two weeks?”</p>
    <p>You’re working with Northline, a fictional online retailer. Leadership wants shorter waits while keeping refund errors and customer complaints under control.</p>
    <p>Use discovery to identify which part of the workflow needs help. The pilot can use only existing support systems, and your sponsor expects a recommendation at the end of this session.</p>
    <p class="small">All people, numbers, and materials in this exercise are fictional.</p>`,
  Stakeholders: `
    <div class="material-list">
      <details><summary>Maya Chen · VP of Operations</summary><p>“My first priority is the overdue queue. I can give you six agents for two weeks, but I need a clear reason to expand.”</p></details>
      <details><summary>Jordan Reyes · Support team lead</summary><p>“Refund tickets sit while agents check return eligibility across two systems. Order-status tickets are busiest on Mondays, but most are closed pretty quickly.”</p></details>
      <details><summary>Sam Patel · Data and systems owner</summary><p>“Return events often arrive late. We can join the orders and support exports by order ID for most tickets. Missing IDs are common when customers email us directly.”</p></details>
    </div>`,
  "Ticket data": `
    <p>Last full week. Overdue means open for more than 48 hours at the end of the week.</p>
    <div class="table-wrap"><table aria-label="Weekly ticket snapshot">
      <thead><tr><th scope="col">Queue</th><th scope="col">New</th><th scope="col">Overdue</th><th scope="col">Median first reply</th></tr></thead>
      <tbody>
        <tr><th scope="row">Order status</th><td>820</td><td>48</td><td>6 h</td></tr>
        <tr><th scope="row">Returns &amp; refunds</th><td>510</td><td>196</td><td>22 h</td></tr>
        <tr><th scope="row">Payment issues</th><td>160</td><td>42</td><td>18 h</td></tr>
        <tr><th scope="row">Other</th><td>310</td><td>31</td><td>10 h</td></tr>
      </tbody>
    </table></div>
    <p class="small">Overdue counts can include tickets opened in earlier weeks. First reply measures the initial response, not time to resolution.</p>`,
};

const rubric = [
  "I asked who owns the workflow, what counts as overdue, and where tickets spend time.",
  "I used the backlog numbers to justify my target and named a data gap to check.",
  "I changed my plan when refund permissions were clarified.",
  "I defined the pilot group, comparison, metric, and a go or stop decision.",
  "I addressed missing data and assigned a person to own refund decisions.",
];

const initialState = {
  phase: 0,
  drafts: ["", "", ""],
  completed: [false, false, false, false],
  checks: rubric.map(() => false),
  timer: { remaining: 2700, deadline: null },
};

const storageKey = "fieldwork-strategist-v1";
const byId = (id) => document.getElementById(id);

let state = structuredClone(initialState);
let storageAvailable = true;
try {
  const saved = localStorage.getItem(storageKey);
  if (saved) state = { ...state, ...JSON.parse(saved) };
} catch {
  storageAvailable = false;
}

let selectedTab = phases[state.phase].tab;

function save() {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    storageAvailable = false;
    showStorageStatus();
  }
}

function showStorageStatus() {
  document.querySelector(".rail-bottom p").textContent = storageAvailable
    ? "Drafts are saved in this browser."
    : "Drafts are available while this tab is open.";
}

function announce(message) {
  byId("announcement").textContent = message;
}

function renderProgress() {
  const count = state.completed.filter(Boolean).length;
  byId("progress").value = count;
  byId("progress-label").textContent = `${count} of 4`;
}

function switchPhase(index, focus = true) {
  state.phase = index;
  selectedTab = phases[index].tab;
  save();
  renderCase();
  if (focus) byId("stage-title").focus();
}

function renderTabs() {
  const names = Object.keys(materials);
  byId("materials-tabs").innerHTML = names.map((name, index) => {
    const active = name === selectedTab;
    return `<button type="button" class="tab" role="tab" id="material-tab-${index}" aria-controls="materials" aria-selected="${active}" tabindex="${active ? 0 : -1}">${name}</button>`;
  }).join("");

  const panel = byId("materials");
  panel.innerHTML = materials[selectedTab];
  panel.setAttribute("aria-labelledby", `material-tab-${names.indexOf(selectedTab)}`);
  names.forEach((name, index) => {
    const button = byId(`material-tab-${index}`);
    button.addEventListener("click", () => selectTab(name));
    button.addEventListener("keydown", (event) => {
      const nextIndex = {
        ArrowRight: (index + 1) % names.length,
        ArrowLeft: (index + names.length - 1) % names.length,
        Home: 0,
        End: names.length - 1,
      }[event.key];
      if (nextIndex === undefined) return;
      event.preventDefault();
      selectTab(names[nextIndex]);
    });
  });
}

function selectTab(name) {
  if (selectedTab !== name) {
    selectedTab = name;
    renderTabs();
  }
  document.querySelector('.tab[aria-selected="true"]').focus();
}

function renderCase() {
  const current = state.phase;
  const phase = phases[current];
  byId("stages").innerHTML = phases.map(({ name }, index) => {
    const complete = state.completed[index];
    const unlocked = index === 0 || state.completed.slice(0, index).every(Boolean);
    return `<button class="step ${complete ? "done" : ""}" type="button" data-phase="${index}" ${index === current ? 'aria-current="step"' : ""} ${unlocked ? "" : "disabled"}>
      <span aria-hidden="true">${complete ? "✓" : index + 1}</span>${name}</button>`;
  }).join("");
  byId("stages").querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => switchPhase(Number(button.dataset.phase)));
  });
  byId("stage-header").innerHTML = `<h2 id="stage-title" tabindex="-1">${phase.title}</h2>`;
  renderTabs();
  renderProgress();
  if (current === 3) renderDebrief();
  else renderDraft(phase, current);
}

function backButton(current) {
  return current > 0 ? '<button type="button" class="secondary" id="back">Back</button>' : "<span></span>";
}

function bindBack(current) {
  byId("back")?.addEventListener("click", () => switchPhase(current - 1));
}

function renderDraft(phase, current) {
  byId("stage-body").innerHTML = `
    ${current === 2 ? '<p class="callout alert"><strong>New constraint</strong><br>The AI can read order and return records. Only support agents can approve or issue refunds.</p>' : ""}
    <p>${phase.prompt}</p>
    <form id="draft-form">
      <label class="field" for="draft">${phase.label}</label>
      <textarea id="draft" rows="5" placeholder="${phase.placeholder}" required></textarea>
      <div class="actions">${backButton(current)}<button class="primary" type="submit">${phase.next}</button></div>
    </form>`;

  const draft = byId("draft");
  draft.value = state.drafts[current];
  draft.addEventListener("input", () => {
    draft.setCustomValidity("");
    state.drafts[current] = draft.value;
    save();
  });
  byId("draft-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!draft.value.trim()) {
      draft.setCustomValidity("Write a response before continuing.");
      draft.reportValidity();
      return;
    }
    state.completed[current] = true;
    switchPhase(current + 1);
  });
  bindBack(current);
}

function renderDebrief() {
  byId("stage-body").innerHTML = `
    <p>Compare your notes with the rubric. Check a box when you can point to evidence in your response.</p>
    <div class="material-list" id="responses"></div>
    <div class="checklist">${rubric.map((item, index) =>
      `<label><input type="checkbox" data-check="${index}" ${state.checks[index] ? "checked" : ""}> <span>${item}</span></label>`).join("")}</div>
    <p id="rubric-count" class="small" aria-live="polite"></p>
    <details class="model"><summary>Read a worked recommendation</summary>
      <p>Start with returns and refunds. They account for 196 of the 317 overdue tickets, despite order status receiving the most new tickets. Verify age distributions and the share of refund delays spent waiting for return events before assigning a cause.</p>
      <p>Give six agents a read-only eligibility summary and a suggested reply. Route missing IDs and stale return records to manual review. Agents retain approval and send the reply themselves.</p>
      <p>Use the prior two weeks of eligible tickets as a baseline and compare with a similar manual queue during the pilot. Aim for a 20% reduction in median time to resolution, with no increase in refund errors or reopened tickets. Expand only if the improvement persists and quality holds. Pause on any unapproved refund action.</p>
    </details>
    <div class="actions">${backButton(3)}<button class="primary" id="finish" type="button" ${state.completed[3] ? "disabled" : ""}>${state.completed[3] ? "Case complete" : "Finish case"}</button></div>`;

  const responses = byId("responses");
  phases.slice(0, 3).forEach((phase, index) => {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = phase.label;
    const answer = document.createElement("p");
    answer.textContent = state.drafts[index];
    answer.className = "saved-response";
    details.append(summary, answer);
    responses.append(details);
  });

  function renderCount() {
    byId("rubric-count").textContent = `${state.checks.filter(Boolean).length} of ${rubric.length} criteria checked · Self-assessment`;
  }

  renderCount();
  byId("stage-body").querySelectorAll("[data-check]").forEach((box) => {
    box.addEventListener("change", () => {
      state.checks[Number(box.dataset.check)] = box.checked;
      save();
      renderCount();
    });
  });
  byId("finish").addEventListener("click", () => {
    state.completed[3] = true;
    if (state.timer.deadline !== null) {
      const remaining = Math.max(0, Math.ceil((state.timer.deadline - Date.now()) / 1000));
      state.timer = { remaining, deadline: null };
      renderTimer();
    }
    save();
    renderProgress();
    const finish = byId("finish");
    finish.textContent = "Case complete";
    finish.disabled = true;
    byId("stages").lastElementChild.classList.add("done");
    byId("stages").lastElementChild.firstElementChild.textContent = "✓";
    announce("Case complete.");
    byId("stage-title").focus();
  });
  bindBack(3);
}

function renderRoute() {
  const guide = location.hash === "#guide";
  byId("case-view").hidden = guide;
  byId("guide-view").hidden = !guide;
  byId("timer").hidden = guide;
  byId("breadcrumb").innerHTML = guide ? "Study guide" : 'Practice <span aria-hidden="true">/</span> Support backlog';
  byId(guide ? "guide-nav" : "case-nav").setAttribute("aria-current", "page");
  byId(guide ? "case-nav" : "guide-nav").removeAttribute("aria-current");
}

function renderTimer() {
  const timer = state.timer;
  const remaining = timer.deadline === null ? timer.remaining : Math.max(0, Math.ceil((timer.deadline - Date.now()) / 1000));
  if (remaining === 0 && timer.deadline !== null) {
    state.timer = { remaining: 0, deadline: null };
    save();
    announce("Practice time is up. You can keep working.");
  }
  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");
  byId("timer-value").textContent = `${minutes}:${seconds}`;
  byId("timer-action").textContent = timer.deadline !== null && remaining > 0
    ? "Pause"
    : remaining === 0 ? "Restart timer" : remaining === 2700 ? "Start timer" : "Resume";
}

byId("timer").addEventListener("click", () => {
  const { remaining, deadline } = state.timer;
  state.timer = deadline === null
    ? { remaining: remaining || 2700, deadline: Date.now() + (remaining || 2700) * 1000 }
    : { remaining: Math.max(0, Math.ceil((deadline - Date.now()) / 1000)), deadline: null };
  save();
  renderTimer();
});

byId("guide-view").innerHTML = `
  <div class="hero guide-hero">
    <span class="eyebrow">Study guide</span>
    <h1>From request to rollout.</h1>
    <p>Practice turning an ambiguous customer request into a deployment decision you can defend.</p>
  </div>
  <article class="card">
    <h2>A structure for decomposition cases</h2>
    <ol>
      <li><strong>Clarify the outcome.</strong> Ask who experiences the problem, what happens today, and how the sponsor measures success.</li>
      <li><strong>Walk the workflow.</strong> Trace a real example from trigger to resolution. Find where work waits, fails, or gets repeated.</li>
      <li><strong>Check the evidence.</strong> Compare queue size, age, and cycle time. Ask what each field measures and where data is missing.</li>
      <li><strong>Choose a pilot.</strong> Scope one workflow and a named user group. Specify the human review steps and what happens when the system can’t decide.</li>
      <li><strong>Agree on a decision.</strong> Pick a baseline, a target, and a guardrail. Explain what would make you expand, revise, or stop.</li>
    </ol>
    <h2>Practice out loud</h2>
    <p>Give yourself two minutes to brief the sponsor. State your recommendation, the strongest evidence, the biggest unknown, and the next decision you need from them.</p>
    <a class="primary" href="#case">Open practice case</a>
  </article>`;

window.addEventListener("hashchange", renderRoute);
showStorageStatus();
renderCase();
renderRoute();
renderTimer();
window.setInterval(renderTimer, 1000);
