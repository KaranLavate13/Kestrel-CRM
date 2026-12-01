const STORE_KEY = "drydock_ops_erp_v4";
const ROUTES = ["dashboard", "board", "scope", "commercial", "tanker", "audit"];
const PHASES = [
  "All Phases",
  "Scope & Spec",
  "Yard & Contracting",
  "Pre-Dock Spares",
  "Repair Sprint",
  "Undocking & Closeout"
];
const COLS = ["New", "Pending Approval", "In Progress", "Blocked", "Completed"];

function nowUtc() {
  return new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function getRouteFromHash() {
  const clean = (location.hash || "#/dashboard").replace(/^#\/?/, "").split("/")[0];
  return ROUTES.includes(clean) ? clean : "dashboard";
}

// Document examples live ONLY inside the isolated Demo Sandbox workspace
function buildSandboxWorkspace() {
  return {
    id: "ws-demo-sandbox",
    name: "Demo Sandbox (Spec Examples)",
    isSandbox: true,
    currency: "USD",
    timeZone: "UTC",
    roles: [
      { id: "r-owner", name: "Owner / Budget Holder", scope: "All" },
      { id: "r-supt", name: "Superintendent", scope: "All" },
      { id: "r-insp", name: "Inspector / Surveyor", scope: "Inspection" },
      { id: "r-yard", name: "Shipyard", scope: "Scoped Yard" }
    ],
    activeRoleId: "r-owner",
    events: [
      {
        id: "evt-demo-1",
        code: "DD-DEMO-01",
        vesselName: "MV Example Vessel",
        imo: "IMO 9000001",
        yard: "Example Drydock Yard",
        baselineRedelivery: "2026-12-20",
        forecastRedelivery: "2026-12-21"
      }
    ],
    activeEventId: "evt-demo-1",
    jobs: [
      {
        id: "demo-j-042",
        eventId: "evt-demo-1",
        jobCode: "J-042",
        specRev: "Rev 1",
        phase: "Repair Sprint",
        boardStatus: "Blocked",
        scopeStatus: "Issued",
        executionStatus: "In Progress",
        category: "Valve & Piping",
        locationTag: "Pump Room / BV-14",
        title: "Ballast valve BV-14 overhaul & hydro test (Owner seal kit)",
        supplySplit: "Split",
        progressPct: 60,
        awardCost: 100000,
        approvedAdditions: 8000,
        approvedOmissions: 3000,
        pendingVariationCost: 2000,
        pendingApplied: false,
        invoicedApproved: 60000,
        blockerReason: "Awaiting owner seal kit; spec example 105k commitment + 2k pending",
        testResult: "Retest / Witness Pending",
        carryoverToPMS: false,
        permitValidUntil: "2026-12-15"
      },
      {
        id: "demo-j-204",
        eventId: "evt-demo-1",
        jobCode: "J-204",
        specRev: "Rev 1",
        phase: "Yard & Contracting",
        boardStatus: "Pending Approval",
        scopeStatus: "Approved",
        executionStatus: "Planned",
        category: "Hull & Coatings",
        locationTag: "100 m2 Coating Scope",
        title: "Coating bid example: Yard A (4,000) vs Yard B (3,500 + 800 staging)",
        supplySplit: "Yard",
        progressPct: 0,
        awardCost: 4000,
        approvedAdditions: 0,
        approvedOmissions: 0,
        pendingVariationCost: 0,
        pendingApplied: false,
        invoicedApproved: 0,
        blockerReason: "",
        testResult: "Bid Comparison",
        carryoverToPMS: false,
        permitValidUntil: "2026-12-25"
      }
    ],
    auditLog: [
      {
        ts: nowUtc(),
        role: "Owner / Budget Holder",
        detail: "Isolated Demo Sandbox loaded with document examples (J-042 & 100 m2 coating bid)."
      }
    ]
  };
}

// Real ERP starts clean with zero sample jobs and roles defined by the owner/organisation
function buildRealErpWorkspace() {
  return {
    id: "ws-real-erp",
    name: "Real ERP (Live Operations)",
    isSandbox: false,
    currency: "USD",
    timeZone: "UTC",
    roles: [],
    activeRoleId: "",
    events: [
      {
        id: "evt-real-1",
        code: "DD-001",
        vesselName: "Unassigned Vessel",
        imo: "",
        yard: "",
        baselineRedelivery: "",
        forecastRedelivery: ""
      }
    ],
    activeEventId: "evt-real-1",
    jobs: [],
    auditLog: []
  };
}

function defaultState() {
  return {
    theme: "dark",
    route: getRouteFromHash(),
    phase: "All Phases",
    statusFilter: null,
    selectedJobId: null,
    activeWorkspaceId: "ws-real-erp",
    workspaces: [buildRealErpWorkspace(), buildSandboxWorkspace()]
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.workspaces) || parsed.workspaces.length < 2) {
      return defaultState();
    }
    return {
      ...defaultState(),
      ...parsed,
      theme: parsed.theme === "light" ? "light" : "dark",
      route: getRouteFromHash()
    };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function activeWorkspace() {
  return state.workspaces.find((w) => w.id === state.activeWorkspaceId) || state.workspaces[0];
}

function activeEvent(ws) {
  const ev = ws.events.find((e) => e.id === ws.activeEventId) || ws.events[0];
  if (ev) ws.activeEventId = ev.id;
  return ev;
}

function activeRoleName(ws) {
  if (!ws.roles || ws.roles.length === 0) return "No Role Defined Yet";
  const r = ws.roles.find((x) => x.id === ws.activeRoleId) || ws.roles[0];
  ws.activeRoleId = r.id;
  return r.name;
}

function logAudit(ws, detail) {
  ws.auditLog.unshift({ ts: nowUtc(), role: activeRoleName(ws), detail });
}

function navigate(route) {
  state.route = ROUTES.includes(route) ? route : "dashboard";
  if (location.hash !== `#/${state.route}`) {
    location.hash = `#/${state.route}`;
  }
  render();
}

function activateDemoSandbox(resetExamples = false) {
  const preservedTheme = state.theme;
  const idx = state.workspaces.findIndex((w) => w.id === "ws-demo-sandbox");
  if (resetExamples || idx < 0 || !state.workspaces[idx].jobs.length) {
    const fresh = buildSandboxWorkspace();
    if (idx >= 0) state.workspaces[idx] = fresh;
    else state.workspaces.push(fresh);
  }
  state.activeWorkspaceId = "ws-demo-sandbox";
  state.statusFilter = null;
  state.phase = "All Phases";
  state.theme = preservedTheme;
  render();
}

function getJobs(ws, ev, applyFilters = false) {
  if (!ev) return [];
  return ws.jobs.filter((j) => {
    if (j.eventId !== ev.id) return false;
    if (applyFilters && state.phase !== "All Phases" && j.phase !== state.phase) return false;
    if (applyFilters && state.statusFilter && j.boardStatus !== state.statusFilter) return false;
    return true;
  });
}

function fmtMoney(ws, amount) {
  return `${ws.currency} ${Number(amount || 0).toLocaleString("en-US")}`;
}

function isExpired(dateStr) {
  return Boolean(dateStr && new Date(dateStr + "T23:59:59Z") < new Date());
}

function render() {
  const ws = activeWorkspace();
  const ev = activeEvent(ws);

  document.documentElement.setAttribute("data-theme", state.theme);
  const themeBtn = document.getElementById("themeBtn") || document.getElementById("themeToggleBtn");
  if (themeBtn) {
    themeBtn.textContent = state.theme === "dark" ? "Light Mode" : "Dark Mode";
  }

  const headerCtx = document.getElementById("headerContext") || document.getElementById("workspaceSubtitle");
  if (headerCtx) {
    headerCtx.textContent = `${ws.isSandbox ? "DEMO SANDBOX" : "REAL ERP"} • ${ws.currency} • ${ws.timeZone}`;
  }

  const custSel = document.getElementById("customerSelect");
  if (custSel) {
    custSel.innerHTML = state.workspaces
      .map((w) => `<option value="${w.id}" ${w.id === ws.id ? "selected" : ""}>${w.name}</option>`)
      .join("");
  }

  const evSel = document.getElementById("eventSelect");
  if (evSel) {
    evSel.innerHTML = ws.events
      .map((e) => `<option value="${e.id}" ${ev && e.id === ev.id ? "selected" : ""}>${e.vesselName} (${e.code})</option>`)
      .join("");
  }

  const roleSel = document.getElementById("roleSelect");
  if (roleSel) {
    if (!ws.roles || ws.roles.length === 0) {
      roleSel.innerHTML = `<option value="">Define roles in Audit & Data</option>`;
    } else {
      roleSel.innerHTML = ws.roles
        .map((r) => `<option value="${r.id}" ${r.id === ws.activeRoleId ? "selected" : ""}>${r.name}</option>`)
        .join("");
    }
  }

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.route === state.route);
  });

  const phaseStrip = document.getElementById("phaseStrip");
  if (phaseStrip) {
    phaseStrip.innerHTML = PHASES.map(
      (p) => `<button type="button" class="phase-btn ${state.phase === p ? "active" : ""}" data-phase="${p}">${p}</button>`
    ).join("");
  }

  const container = document.getElementById("pageContent");
  if (!container) return;

  const sandboxBanner = ws.isSandbox
    ? `<div class="sandbox-banner">
         <span><strong>Demo Sandbox Active:</strong> Contains specification examples. Real ERP data stays separate.</span>
         <button type="button" class="btn btn-sm" data-action="switch-real">Switch to Real ERP</button>
       </div>`
    : "";

  const allEvJobs = getJobs(ws, ev, false);
  const filteredJobs = getJobs(ws, ev, true);

  let bodyHtml = "";
  if (state.route === "dashboard") bodyHtml = renderDashboard(ws, ev, allEvJobs);
  else if (state.route === "board") bodyHtml = renderBoard(ws, allEvJobs, filteredJobs);
  else if (state.route === "scope") bodyHtml = renderScope(filteredJobs);
  else if (state.route === "commercial") bodyHtml = renderCommercial(ws, filteredJobs);
  else if (state.route === "tanker") bodyHtml = renderTanker(filteredJobs);
  else if (state.route === "audit") bodyHtml = renderAudit(ws);

  container.innerHTML = sandboxBanner + bodyHtml;
  saveState();
}

