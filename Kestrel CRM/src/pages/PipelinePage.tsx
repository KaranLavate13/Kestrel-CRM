import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Columns3,
  Plus,
  Send,
  Table2,
  Trash2,
} from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useCRM } from '../context/CRMContext';
import { DEAL_STAGES, STAGE_PROBABILITIES } from '../data/seedData';
import type { Deal, DealStage, PriorityType, StatusType } from '../types/crm';
import {
  calculateQuoteTotals,
  cn,
  formatAuditValue,
  formatCurrency,
  formatShortDate,
  formatTimestamp,
  getDaysSince,
  isDealStalled,
} from '../utils/formatters';

export function PipelinePage() {
  const { id } = useParams<{ id?: string }>();
  if (id) {
    return <DealDetailView dealId={id} />;
  }
  return <PipelineBoardView />;
}

function PipelineBoardView() {
  const {
    deals,
    companies,
    contacts,
    moveDealStage,
    updateDeal,
    softDeleteEntity,
    openQuickCreate,
    role,
    activeRepName,
  } = useCRM();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusType | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityType | 'All'>('All');
  const [ownerFilter, setOwnerFilter] = useState<string>('All');
  const [stalledOnly, setStalledOnly] = useState(false);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  const uniqueOwners = useMemo(() => {
    const set = new Set<string>();
    deals.forEach((d) => {
      if (d.owner.trim()) set.add(d.owner.trim());
    });
    return Array.from(set).sort();
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((deal) => {
      if (statusFilter !== 'All' && deal.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && deal.priority !== priorityFilter) return false;
      if (ownerFilter === 'Mine' && deal.owner !== activeRepName) return false;
      if (ownerFilter !== 'All' && ownerFilter !== 'Mine' && deal.owner !== ownerFilter) {
        return false;
      }
      if (stalledOnly && !isDealStalled(deal)) return false;
      if (q) {
        const company = companies.find((c) => c.id === deal.companyId);
        const contact = contacts.find((c) => c.id === deal.contactId);
        const hay = `${deal.title} ${company?.name ?? ''} ${contact?.firstName ?? ''} ${contact?.lastName ?? ''} ${deal.owner}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    activeRepName,
    companies,
    contacts,
    deals,
    ownerFilter,
    priorityFilter,
    search,
    stalledOnly,
    statusFilter,
  ]);

  const summary = useMemo(() => {
    const totalRaw = filteredDeals.reduce((sum, d) => sum + d.value, 0);
    const totalWeighted = filteredDeals.reduce(
      (sum, d) => sum + Math.round(d.value * (d.probability / 100)),
      0
    );
    return { totalRaw, totalWeighted, count: filteredDeals.length };
  }, [filteredDeals]);

  const handleDropOnStage = (stage: DealStage) => {
    if (draggedDealId) {
      const target = deals.find((d) => d.id === draggedDealId);
      if (target && target.stage !== stage) {
        moveDealStage(draggedDealId, stage);
      }
    }
    setDraggedDealId(null);
    setDragOverStage(null);
  };

  return (
    <div className="space-y-5">
      {/* Header & Totals */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Sales Pipeline</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {summary.count} deals ·{' '}
            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
              {formatCurrency(summary.totalRaw)}
            </span>{' '}
            raw ·{' '}
            <span className="font-mono-tabular font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
              {formatCurrency(summary.totalWeighted)}
            </span>{' '}
            weighted
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center p-1 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium whitespace-nowrap cursor-pointer',
                viewMode === 'kanban'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span>Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium whitespace-nowrap cursor-pointer',
                viewMode === 'table'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openQuickCreate('deal')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Deal</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter deals by name, company, or rep…"
          className="h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs flex-1 min-w-[200px] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
        />

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusType | 'All')}
          className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
        >
          <option value="All">All Statuses</option>
          <option value="On Time">On Time</option>
          <option value="Pending">Pending</option>
          <option value="Late">Late</option>
          <option value="Done">Done</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as PriorityType | 'All')}
          className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
        >
          <option value="All">All Priorities</option>
          <option value="Critical">Critical</option>
          <option value="Average">Average</option>
          <option value="Least Priority">Least Priority</option>
        </select>

        <select
          aria-label="Filter by owner"
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
        >
          <option value="All">All Owners</option>
          {role === 'Sales Rep' && <option value="Mine">My Deals ({activeRepName})</option>}
          {uniqueOwners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setStalledOnly((prev) => !prev)}
          className={cn(
            'h-8 px-3 rounded-md border text-xs font-medium whitespace-nowrap cursor-pointer',
            stalledOnly
              ? 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#DC2626] dark:text-[#F87171]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          )}
        >
          Stalled Only
        </button>
      </div>

      {/* Kanban View */}
      {viewMode === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1">
          {DEAL_STAGES.map((stage) => {
            const stageDeals = filteredDeals.filter((d) => d.stage === stage);
            const stageRaw = stageDeals.reduce((acc, d) => acc + d.value, 0);
            const stageWeighted = stageDeals.reduce(
              (acc, d) => acc + Math.round(d.value * (d.probability / 100)),
              0
            );
            const isOver = dragOverStage === stage;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage((prev) => (prev === stage ? null : prev))}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnStage(stage);
                }}
                className={cn(
                  'w-[292px] shrink-0 rounded-lg border flex flex-col max-h-[calc(100vh-260px)]',
                  isOver
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/50'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60'
                )}
              >
                {/* Column Header */}
                <div className="px-3.5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-t-lg">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                      {stage}
                    </h2>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {stageDeals.length} · {STAGE_PROBABILITIES[stage]}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className="text-[var(--text-primary)] font-medium">
                      {formatCurrency(stageRaw)}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      Wtd {formatCurrency(stageWeighted)}
                    </span>
                  </div>
                </div>

                {/* Cards */}
                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {stageDeals.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                      Drop deal here
                    </div>
                  ) : (
                    stageDeals.map((deal) => {
                      const company = companies.find((c) => c.id === deal.companyId);
                      const stalled = isDealStalled(deal);
                      return (
                        <article
                          key={deal.id}
                          draggable
                          onDragStart={() => setDraggedDealId(deal.id)}
                          onDragEnd={() => {
                            setDraggedDealId(null);
                            setDragOverStage(null);
                          }}
                          className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)] cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/deals/${deal.id}`}
                              className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] leading-snug"
                            >
                              {deal.title}
                            </Link>
                          </div>

                          <p className="text-xs text-[var(--text-muted)] mt-1 truncate">
                            {company?.name ?? 'No company'} · {deal.owner}
                          </p>

                          <div className="mt-2.5 flex items-baseline justify-between font-mono-tabular">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {formatCurrency(deal.value)}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              Wtd {formatCurrency(Math.round(deal.value * (deal.probability / 100)))}
                            </span>
                          </div>

                          <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                            <StatusBadge status={deal.status} compact />
                            <PriorityBadge priority={deal.priority} compact />
                          </div>

                          {stalled && (
                            <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#DC2626] dark:text-[#F87171]">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>Stalled · {getDaysSince(deal.lastActivityAt)}d idle</span>
                            </p>
                          )}

                          {/* Zero-friction inline stage mover */}
                          <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                            <select
                              aria-label={`Change stage for ${deal.title}`}
                              value={deal.stage}
                              onChange={(e) => moveDealStage(deal.id, e.target.value as DealStage)}
                              className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-secondary)] max-w-[145px]"
                            >
                              {DEAL_STAGES.map((s) => (
                                <option key={s} value={s}>
                                  Move: {s}
                                </option>
                              ))}
                            </select>
                            <Link
                              to={`/deals/${deal.id}`}
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
                            >
                              <span>Open</span>
                              <ChevronRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Dense Data Table View */
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs font-medium text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Deal &amp; Account</th>
                <th className="py-2.5 px-3">Stage</th>
                <th className="py-2.5 px-3 text-right">Value</th>
                <th className="py-2.5 px-3 text-right">Weighted</th>
                <th className="py-2.5 px-3">Close Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Owner</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
              {filteredDeals.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[var(--text-muted)]">
                    No deals match the current filters.
                  </td>
                </tr>
              ) : (
                filteredDeals.map((deal) => {
                  const company = companies.find((c) => c.id === deal.companyId);
                  return (
                    <tr
                      key={deal.id}
                      className="hover:bg-[var(--bg-subtle)]/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <Link
                          to={`/deals/${deal.id}`}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {deal.title}
                        </Link>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {company?.name ?? '—'}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          aria-label={`Stage for ${deal.title}`}
                          value={deal.stage}
                          onChange={(e) => moveDealStage(deal.id, e.target.value as DealStage)}
                          className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                        >
                          {DEAL_STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-medium">
                        {formatCurrency(deal.value)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-[var(--text-secondary)]">
                        {formatCurrency(Math.round(deal.value * (deal.probability / 100)))}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-[var(--text-secondary)] whitespace-nowrap">
                        {formatShortDate(deal.expectedCloseDate)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={deal.status} compact />
                      </td>
                      <td className="py-3 px-3">
                        <select
                          aria-label={`Priority for ${deal.title}`}
                          value={deal.priority}
                          onChange={(e) =>
                            updateDeal(deal.id, { priority: e.target.value as PriorityType })
                          }
                          className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                        >
                          <option value="Critical">Critical</option>
                          <option value="Average">Average</option>
                          <option value="Least Priority">Least Priority</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-[var(--text-secondary)] whitespace-nowrap">
                        {deal.owner}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => softDeleteEntity('deal', deal.id)}
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                          title="Move to Trash"
                          aria-label={`Delete ${deal.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function DealDetailView({ dealId }: { dealId: string }) {
  const {
    deals,
    companies,
    contacts,
    quotes,
    tasks,
    auditLogs,
    updateDeal,
    moveDealStage,
    addDealNote,
    softDeleteEntity,
    rollbackAuditEntry,
  } = useCRM();

  const navigate = useNavigate();
  const deal = deals.find((d) => d.id === dealId);
  const [noteInput, setNoteInput] = useState('');

  if (!deal) {
    return (
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
        <h1 className="font-display text-lg font-semibold">Deal not found</h1>
        <p className="text-sm text-[var(--text-muted)]">
          This deal may have been moved to the Trash Bin or does not exist.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/pipeline"
            className="h-9 px-4 inline-flex items-center rounded-md bg-[var(--accent-primary)] text-white text-xs font-semibold"
          >
            Back to Pipeline
          </Link>
          <Link
            to="/audit"
            className="h-9 px-4 inline-flex items-center rounded-md border border-[var(--border-hairline)] text-xs font-medium"
          >
            Check Trash Bin
          </Link>
        </div>
      </div>
    );
  }

  const company = companies.find((c) => c.id === deal.companyId);
  const contact = contacts.find((c) => c.id === deal.contactId);
  const linkedQuotes = quotes.filter((q) => q.dealId === deal.id);
  const linkedTasks = tasks.filter((t) => t.relatedDealId === deal.id);
  const dealAudits = auditLogs.filter(
    (a) => a.entityType === 'deal' && a.entityId === deal.id
  );

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addDealNote(deal.id, noteInput);
    setNoteInput('');
  };

  return (
    <div className="space-y-6">
      {/* Top Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-0.5 h-8 w-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-2xl font-bold tracking-tight">{deal.title}</h1>
              <StatusBadge status={deal.status} />
              <PriorityBadge priority={deal.priority} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {company?.name ?? 'No company'} · Owner: {deal.owner} · Updated{' '}
              {formatTimestamp(deal.updatedAt)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            softDeleteEntity('deal', deal.id);
            navigate('/pipeline');
          }}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[#DC2626]/30 text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 text-xs font-medium whitespace-nowrap cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Move to Trash</span>
        </button>
      </div>

      {/* Stage Stepper */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <p className="text-xs font-medium text-[var(--text-muted)] mb-2.5">
          Pipeline Stage (Click any stage for instant audited update)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {DEAL_STAGES.map((stage) => {
            const active = deal.stage === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => moveDealStage(deal.id, stage)}
                className={cn(
                  'py-2 px-3 rounded-md border text-xs font-medium text-left cursor-pointer',
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                <div className="truncate">{stage}</div>
                <div className="font-mono-tabular text-[11px] opacity-75 mt-0.5">
                  {STAGE_PROBABILITIES[stage]}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Editable Fields & Notes */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold mb-4">Commercial Terms</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Deal Value (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={deal.value}
                  onChange={(e) =>
                    updateDeal(deal.id, { value: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Win Probability (%) · Weighted{' '}
                  <span className="font-mono-tabular text-[var(--text-primary)]">
                    {formatCurrency(Math.round(deal.value * (deal.probability / 100)))}
                  </span>
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={deal.probability}
                  onChange={(e) =>
                    updateDeal(deal.id, {
                      probability: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Expected Close Date
                </label>
                <input
                  type="date"
                  value={deal.expectedCloseDate}
                  onChange={(e) => updateDeal(deal.id, { expectedCloseDate: e.target.value })}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Priority
                </label>
                <select
                  value={deal.priority}
                  onChange={(e) =>
                    updateDeal(deal.id, { priority: e.target.value as PriorityType })
                  }
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="Critical">Critical</option>
                  <option value="Average">Average</option>
                  <option value="Least Priority">Least Priority</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Status
                </label>
                <select
                  value={deal.status}
                  onChange={(e) => updateDeal(deal.id, { status: e.target.value as StatusType })}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="On Time">On Time</option>
                  <option value="Pending">Pending</option>
                  <option value="Late">Late</option>
                  <option value="Done">Done</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Deal Owner
                </label>
                <input
                  type="text"
                  value={deal.owner}
                  onChange={(e) => updateDeal(deal.id, { owner: e.target.value })}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>
            </div>
          </div>

          {/* Notes Timeline */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold mb-3">Deal Notes Timeline</h2>
            <form onSubmit={handleNoteSubmit} className="flex gap-2 mb-4">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Log call summary, procurement update, or next milestone…"
                className="flex-1 h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Log Note</span>
              </button>
            </form>

            {deal.notes.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">
                No timeline notes logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {deal.notes.map((n) => (
                  <li key={n.id} className="py-3">
                    <p className="text-sm text-[var(--text-primary)]">{n.content}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      {n.author} ({n.authorRole}) · {formatTimestamp(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Linked Relationships + Field Audit Trail */}
        <div className="lg:col-span-5 space-y-5">
          {/* Linked Contact & Company */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold">Linked Account &amp; Quotes</h2>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[var(--border-hairline)]">
                <span className="text-[var(--text-muted)]">Company</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {company ? `${company.name} (${company.domain})` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--border-hairline)]">
                <span className="text-[var(--text-muted)]">Primary Stakeholder</span>
                {contact ? (
                  <Link
                    to={`/contacts/${contact.id}`}
                    className="font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    {contact.firstName} {contact.lastName}
                  </Link>
                ) : (
                  <span>—</span>
                )}
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--text-muted)]">Linked Tasks</span>
                <span className="font-mono-tabular font-medium">{linkedTasks.length}</span>
              </div>
            </div>

            {linkedQuotes.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-hairline)]">
                <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
                  Linked Quotes
                </p>
                <ul className="space-y-2">
                  {linkedQuotes.map((q) => {
                    const totals = calculateQuoteTotals(q);
                    return (
                      <li
                        key={q.id}
                        className="flex items-center justify-between text-xs py-1.5"
                      >
                        <Link
                          to="/quotes"
                          className="font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          {q.quoteNumber}
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-semibold">
                            {formatCurrency(Math.round(totals.grandTotal))}
                          </span>
                          <StatusBadge status={q.status} compact />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Field-Level Deal Changelog */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold">Field Audit History</h2>
              <Link
                to="/audit"
                className="text-xs text-[var(--accent-primary)] hover:underline"
              >
                Full Log
              </Link>
            </div>

            {dealAudits.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No field changes recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)] text-xs">
                {dealAudits.slice(0, 8).map((entry) => {
                  const canRollback =
                    (entry.action === 'update' || entry.action === 'sync') &&
                    entry.field &&
                    entry.field !== 'note' &&
                    !entry.reverted;
                  return (
                    <li key={entry.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[var(--text-primary)] font-medium">
                          {entry.action === 'create'
                            ? 'Created deal'
                            : entry.action === 'rollback'
                              ? `Rolled back ${entry.field}`
                              : `${entry.action === 'sync' ? 'Quote sync' : 'Changed'} ${entry.field}`}
                        </p>
                        {entry.field && entry.field !== 'note' && (
                          <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)] mt-0.5">
                            {formatAuditValue(entry.previousValue)} → {formatAuditValue(entry.newValue)}
                          </p>
                        )}
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {entry.actorName} · {formatTimestamp(entry.timestamp)}
                        </p>
                      </div>
                      {canRollback && (
                        <button
                          type="button"
                          onClick={() => rollbackAuditEntry(entry.id)}
                          className="h-7 px-2 rounded border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-soft)] shrink-0 cursor-pointer"
                        >
                          Undo
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
