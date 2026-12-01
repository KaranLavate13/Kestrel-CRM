import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Papa from 'papaparse';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Presentation,
  RotateCcw,
  Shield,
  Upload,
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import type { CRMDataSnapshot, DealStage, PriorityType, StatusType } from '../types/crm';
import { getTodayDateString } from '../utils/formatters';

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function SettingsPage() {
  const {
    companies,
    contacts,
    deals,
    tasks,
    quotes,
    auditLogs,
    trash,
    role,
    storageStatus,
    getSnapshot,
    importSnapshot,
    bulkImportContacts,
    bulkImportDeals,
    clearWorkspaceData,
    showToast,
  } = useCRM();

  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvContactsInputRef = useRef<HTMLInputElement>(null);
  const csvDealsInputRef = useRef<HTMLInputElement>(null);

  const [pendingJsonSnap, setPendingJsonSnap] = useState<CRMDataSnapshot | null>(null);
  const [pendingCsvContacts, setPendingCsvContacts] = useState<
    Array<{
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      title?: string;
      companyName?: string;
      owner?: string;
      priority?: PriorityType;
      status?: StatusType;
    }>
  >([]);
  const [skipDuplicateContacts, setSkipDuplicateContacts] = useState(true);
  const [pendingCsvDeals, setPendingCsvDeals] = useState<
    Array<{
      title: string;
      value: number;
      stage?: DealStage;
      expectedCloseDate?: string;
      owner?: string;
      priority?: PriorityType;
      status?: StatusType;
      companyName?: string;
    }>
  >([]);
  const [confirmReset, setConfirmReset] = useState(false);

  const todayStamp = getTodayDateString();

  // JSON Backup Export
  const handleExportJson = () => {
    const snap = getSnapshot();
    downloadFile(
      JSON.stringify(snap, null, 2),
      `kestrel-crm-backup-${todayStamp}.json`,
      'application/json'
    );
    showToast('Exported complete JSON workspace backup', 'success');
  };

  // JSON Backup Dry-Run Load
  const handleJsonFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CRMDataSnapshot;
        if (!parsed || !Array.isArray(parsed.deals) || !Array.isArray(parsed.contacts)) {
          showToast('Invalid Kestrel JSON snapshot format', 'warning');
          return;
        }
        setPendingJsonSnap(parsed);
      } catch {
        showToast('Could not parse JSON file', 'warning');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Clean RFC-4180 CSV Exports via PapaParse
  const handleExportContactsCsv = () => {
    const rows = contacts.map((c) => {
      const comp = companies.find((co) => co.id === c.companyId);
      return {
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email,
        phone: c.phone,
        title: c.title,
        companyName: comp?.name ?? '',
        companyDomain: comp?.domain ?? '',
        status: c.status,
        priority: c.priority,
        owner: c.owner,
      };
    });
    const csv = Papa.unparse(rows);
    downloadFile(csv, `kestrel-contacts-${todayStamp}.csv`, 'text/csv;charset=utf-8;');
    showToast(`Exported ${rows.length} contacts to clean CSV`, 'success');
  };

  const handleExportDealsCsv = () => {
    const rows = deals.map((d) => {
      const comp = companies.find((co) => co.id === d.companyId);
      return {
        title: d.title,
        companyName: comp?.name ?? '',
        stage: d.stage,
        value: d.value,
        probability: d.probability,
        weightedValue: Math.round(d.value * (d.probability / 100)),
        expectedCloseDate: d.expectedCloseDate,
        status: d.status,
        priority: d.priority,
        owner: d.owner,
      };
    });
    const csv = Papa.unparse(rows);
    downloadFile(csv, `kestrel-deals-${todayStamp}.csv`, 'text/csv;charset=utf-8;');
    showToast(`Exported ${rows.length} deals to clean CSV`, 'success');
  };

  const handleExportTasksCsv = () => {
    const rows = tasks.map((t) => ({
      title: t.title,
      description: t.description,
      dueDate: t.dueDate,
      status: t.status,
      priority: t.priority,
      owner: t.owner,
    }));
    const csv = Papa.unparse(rows);
    downloadFile(csv, `kestrel-tasks-${todayStamp}.csv`, 'text/csv;charset=utf-8;');
    showToast(`Exported ${rows.length} tasks to clean CSV`, 'success');
  };

  // CSV Import Dry-Run Parsing via PapaParse
  const handleCsvContactsUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        const mapped = result.data
          .map((row) => ({
            firstName: row.firstName || row['First Name'] || row.first_name || '',
            lastName: row.lastName || row['Last Name'] || row.last_name || '',
            email: row.email || row.Email || '',
            phone: row.phone || row.Phone || '',
            title: row.title || row.Title || '',
            companyName: row.companyName || row.Company || row.company || '',
            owner: row.owner || row.Owner || '',
            priority: (row.priority as PriorityType) || 'Average',
            status: (row.status as StatusType) || 'On Time',
          }))
          .filter((r) => r.firstName && r.email);

        if (mapped.length === 0) {
          showToast('No valid rows found (expected firstName and email columns)', 'warning');
          return;
        }
        setPendingCsvContacts(mapped);
      },
      error: () => {
        showToast('Failed to parse contacts CSV', 'warning');
      },
    });
    e.target.value = '';
  };

  const handleCsvDealsUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        const mapped = result.data
          .map((row) => ({
            title: row.title || row.Title || row['Deal Name'] || '',
            value: Number(String(row.value || row.Value || '0').replace(/[^0-9.-]/g, '')) || 0,
            stage: (row.stage || row.Stage) as DealStage | undefined,
            expectedCloseDate: row.expectedCloseDate || row['Close Date'] || undefined,
            owner: row.owner || row.Owner || '',
            companyName: row.companyName || row.Company || '',
            priority: (row.priority as PriorityType) || 'Average',
            status: (row.status as StatusType) || 'On Time',
          }))
          .filter((r) => r.title);

        if (mapped.length === 0) {
          showToast('No valid deal rows found (expected title and value columns)', 'warning');
          return;
        }
        setPendingCsvDeals(mapped);
      },
      error: () => {
        showToast('Failed to parse deals CSV', 'warning');
      },
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Data Portability &amp; Workspace Settings
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          100% local-first zero-cost storage with instant JSON snapshots, clean CSV exports, dry-run
          imports, and RBAC governance
        </p>
      </div>

      {/* Storage Overview Strip */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="h-5 w-5 text-[var(--accent-primary)] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold">
                Local-First Storage Engine ({storageStatus})
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                All records auto-save directly inside your browser with zero external server fees or
                API paywalls.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono-tabular text-[var(--text-secondary)] flex-wrap">
            <span>{deals.length} Deals</span>
            <span>·</span>
            <span>{contacts.length} Contacts</span>
            <span>·</span>
            <span>{companies.length} Companies</span>
            <span>·</span>
            <span>{tasks.length} Tasks</span>
            <span>·</span>
            <span>{quotes.length} Quotes</span>
            <span>·</span>
            <span>{auditLogs.length} Audits</span>
            <span>·</span>
            <span>{trash.length} Trash</span>
          </div>
        </div>
      </section>

      {/* JSON Snapshot & Clean CSV Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* JSON Backup Export / Import */}
        <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold">Full JSON Snapshot Backup</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Export or restore the entire workspace—including Companies, Contacts, Deals, Quotes,
              Audit Logs, and Trash Bin—with a dry-run preview before applying.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON Backup</span>
            </button>

            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import JSON Snapshot</span>
            </button>
          </div>

          {/* Dry-Run Preview for JSON Import */}
          {pendingJsonSnap && (
            <div className="p-4 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] space-y-3 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                Dry-Run Preview — Ready to restore snapshot
              </p>
              <p className="font-mono-tabular text-[var(--text-secondary)]">
                {pendingJsonSnap.deals.length} deals · {pendingJsonSnap.contacts.length} contacts ·{' '}
                {pendingJsonSnap.companies.length} companies · {pendingJsonSnap.tasks.length} tasks
                · {pendingJsonSnap.quotes.length} quotes
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    importSnapshot(pendingJsonSnap);
                    setPendingJsonSnap(null);
                  }}
                  className="h-8 px-3 rounded-md bg-[var(--accent-primary)] text-white text-xs font-semibold cursor-pointer"
                >
                  Apply Snapshot
                </button>
                <button
                  type="button"
                  onClick={() => setPendingJsonSnap(null)}
                  className="h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Clean CSV Export & Import via PapaParse */}
        <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="h-4 w-4 text-[var(--accent-primary)] mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold">
                Clean CSV Export &amp; Import
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                RFC-4180 compliant exports with ISO dates and pre-computed weighted values—no
                corrupted quotes or broken spreadsheets.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
                Instant Exports
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportContactsCsv}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Contacts CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportDealsCsv}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Deals CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTasksCsv}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tasks CSV</span>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
                Dry-Run CSV Imports
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={csvContactsInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvContactsUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvContactsInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import Contacts CSV</span>
                </button>

                <input
                  ref={csvDealsInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvDealsUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvDealsInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import Deals CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* Contacts CSV Dry-Run Preview */}
          {pendingCsvContacts.length > 0 && (
            <div className="p-3.5 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] space-y-2.5 text-xs">
              <p className="font-semibold">
                Dry-Run: {pendingCsvContacts.length} contacts parsed from CSV
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicateContacts}
                  onChange={(e) => setSkipDuplicateContacts(e.target.checked)}
                />
                <span>Skip rows whose email already exists</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    bulkImportContacts(pendingCsvContacts, skipDuplicateContacts);
                    setPendingCsvContacts([]);
                  }}
                  className="h-8 px-3 rounded bg-[var(--accent-primary)] text-white font-semibold cursor-pointer"
                >
                  Commit Import
                </button>
                <button
                  type="button"
                  onClick={() => setPendingCsvContacts([])}
                  className="h-8 px-3 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Deals CSV Dry-Run Preview */}
          {pendingCsvDeals.length > 0 && (
            <div className="p-3.5 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] space-y-2.5 text-xs">
              <p className="font-semibold">
                Dry-Run: {pendingCsvDeals.length} deals parsed from CSV
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    bulkImportDeals(pendingCsvDeals);
                    setPendingCsvDeals([]);
                  }}
                  className="h-8 px-3 rounded bg-[var(--accent-primary)] text-white font-semibold cursor-pointer"
                >
                  Commit Import
                </button>
                <button
                  type="button"
                  onClick={() => setPendingCsvDeals([])}
                  className="h-8 px-3 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Role-Based Access Governance Matrix */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="font-display text-base font-semibold">
            Role Access &amp; Field Masking Matrix (Active: {role})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="py-2 pr-4">Capability</th>
                <th className="py-2 px-3">Admin</th>
                <th className="py-2 px-3">Sales Manager</th>
                <th className="py-2 px-3">Sales Rep</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">
                  Pipeline, Quotes &amp; Follow-up Editing
                </td>
                <td className="py-2.5 px-3 text-[#059669] dark:text-[#34D399]">Full Access</td>
                <td className="py-2.5 px-3 text-[#059669] dark:text-[#34D399]">Full Access</td>
                <td className="py-2.5 px-3 text-[#059669] dark:text-[#34D399]">Full Access</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">
                  Unmasked Email &amp; Phone for Other Reps&apos; Contacts
                </td>
                <td className="py-2.5 px-3">
                  <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#34D399]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Visible
                  </span>
                </td>
                <td className="py-2.5 px-3">
                  <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#34D399]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Visible
                  </span>
                </td>
                <td className="py-2.5 px-3 text-[#D97706] dark:text-[#FBBF24]">
                  Masked (Own leads visible)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">
                  Audit Changelog Rollback &amp; Trash Restore
                </td>
                <td className="py-2.5 px-3">Allowed</td>
                <td className="py-2.5 px-3">Allowed</td>
                <td className="py-2.5 px-3">Allowed</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">
                  Permanent Trash Purge &amp; Workspace Demo Reset
                </td>
                <td className="py-2.5 px-3 text-[#059669] dark:text-[#34D399]">Allowed</td>
                <td className="py-2.5 px-3 text-[var(--text-muted)]">Restricted</td>
                <td className="py-2.5 px-3 text-[var(--text-muted)]">Restricted</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Demo Sandbox Link & Clear Workspace Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Presentation className="h-5 w-5 text-[var(--accent-primary)] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold">Interactive Demo Sandbox</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Explore Kestrel CRM with a small set of fictional B2B records without adding sample
                data to your live workspace.
              </p>
            </div>
          </div>
          <Link
            to="/demo"
            className="inline-flex items-center justify-center h-9 px-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Open Demo Page
          </Link>
        </section>

        <section className="rounded-lg border border-[#DC2626]/30 bg-[var(--bg-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#DC2626] dark:text-[#F87171] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold">Clear Workspace Data</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Removes all records from local storage and leaves your workspace completely empty.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {role !== 'Admin' ? (
              <span className="text-xs text-[var(--text-muted)]">
                Switch to Admin role to clear workspace
              </span>
            ) : confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearWorkspaceData();
                    setConfirmReset(false);
                  }}
                  className="h-9 px-3.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-9 px-3.5 rounded-md border border-[var(--border-hairline)] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[#DC2626]/40 text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Workspace</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