function emptyStateHtml(ws, title, subtitle) {
  return `
    <div class="empty-box">
      <h3>${title}</h3>
      <p style="color:var(--muted);max-width:500px;margin:6px auto 0;">${subtitle}</p>
      <div class="empty-actions">
        <button type="button" class="btn btn-primary" data-action="open-new-job">+ Add Job</button>
        ${
          !ws.isSandbox
            ? `<button type="button" class="btn" data-action="open-sandbox">Open Demo Sandbox</button>`
            : `<button type="button" class="btn" data-action="reset-sandbox">Reset Sandbox Examples</button>`
        }
      </div>
    </div>
  `;
}

function renderDashboard(ws, ev, allJobs) {
  const blockers = allJobs.filter((j) => j.boardStatus === "Blocked" || isExpired(j.permitValidUntil));
  const pending = allJobs.filter((j) => j.boardStatus === "Pending Approval" || (!j.pendingApplied && j.pendingVariationCost > 0));
  const commitment = allJobs.reduce((s, j) => s + j.awardCost + j.approvedAdditions - j.approvedOmissions, 0);

  return `
    <div class="cards-grid">
      <button type="button" class="stat-card" data-jump="board" data-status="">
        <div class="stat-label">Scoped Jobs</div>
        <div class="stat-value">${allJobs.length}</div>
        <div class="stat-hint">Go to Execution Board</div>
      </button>
      <button type="button" class="stat-card" data-jump="board" data-status="Blocked">
        <div class="stat-label">Blockers & Permits</div>
        <div class="stat-value" style="color:var(--bad)">${blockers.length}</div>
        <div class="stat-hint">Filter blocked items</div>
      </button>
      <button type="button" class="stat-card" data-jump="commercial" data-status="">
        <div class="stat-label">Approvals Due</div>
        <div class="stat-value" style="color:var(--warn)">${pending.length}</div>
        <div class="stat-hint">Open Tenders & Cost</div>
      </button>
      <button type="button" class="stat-card" data-jump="commercial" data-status="">
        <div class="stat-label">Revised Commitment</div>
        <div class="stat-value" style="color:var(--ok)">${fmtMoney(ws, commitment)}</div>
        <div class="stat-hint">Forecast Redelivery: ${ev && ev.forecastRedelivery ? ev.forecastRedelivery : "—"}</div>
      </button>
    </div>
    ${
      allJobs.length === 0
        ? emptyStateHtml(
            ws,
            ws.isSandbox ? "No sandbox jobs in this event" : "Real ERP is empty — ready for live data",
            ws.isSandbox
              ? "Reset the Demo Sandbox to restore specification examples."
              : "Add your own jobs or configure roles in Audit & Data. Example data never pollutes this workspace."
          )
        : `<div class="panel">
            <h3 style="margin-top:0;">${ev.vesselName} (${ev.code})</h3>
            <p style="color:var(--muted);margin:0;">Yard: ${ev.yard || "—"} • Active Role: ${activeRoleName(ws)}</p>
          </div>`
    }
  `;
}

