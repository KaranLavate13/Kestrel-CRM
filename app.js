const STORAGE_KEY = "drydock_ops_state_v1";
const PHASES = [
  "All Phases",
  "Scope & Spec",
  "Yard & Contracting",
  "Pre-Dock Spares",
  "Repair Sprint",
  "Undocking & Closeout"
];
const BOARD_COLS = ["New", "Pending Approval", "In Progress", "Blocked", "Completed"];

function defaultState() {
  return {
    theme: "dark",
    activeCustomerId: "cust-valad-demo",
    activeEventId: "evt-mv-kestrel-2026",
    activeRole: "Superintendent",
    activePhase: "All Phases",
    activeView: "board",
    selectedJobId: "job-042",
    statusFilter: null,
    customers: [
      {
        id: "cust-valad-demo",
        name: "Kestrel Maritime Shipmanagement",
        currency: "USD",
        timeZone: "Asia/Singapore",
        jobPrefix: "J-",
        confidentiality: "CONFIDENTIAL — OWNER & YARD CONTROLLED"
      },
      {
        id: "cust-second-ops",
        name: "Arabian Sea Tanker Corp",
        currency: "EUR",
        timeZone: "Asia/Dubai",
        jobPrefix: "DD-",
        confidentiality: "RESTRICTED COMMERCIAL RECORD"
      }
    ],
    events: [
      {
        id: "evt-mv-kestrel-2026",
        customerId: "cust-valad-demo",
        code: "DD-KST-2026-01",
        vesselName: "MV Kestrel Star",
        imo: "IMO 9482710",
        vesselType: "Oil Tanker",
        yard: "Keppel Shipyard Tuas",
        location: "Singapore",
        forecastRedelivery: "2026-12-18",
        baselineRedelivery: "2026-12-17",
        ownerBudget: 145000
      },
      {
        id: "evt-mt-horizon-2027",
        customerId: "cust-second-ops",
        code: "DD-HRZ-2027-02",
        vesselName: "MT Horizon Tide",
        imo: "IMO 9510442",
        vesselType: "Chemical Tanker",
        yard: "Drydocks World Dubai",
        location: "UAE",
        forecastRedelivery: "2027-01-24",
        baselineRedelivery: "2027-01-22",
        ownerBudget: 210000
      }
    ],
    jobs: [
      {
        id: "job-042",
        eventId: "evt-mv-kestrel-2026",
        jobCode: "J-042",
        specRev: "Rev 1",
        phase: "Repair Sprint",
        boardStatus: "Blocked",
        scopeStatus: "Issued",
        awardStatus: "Awarded",
        executionStatus: "In Progress",
        category: "Valve & Piping",
        locationTag: "Pump Room / BV-14",
        title: "Ballast valve BV-14 overhaul & pressure test",
        supplySplit: "Split",
        progressPct: 60,
        awardCost: 100000,
        approvedAdditions: 8000,
        approvedOmissions: 3000,
        pendingVariationCost: 2000,
        pendingVariationApprovedOnce: false,
        invoicedApproved: 60000,
        blockerReason: "Owner-supplied seal kit delayed in customs; pressure test pending",
        blockerOwner: "Procurement & Finance",
        blockerTargetDate: "2026-12-05",
        acceptanceCriteria: "Shop & onboard hydro test witnessed by Surveyor; zero leakage",
        testResult: "Failed — Seal kit not fitted for final retest",
        carryoverToPMS: false,
        permitValidUntil: "2026-11-28",
        sources: ["Crew Nomination #114", "Crew Nomination #119 (Merged)"]
      },
      {
        id: "job-108",
        eventId: "evt-mv-kestrel-2026",
        jobCode: "J-108",
        specRev: "Rev 1",
        phase: "Undocking & Closeout",
        boardStatus: "Completed",
        scopeStatus: "Issued",
        awardStatus: "Awarded",
        executionStatus: "Accepted",
        category: "Survey & Tank",
        locationTag: "Cargo Tank 2P / Bottom",
        title: "Tank 2P ultrasonic thickness & coating touch-up",
        supplySplit: "Yard",
        progressPct: 100,
        awardCost: 24000,
        approvedAdditions: 1500,
        approvedOmissions: 0,
        pendingVariationCost: 0,
        pendingVariationApprovedOnce: true,
        invoicedApproved: 25500,
        blockerReason: "",
        blockerOwner: "",
        blockerTargetDate: "",
        acceptanceCriteria: "Class ESP disposition + coating DFT log signed",
        testResult: "Passed & Signed",
        carryoverToPMS: false,
        permitValidUntil: "2026-12-30",
        sources: ["Class Survey Due List #ESP-09"]
      },
      {
        id: "job-204",
        eventId: "evt-mv-kestrel-2026",
        jobCode: "J-204",
        specRev: "Rev 1",
        phase: "Yard & Contracting",
        boardStatus: "Pending Approval",
        scopeStatus: "Approved",
        awardStatus: "Proposed",
        executionStatus: "Planned",
        category: "Hull & Coatings",
        locationTag: "Boot-Top / Port & Stbd",
        title: "100 m2 antifouling & staging comparison package",
        supplySplit: "Yard",
        progressPct: 0,
        awardCost: 4000,
        approvedAdditions: 0,
        approvedOmissions: 0,
        pendingVariationCost: 0,
        pendingVariationApprovedOnce: false,
        invoicedApproved: 0,
        blockerReason: "",
        blockerOwner: "",
        blockerTargetDate: "",
        acceptanceCriteria: "Yard A ($4,000 incl. staging) vs Yard B ($3,500 + $800 staging)",
        testResult: "Pending Tender Award",
        carryoverToPMS: false,
        permitValidUntil: "2026-12-20",
        sources: ["Superintendent Docking Plan"]
      }
    ],
    auditLog: [
      {
        ts: "2026-12-01 09:00 UTC",
        role: "Administrator & Auditor",
        event: "DD-KST-2026-01",
        detail: "Initialized workspace & preserved baseline cost structure (100k + 8k - 3k = 105k commitment; 2k pending)."
      }
    ]
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed.customers || !parsed.events || !parsed.jobs) return defaultState();
    return parsed;
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function logAudit(detail) {
  const ev = state.events.find((e) => e.id === state.activeEventId);
  state.auditLog.unshift({
    ts: new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC",
    role: state.activeRole,
    event: ev ? ev.code : "SYSTEM",
    detail
  });
}

function getActiveCustomer() {
  return state.customers.find((c) => c.id === state.activeCustomerId) || state.customers[0];
}

function getActiveEvent() {
  const cust = getActiveCustomer();
  const matching = state.events.filter((e) => e.customerId === cust.id);
  const current = matching.find((e) => e.id === state.activeEventId) || matching[0];
  if (current) state.activeEventId = current.id;
  return current;
}

function getEventJobs() {
  const ev = getActiveEvent();
  if (!ev) return [];
  return state.jobs.filter((j) => {
    const matchEvent = j.eventId === ev.id;
    const matchPhase = state.activePhase === "All Phases" || j.phase === state.activePhase;
    const matchStatus = !state.statusFilter || j.boardStatus === state.statusFilter;
    return matchEvent && matchPhase && matchStatus;
  });
}

function fmtMoney(num) {
  const cust = getActiveCustomer();
  return `${cust.currency} ${Number(num || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function isExpired(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr + "T23:59:59Z") < new Date();
}

function renderAll() {
  document.documentElement.setAttribute("data-theme", state.theme);
  document.getElementById("themeToggleBtn").textContent =
    state.theme === "dark" ? "Light Mode" : "Dark Mode";
  document.getElementById("roleSelect").value = state.activeRole;

  const cust = getActiveCustomer();
  document.getElementById("workspaceSubtitle").textContent =
    `${cust.name} • ${cust.currency} • ${cust.timeZone}`;

  const custSelect = document.getElementById("customerSelect");
  custSelect.innerHTML = state.customers
    .map((c) => `<option value="${c.id}" ${c.id === cust.id ? "selected" : ""}>${c.name}</option>`)
    .join("");

  const ev = getActiveEvent();
  const evList = state.events.filter((e) => e.customerId === cust.id);
  const evSelect = document.getElementById("eventSelect");
  evSelect.innerHTML = evList
    .map((e) => `<option value="${e.id}" ${ev && e.id === ev.id ? "selected" : ""}>${e.vesselName} (${e.code})</option>`)
    .join("");

  renderPhases();
  renderTabs();
  renderKPIs();
  renderPrimaryPanel();
  renderInspector();
  saveState();
}

function renderPhases() {
  const bar = document.getElementById("phaseBar");
  bar.innerHTML = PHASES.map(
    (p) => `<button type="button" class="phase-chip ${state.activePhase === p ? "active" : ""}" data-phase="${p}">${p}</button>`
  ).join("");
}

function renderTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === state.activeView);
  });
}

function renderKPIs() {
  const ev = getActiveEvent();
  const allEvJobs = state.jobs.filter((j) => ev && j.eventId === ev.id);
  const blockers = allEvJobs.filter((j) => j.boardStatus === "Blocked" || isExpired(j.permitValidUntil));
  const pendingApprovals = allEvJobs.filter((j) => j.boardStatus === "Pending Approval" || j.pendingVariationCost > 0);
  const revisedCommitment = allEvJobs.reduce(
    (sum, j) => sum + (j.awardCost + j.approvedAdditions - j.approvedOmissions),
    0
  );
  const pendingVarTotal = allEvJobs.reduce(
    (sum, j) => sum + (j.pendingVariationApprovedOnce ? 0 : j.pendingVariationCost),
    0
  );

  const strip = document.getElementById("kpiStrip");
  strip.innerHTML = `
    <button type="button" class="kpi-card" data-filter-status="">
      <div class="kpi-label">Total Scoped Jobs</div>
      <div class="kpi-val">${allEvJobs.length}</div>
      <div class="kpi-sub">Click to show all statuses</div>
    </button>
    <button type="button" class="kpi-card" data-filter-status="Blocked">
      <div class="kpi-label">Blockers & Expired Permits</div>
      <div class="kpi-val" style="color:var(--bad)">${blockers.length}</div>
      <div class="kpi-sub">Drill to Blocked jobs</div>
    </button>
    <button type="button" class="kpi-card" data-filter-status="Pending Approval">
      <div class="kpi-label">Approvals Due</div>
      <div class="kpi-val" style="color:var(--warn)">${pendingApprovals.length}</div>
      <div class="kpi-sub">Pending var: ${fmtMoney(pendingVarTotal)}</div>
    </button>
    <button type="button" class="kpi-card" data-filter-status="">
      <div class="kpi-label">Revised Commitment</div>
      <div class="kpi-val" style="color:var(--ok)">${fmtMoney(revisedCommitment)}</div>
      <div class="kpi-sub">Forecast Redelivery: ${ev ? ev.forecastRedelivery : "-"}</div>
    </button>
  `;
}

function renderPrimaryPanel() {
  const panel = document.getElementById("primaryPanel");
  const jobs = getEventJobs();

  if (state.activeView === "board") {
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
        <h3 style="margin:0;">Execution Board ${state.statusFilter ? `(Filtered: ${state.statusFilter})` : ""}</h3>
        ${state.statusFilter ? `<button type="button" class="btn btn-sm" id="clearFilterBtn">Clear Filter</button>` : ""}
      </div>
      <div class="board-cols">
        ${BOARD_COLS.map((col) => {
          const colJobs = jobs.filter((j) => j.boardStatus === col);
          return `
            <div class="board-col">
              <div class="col-head"><span>${col}</span><span>${colJobs.length}</span></div>
              ${colJobs
                .map((j) => {
                  const expired = isExpired(j.permitValidUntil);
                  return `
                    <div class="job-card ${j.id === state.selectedJobId ? "selected" : ""}" data-select-job="${j.id}">
                      <div class="job-code">${j.jobCode} • ${j.specRev}</div>
                      <div class="job-title">${j.title}</div>
                      <div class="job-meta">
                        <span>${j.locationTag}</span>
                        <span>${j.progressPct}%</span>
                      </div>
                      <div class="job-meta" style="margin-top:4px;">
                        <span class="badge ${j.supplySplit === "Owner" ? "b-warn" : "b-ok"}">${j.supplySplit}</span>
                        ${expired ? `<span class="badge b-bad">Permit Expired</span>` : ""}
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          `;
        }).join("")}
      </div>
    `;
    return;
  }

  if (state.activeView === "commercial") {
    panel.innerHTML = `
      <h3 style="margin-top:0;">Commercial Ledger, Commitments & Variations (FR07–FR12, FR28)</h3>
      <table class="table">
        <thead>
          <tr>
            <th>Job</th><th>Award</th><th>+Add / -Omit</th><th>Revised Commitment</th><th>Pending Var</th><th>Invoiced</th><th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${jobs
            .map((j) => {
              const rev = j.awardCost + j.approvedAdditions - j.approvedOmissions;
              return `
                <tr>
                  <td><strong>${j.jobCode}</strong> — ${j.title}</td>
                  <td>${fmtMoney(j.awardCost)}</td>
                  <td>+${fmtMoney(j.approvedAdditions)} / -${fmtMoney(j.approvedOmissions)}</td>
                  <td><strong>${fmtMoney(rev)}</strong></td>
                  <td>${j.pendingVariationApprovedOnce ? fmtMoney(0) : fmtMoney(j.pendingVariationCost)}</td>
                  <td>${fmtMoney(j.invoicedApproved)}</td>
                  <td>
                    ${
                      !j.pendingVariationApprovedOnce && j.pendingVariationCost > 0
                        ? `<button type="button" class="btn btn-sm btn-primary" data-approve-var="${j.id}">Approve +${fmtMoney(j.pendingVariationCost)}</button>`
                        : `<span class="badge b-ok">Synced</span>`
                    }
                  </td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;
    return;
  }

  if (state.activeView === "tanker") {
    panel.innerHTML = `
      <h3 style="margin-top:0;">Tanker Readiness, Permits & PMS Handoff Control (FR19–FR30)</h3>
      <table class="table">
        <thead>
          <tr>
            <th>Job</th><th>Space / Tag</th><th>Permit Expiry</th><th>Test Status</th><th>PMS Handoff</th>
          </tr>
        </thead>
        <tbody>
          ${jobs
            .map((j) => {
              const expired = isExpired(j.permitValidUntil);
              const pmsLabel =
                j.executionStatus === "Accepted" && !j.carryoverToPMS
                  ? `<span class="badge b-ok">Eligible: Completed</span>`
                  : `<span class="badge b-warn">Held / Open Review (Not Completed)</span>`;
              return `
                <tr>
                  <td><strong>${j.jobCode}</strong> ${j.title}</td>
                  <td>${j.locationTag}</td>
                  <td>${j.permitValidUntil} ${expired ? `<span class="badge b-bad">EXPIRED</span>` : ""}</td>
                  <td>${j.testResult}</td>
                  <td>${pmsLabel}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;
    return;
  }

  // Scope or Audit view
  panel.innerHTML = `
    <h3 style="margin-top:0;">${state.activeView === "scope" ? "Scope Register & Traceability (FR01–FR06)" : "Immutable Audit & Decision Log"}</h3>
    ${
      state.activeView === "scope"
        ? `<table class="table">
            <thead><tr><th>Job</th><th>Rev</th><th>Scope State</th><th>Supply</th><th>Sources</th></tr></thead>
            <tbody>
              ${jobs
                .map(
                  (j) => `
                <tr data-select-job="${j.id}" style="cursor:pointer;">
                  <td><strong>${j.jobCode}</strong> — ${j.title}</td>
                  <td>${j.specRev}</td>
                  <td>${j.scopeStatus}</td>
                  <td>${j.supplySplit}</td>
                  <td>${(j.sources || []).join("; ")}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>`
        : `<table class="table">
            <thead><tr><th>Timestamp</th><th>Role</th><th>Event</th><th>Record / Decision</th></tr></thead>
            <tbody>
              ${state.auditLog
                .map(
                  (a) => `
                <tr>
                  <td>${a.ts}</td>
                  <td>${a.role}</td>
                  <td>${a.event}</td>
                  <td>${a.detail}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>`
    }
  `;
}

function renderInspector() {
  const insp = document.getElementById("inspectorPanel");
  const job = state.jobs.find((j) => j.id === state.selectedJobId) || state.jobs[0];
  if (!job) {
    insp.innerHTML = `<p style="color:var(--muted)">No job selected.</p>`;
    return;
  }

  const isYard = state.activeRole === "Shipyard & Contractor";
  const revisedCommitment = job.awardCost + job.approvedAdditions - job.approvedOmissions;

  insp.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span class="badge b-ok">${job.jobCode} • ${job.specRev}</span>
      <span style="font-size:0.75rem;color:var(--muted);">Role: ${state.activeRole}</span>
    </div>
    <h3 style="margin:8px 0 4px;">${job.title}</h3>
    <div style="font-size:0.78rem;color:var(--muted);">${job.locationTag} • ${job.category}</div>

    <div class="kv-list">
      <div class="kv-row"><span>Board Status</span><strong>${job.boardStatus}</strong></div>
      <div class="kv-row"><span>Execution State</span><strong>${job.executionStatus}</strong></div>
      <div class="kv-row"><span>Progress</span><strong>${job.progressPct}%</strong></div>
      <div class="kv-row"><span>Supply Split</span><strong>${job.supplySplit}</strong></div>
      ${
        !isYard
          ? `<div class="kv-row"><span>Revised Commitment</span><strong>${fmtMoney(revisedCommitment)}</strong></div>`
          : `<div class="kv-row"><span>Commercial View</span><strong>Restricted for Yard Role</strong></div>`
      }
      <div class="kv-row"><span>Test / Inspection</span><strong>${job.testResult}</strong></div>
    </div>

    ${
      job.blockerReason
        ? `<div class="badge b-bad" style="display:block;padding:8px;white-space:normal;">
             Blocker (${job.blockerOwner}): ${job.blockerReason}
           </div>`
        : ""
    }

    <div class="stack-actions">
      <button type="button" class="btn btn-sm" id="blockJobBtn">Mark Blocked (60% Held)</button>
      <button type="button" class="btn btn-sm" id="failTestBtn">Log Failed Test</button>
      <button type="button" class="btn btn-sm btn-primary" id="passAcceptBtn">Record Passed & Accepted</button>
    </div>
  `;
}

// Event delegation & controls
document.addEventListener("click", (e) => {
  const phaseBtn = e.target.closest("[data-phase]");
  if (phaseBtn) {
    state.activePhase = phaseBtn.dataset.phase;
    renderAll();
    return;
  }

  const viewBtn = e.target.closest("[data-view]");
  if (viewBtn) {
    state.activeView = viewBtn.dataset.view;
    renderAll();
    return;
  }

  const filterCard = e.target.closest("[data-filter-status]");
  if (filterCard) {
    state.statusFilter = filterCard.dataset.filterStatus || null;
    state.activeView = "board";
    renderAll();
    return;
  }

  if (e.target.id === "clearFilterBtn") {
    state.statusFilter = null;
    renderAll();
    return;
  }

  const jobCard = e.target.closest("[data-select-job]");
  if (jobCard) {
    state.selectedJobId = jobCard.dataset.selectJob;
    renderAll();
    return;
  }

  const approveVarBtn = e.target.closest("[data-approve-var]");
  if (approveVarBtn) {
    const job = state.jobs.find((j) => j.id === approveVarBtn.dataset.approveVar);
    if (job && !job.pendingVariationApprovedOnce) {
      job.approvedAdditions += job.pendingVariationCost;
      job.pendingVariationApprovedOnce = true;
      logAudit(`Idempotent approval of pending variation ${fmtMoney(job.pendingVariationCost)} on ${job.jobCode}.`);
      renderAll();
    }
    return;
  }

  const job = state.jobs.find((j) => j.id === state.selectedJobId);
  if (!job) return;

  if (e.target.id === "blockJobBtn") {
    job.boardStatus = "Blocked";
    job.blockerReason = job.blockerReason || "Awaiting material / clearance release";
    job.blockerOwner = job.blockerOwner || "Superintendent";
    logAudit(`Set ${job.jobCode} to Blocked while retaining ${job.progressPct}% progress.`);
    renderAll();
  } else if (e.target.id === "failTestBtn") {
    job.testResult = "Failed — Rework required before retest";
    job.executionStatus = "Rework";
    job.boardStatus = "In Progress";
    logAudit(`Logged failed inspection on ${job.jobCode}; routed to rework.`);
    renderAll();
  } else if (e.target.id === "passAcceptBtn") {
    job.testResult = "Passed & Signed";
    job.executionStatus = "Accepted";
    job.boardStatus = "Completed";
    job.progressPct = 100;
    job.blockerReason = "";
    logAudit(`Recorded signed acceptance & test pass on ${job.jobCode}.`);
    renderAll();
  }
});

document.getElementById("themeToggleBtn").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  renderAll();
});

document.getElementById("customerSelect").addEventListener("change", (e) => {
  state.activeCustomerId = e.target.value;
  state.activeEventId = null;
  state.statusFilter = null;
  renderAll();
});

document.getElementById("eventSelect").addEventListener("change", (e) => {
  state.activeEventId = e.target.value;
  state.statusFilter = null;
  renderAll();
});

document.getElementById("roleSelect").addEventListener("change", (e) => {
  state.activeRole = e.target.value;
  renderAll();
});

document.getElementById("seedDemoBtn").addEventListener("click", () => {
  state = defaultState();
  logAudit("Reset workspace to clean DryDock Ops demo baseline.");
  renderAll();
});

document.getElementById("exportJsonBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `drydock-ops-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById("importJsonInput").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const incoming = JSON.parse(await file.text());
    if (Array.isArray(incoming.jobs)) {
      // Idempotent merge by job ID
      const map = new Map(state.jobs.map((j) => [j.id, j]));
      incoming.jobs.forEach((j) => map.set(j.id, j));
      state.jobs = Array.from(map.values());
      logAudit(`Imported JSON snapshot (${incoming.jobs.length} jobs merged without duplicates).`);
      renderAll();
    }
  } catch {
    alert("Invalid JSON snapshot file.");
  }
  e.target.value = "";
});

const modal = document.getElementById("jobModal");
document.getElementById("newJobBtn").addEventListener("click", () => modal.showModal());
document.getElementById("closeModalBtn").addEventListener("click", () => modal.close());
document.getElementById("cancelModalBtn").addEventListener("click", () => modal.close());

document.getElementById("jobForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const ev = getActiveEvent();
  const id = "job-" + Date.now();
  const jobCode = String(fd.get("jobCode")).trim();
  state.jobs.push({
    id,
    eventId: ev.id,
    jobCode,
    specRev: "Rev 1",
    phase: fd.get("phase"),
    boardStatus: "New",
    scopeStatus: "Draft",
    awardStatus: "Proposed",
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
    pendingVariationApprovedOnce: false,
    invoicedApproved: 0,
    blockerReason: "",
    blockerOwner: "",
    blockerTargetDate: "",
    acceptanceCriteria: fd.get("acceptanceCriteria") || "Standard yard & owner inspection",
    testResult: "Pending",
    carryoverToPMS: false,
    permitValidUntil: "2026-12-31",
    sources: ["Manual Entry"]
  });
  state.selectedJobId = id;
  logAudit(`Created job ${jobCode} (${fd.get("title")}).`);
  e.target.reset();
  modal.close();
  renderAll();
});

renderAll();