function renderBoard(ws, allEvJobs, jobs) {
  if (allEvJobs.length === 0) {
    return emptyStateHtml(ws, "No jobs in this docking event", "Create a job using + New Job or switch to Demo Sandbox.");
  }

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap;">
      <h3 style="margin:0;">Execution Board ${state.statusFilter ? `• ${state.statusFilter}` : ""}</h3>
      ${state.statusFilter ? `<button type="button" class="btn btn-sm" data-action="clear-status">Clear Filter</button>` : ""}
    </div>
    <div class="kanban">
      ${COLS.map((col) => {
        const list = jobs.filter((j) => j.boardStatus === col);
        return `
          <div class="col">
            <div class="col-title"><span>${col}</span><span>${list.length}</span></div>
            ${list
              .map(
                (j) => `
              <div class="item-card ${j.id === state.selectedJobId ? "selected" : ""}" data-select="${j.id}">
                <div class="item-code">${j.jobCode} • ${j.specRev}</div>
                <div class="item-name">${j.title}</div>
                <div class="item-sub"><span>${j.locationTag}</span><span>${j.progressPct}%</span></div>
                <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm" data-move="${j.id}|In Progress">In Progress</button>
                  <button type="button" class="btn btn-sm" data-move="${j.id}|Blocked">Block</button>
                  <button type="button" class="btn btn-sm" data-move="${j.id}|Completed">Complete</button>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderScope(jobs) {
  return `
    <div class="panel">
      <h3 style="margin-top:0;">Scope & Specification Register (FR01–FR06)</h3>
      ${
        jobs.length === 0
          ? `<p style="color:var(--muted);">No scoped jobs in current filter.</p>`
          : `<table class="data-table">
              <thead><tr><th>Job</th><th>Phase</th><th>Location / Tag</th><th>Supply</th><th>Spec Rev</th></tr></thead>
              <tbody>
                ${jobs
                  .map(
                    (j) => `
                  <tr>
                    <td><strong>${j.jobCode}</strong> — ${j.title}</td>
                    <td>${j.phase}</td>
                    <td>${j.locationTag}</td>
                    <td>${j.supplySplit}</td>
                    <td>${j.specRev}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>`
      }
    </div>
  `;
}

function renderCommercial(ws, jobs) {
  return `
    <div class="panel">
      <h3 style="margin-top:0;">Commitments, Variations & Invoices (FR07–FR12, FR28)</h3>
      ${
        jobs.length === 0
          ? `<p style="color:var(--muted);">No commercial items recorded yet.</p>`
          : `<table class="data-table">
              <thead><tr><th>Job</th><th>Award</th><th>+Add / -Omit</th><th>Commitment</th><th>Pending Var</th><th>Action</th></tr></thead>
              <tbody>
                ${jobs
                  .map((j) => {
                    const commit = j.awardCost + j.approvedAdditions - j.approvedOmissions;
                    const pending = j.pendingApplied ? 0 : j.pendingVariationCost;
                    return `
                      <tr>
                        <td><strong>${j.jobCode}</strong> — ${j.title}</td>
                        <td>${fmtMoney(ws, j.awardCost)}</td>
                        <td>+${fmtMoney(ws, j.approvedAdditions)} / -${fmtMoney(ws, j.approvedOmissions)}</td>
                        <td><strong>${fmtMoney(ws, commit)}</strong></td>
                        <td>${fmtMoney(ws, pending)}</td>
                        <td>
                          ${
                            pending > 0
                              ? `<button type="button" class="btn btn-sm btn-primary" data-approve-var="${j.id}">Approve +${fmtMoney(ws, pending)}</button>`
                              : `<span class="tag t-ok">Reconciled</span>`
                          }
                        </td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>`
      }
    </div>
  `;
}

function renderTanker(jobs) {
  return `
    <div class="panel">
      <h3 style="margin-top:0;">Tanker Readiness, Permits & PMS Handoff (FR19–FR30)</h3>
      ${
        jobs.length === 0
          ? `<p style="color:var(--muted);">No tank, permit, or inspection items yet.</p>`
          : `<table class="data-table">
              <thead><tr><th>Job</th><th>Space / Tag</th><th>Permit Expiry</th><th>Test Status</th><th>PMS Handoff</th></tr></thead>
              <tbody>
                ${jobs
                  .map((j) => {
                    const exp = isExpired(j.permitValidUntil);
                    const pmsDone = j.executionStatus === "Accepted" && !j.carryoverToPMS;
                    return `
                      <tr>
                        <td><strong>${j.jobCode}</strong> — ${j.title}</td>
                        <td>${j.locationTag}</td>
                        <td>${j.permitValidUntil || "—"} ${exp ? `<span class="tag t-bad">Expired</span>` : ""}</td>
                        <td>${j.testResult}</td>
                        <td>${pmsDone ? `<span class="tag t-ok">Completed</span>` : `<span class="tag t-warn">Open / Held</span>`}</td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>`
      }
    </div>
  `;
}

function renderAudit(ws) {
  return `
    <div class="panel">
      <h3 style="margin-top:0;">Organisation Roles (Owner-Defined)</h3>
      <p style="color:var(--muted);font-size:0.84rem;">
        Define any roles needed by this organisation (e.g., Superintendent, Inspector, Chief Engineer, Finance, Yard).
      </p>
      <div class="inline-form" style="margin-bottom:12px;">
        <input type="text" id="newRoleName" placeholder="e.g. Hull Inspector" />
        <input type="text" id="newRoleScope" placeholder="Scope (e.g. Tank & Steel)" />
        <button type="button" class="btn btn-primary" data-action="add-role">+ Add Role</button>
      </div>
      <table class="data-table">
        <thead><tr><th>Role Name</th><th>Scope</th><th>Action</th></tr></thead>
        <tbody>
          ${
            !ws.roles || ws.roles.length === 0
              ? `<tr><td colspan="3" style="color:var(--muted);">No roles configured yet for ${ws.name}.</td></tr>`
              : ws.roles
                  .map(
                    (r) => `
                  <tr>
                    <td><strong>${r.name}</strong></td>
                    <td>${r.scope || "General"}</td>
                    <td><button type="button" class="btn btn-sm" data-remove-role="${r.id}">Remove</button></td>
                  </tr>
                `
                  )
                  .join("")
          }
        </tbody>
      </table>
    </div>

    <div class="panel">
      <h3 style="margin-top:0;">Workspace Sandbox, Export & Audit Log</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <button type="button" class="btn" data-action="open-sandbox">Open Demo Sandbox</button>
        <button type="button" class="btn" data-action="switch-real">Switch to Real ERP</button>
        <button type="button" class="btn" data-action="reset-sandbox">Reset Sandbox Examples</button>
        <button type="button" class="btn btn-primary" data-action="export-json">Export JSON</button>
      </div>
      <table class="data-table">
        <thead><tr><th>UTC Time</th><th>Role</th><th>Activity</th></tr></thead>
        <tbody>
          ${
            ws.auditLog.length === 0
              ? `<tr><td colspan="3" style="color:var(--muted);">No audit entries yet.</td></tr>`
              : ws.auditLog.map((a) => `<tr><td>${a.ts}</td><td>${a.role}</td><td>${a.detail}</td></tr>`).join("")
          }
        </tbody>
      </table>
    </div>
  `;
}

window.addEventListener("hashchange", () => {
  state.route = getRouteFromHash();
  render();
});

document.addEventListener("click", (e) => {
  const ws = activeWorkspace();

  const navBtn = e.target.closest("[data-route]");
  if (navBtn) return navigate(navBtn.dataset.route);

  const phaseBtn = e.target.closest("[data-phase]");
  if (phaseBtn) {
    state.phase = phaseBtn.dataset.phase;
    return render();
  }

  const jumpBtn = e.target.closest("[data-jump]");
  if (jumpBtn) {
    state.statusFilter = jumpBtn.dataset.status || null;
    return navigate(jumpBtn.dataset.jump);
  }

  const actionEl = e.target.closest("[data-action]");
  const action = actionEl ? actionEl.dataset.action : "";

  if (action === "clear-status") {
    state.statusFilter = null;
    return render();
  }
  if (action === "open-new-job") {
    return document.getElementById("jobModal")?.showModal();
  }
  if (action === "open-sandbox") {
    return activateDemoSandbox(false);
  }
  if (action === "reset-sandbox") {
    return activateDemoSandbox(true);
  }
  if (action === "switch-real") {
    state.activeWorkspaceId = "ws-real-erp";
    state.statusFilter = null;
    return render();
  }
  if (action === "add-role") {
    const nameInput = document.getElementById("newRoleName");
    const scopeInput = document.getElementById("newRoleScope");
    const name = (nameInput?.value || "").trim();
    if (!name) return;
    const role = { id: "role-" + Date.now(), name, scope: (scopeInput?.value || "").trim() || "General" };
    ws.roles.push(role);
    ws.activeRoleId = role.id;
    logAudit(ws, `Added organisation role "${role.name}".`);
    return render();
  }
  if (action === "export-json") {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `drydock-ops-${ws.id}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    return;
  }

  const remRole = e.target.closest("[data-remove-role]");
  if (remRole) {
    ws.roles = ws.roles.filter((r) => r.id !== remRole.dataset.removeRole);
    if (ws.activeRoleId === remRole.dataset.removeRole) {
      ws.activeRoleId = ws.roles[0]?.id || "";
    }
    return render();
  }

  const moveBtn = e.target.closest("[data-move]");
  if (moveBtn) {
    const [id, nextCol] = moveBtn.dataset.move.split("|");
    const job = ws.jobs.find((j) => j.id === id);
    if (job) {
      job.boardStatus = nextCol;
      if (nextCol === "Completed") {
        job.progressPct = 100;
        job.executionStatus = "Accepted";
      }
      logAudit(ws, `Moved ${job.jobCode} to ${nextCol}.`);
      return render();
    }
  }

  const appVarBtn = e.target.closest("[data-approve-var]");
  if (appVarBtn) {
    const job = ws.jobs.find((j) => j.id === appVarBtn.dataset.approveVar);
    if (job && !job.pendingApplied) {
      job.approvedAdditions += job.pendingVariationCost;
      job.pendingApplied = true;
      logAudit(ws, `Approved variation +${fmtMoney(ws, job.pendingVariationCost)} on ${job.jobCode}.`);
      return render();
    }
  }
});

const themeButton = document.getElementById("themeBtn") || document.getElementById("themeToggleBtn");
if (themeButton) {
  themeButton.addEventListener("click", (e) => {
    e.stopPropagation();
    state.theme = state.theme === "dark" ? "light" : "dark";
    render();
  });
}

document.getElementById("customerSelect")?.addEventListener("change", (e) => {
  state.activeWorkspaceId = e.target.value;
  state.statusFilter = null;
  render();
});

document.getElementById("eventSelect")?.addEventListener("change", (e) => {
  const ws = activeWorkspace();
  ws.activeEventId = e.target.value;
  state.statusFilter = null;
  render();
});

document.getElementById("roleSelect")?.addEventListener("change", (e) => {
  const ws = activeWorkspace();
  ws.activeRoleId = e.target.value;
  render();
});

const jobModal = document.getElementById("jobModal");
document.getElementById("newJobBtn")?.addEventListener("click", () => jobModal?.showModal());
document.getElementById("closeJobModal")?.addEventListener("click", () => jobModal?.close());
document.getElementById("cancelJobModal")?.addEventListener("click", () => jobModal?.close());

document.getElementById("jobForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const ws = activeWorkspace();
  const ev = activeEvent(ws);
  const fd = new FormData(e.target);
  const code = String(fd.get("jobCode")).trim();
  const job = {
    id: "j-" + Date.now(),
    eventId: ev.id,
    jobCode: code,
    specRev: "Rev 1",
    phase: fd.get("phase"),
    boardStatus: "New",
    scopeStatus: "Draft",
    executionStatus: "Planned",
    category: fd.get("category"),
    locationTag: fd.get("locationTag"),
    title: fd.get("title"),
    supplySplit: fd.get("supplySplit"),
    progressPct: 0,
    awardCost: Number(fd.get("awardCost") || 0),
    approvedAdditions: 0,
    approvedOmissions: 0,
    pendingVariationCost: 0,
    pendingApplied: false,
    invoicedApproved: 0,
    blockerReason: "",
    testResult: "Pending",
    carryoverToPMS: false,
    permitValidUntil: ""
  };
  ws.jobs.push(job);
  state.selectedJobId = job.id;
  logAudit(ws, `Created job ${code} (${job.title}).`);
  e.target.reset();
  jobModal?.close();
  render();
});

if (!location.hash) location.hash = "#/dashboard";
render();
