import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CopyPlus,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useCRM } from '../context/CRMContext';
import { createSeedData, DEAL_STAGES, STAGE_PROBABILITIES } from '../data/seedData';
import type { CRMDataSnapshot, DealStage } from '../types/crm';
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

type DemoSection = 'overview' | 'pipeline' | 'contacts' | 'tasks' | 'audit';

export function DemoPage() {
  const { theme, loadDemoDataIntoWorkspace } = useCRM();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  // Completely isolated local sandbox state — never modifies the user's real CRM data
  const [sandbox, setSandbox] = useState<CRMDataSnapshot>(() => createSeedData());
  const [section, setSection] = useState<DemoSection>('overview');
  const [confirmCopy, setConfirmCopy] = useState(false);

  const metrics = useMemo(() => {
    const openDeals = sandbox.deals.filter(
      (d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost'
    );
    const wonDeals = sandbox.deals.filter((d) => d.stage === 'Closed Won');
    const lostDeals = sandbox.deals.filter((d) => d.stage === 'Closed Lost');
    const openPipeline = openDeals.reduce((sum, d) => sum + d.value, 0);
    const weightedForecast = openDeals.reduce(
      (sum, d) => sum + Math.round(d.value * (d.probability / 100)),
      0
    );
    const decided = wonDeals.length + lostDeals.length;
    const winRate = decided > 0 ? Math.round((wonDeals.length / decided) * 100) : 0;
    const stalled = openDeals.filter(isDealStalled);
    return { openPipeline, weightedForecast, winRate, stalled, openCount: openDeals.length };
  }, [sandbox.deals]);

  const stageChartData = useMemo(() => {
    return DEAL_STAGES.filter((s) => s !== 'Closed Lost').map((stage) => {
      const stageDeals = sandbox.deals.filter((d) => d.stage === stage);
      return {
        stage: stage === 'Closed Won' ? 'Won' : stage,
        Raw: stageDeals.reduce((acc, d) => acc + d.value, 0),
        Weighted: stageDeals.reduce(
          (acc, d) => acc + Math.round(d.value * (d.probability / 100)),
          0
        ),
      };
    });
  }, [sandbox.deals]);

  // Interactive sandbox handlers (local-only)
  const handleDemoMoveStage = (dealId: string, nextStage: DealStage) => {
    const now = new Date().toISOString();
    setSandbox((prev) => {
      const target = prev.deals.find((d) => d.id === dealId);
      if (!target || target.stage === nextStage) return prev;
      const nextProb = STAGE_PROBABILITIES[nextStage];
      const nextStatus =
        nextStage === 'Closed Won' || nextStage === 'Closed Lost' ? 'Done' : target.status;

      return {
        ...prev,
        deals: prev.deals.map((d) =>
          d.id === dealId
            ? {
                ...d,
                stage: nextStage,
                probability: nextProb,
                status: nextStatus,
                lastActivityAt: now,
                updatedAt: now,
              }
            : d
        ),
        auditLogs: [
          {
            id: `demo-aud-${Date.now()}`,
            entityType: 'deal',
            entityId: dealId,
            entityName: target.title,
            action: 'update',
            field: 'stage',
            previousValue: target.stage,
            newValue: nextStage,
            actorRole: 'Admin',
            actorName: 'Demo User',
            timestamp: now,
          },
          ...prev.auditLogs,
        ],
      };
    });
  };

  const handleDemoToggleTask = (taskId: string) => {
    setSandbox((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status: t.status === 'Done' ? 'On Time' : 'Done' } : t
      ),
    }));
  };

  const handleDemoAcceptQuote = (quoteId: string) => {
    const now = new Date().toISOString();
    setSandbox((prev) => {
      const quote = prev.quotes.find((q) => q.id === quoteId);
      if (!quote) return prev;
      const newVal = Math.round(calculateQuoteTotals(quote).grandTotal);
      const deal = prev.deals.find((d) => d.id === quote.dealId);
      return {
        ...prev,
        quotes: prev.quotes.map((q) =>
          q.id === quoteId ? { ...q, status: 'Done', syncedToDealAt: now } : q
        ),
        deals: deal
          ? prev.deals.map((d) => (d.id === deal.id ? { ...d, value: newVal, updatedAt: now } : d))
          : prev.deals,
        auditLogs: deal
          ? [
              {
                id: `demo-sync-${Date.now()}`,
                entityType: 'deal',
                entityId: deal.id,
                entityName: deal.title,
                action: 'sync',
                field: 'value',
                previousValue: deal.value,
                newValue: newVal,
                actorRole: 'Admin',
                actorName: 'Demo User',
                timestamp: now,
              },
              ...prev.auditLogs,
            ]
          : prev.auditLogs,
      };
    });
  };

  const handleDemoRollback = (auditId: string) => {
    const now = new Date().toISOString();
    setSandbox((prev) => {
      const entry = prev.auditLogs.find((a) => a.id === auditId);
      if (!entry || !entry.field || entry.reverted || entry.entityType !== 'deal') return prev;
      const target = prev.deals.find((d) => d.id === entry.entityId);
      if (!target) return prev;
      const field = entry.field;
      const currentVal = (target as unknown as Record<string, unknown>)[field];
      const nextDeals = prev.deals.map((d) => {
        if (d.id !== entry.entityId) return d;
        const patched = { ...d, [field]: entry.previousValue, updatedAt: now };
        if (field === 'stage' && typeof entry.previousValue === 'string') {
          patched.probability =
            STAGE_PROBABILITIES[entry.previousValue as DealStage] ?? d.probability;
        }
        return patched;
      });
      return {
        ...prev,
        deals: nextDeals,
        auditLogs: [
          {
            id: `demo-rb-${Date.now()}`,
            entityType: 'deal',
            entityId: entry.entityId,
            entityName: entry.entityName,
            action: 'rollback',
            field,
            previousValue: currentVal,
            newValue: entry.previousValue,
            actorRole: 'Admin',
            actorName: 'Demo User',
            timestamp: now,
          },
          ...prev.auditLogs.map((a) => (a.id === auditId ? { ...a, reverted: true } : a)),
        ],
      };
    });
  };

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#232D42' : '#E2E7EE';
  const tooltipStyle = {
    backgroundColor: isDark ? '#121826' : '#FFFFFF',
    borderColor: isDark ? '#33415C' : '#CBD3DF',
    borderRadius: '6px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  return (
    <div className="space-y-6">
      {/* Sandbox Banner */}
      <div className="rounded-lg border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Interactive Demo Sandbox
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-2xl">
            This page contains a small set of fictional B2B records so you can test weighted
            forecasting, stage moves, quote-to-deal sync, and field rollback safely. Your live CRM
            workspace remains completely separate and clean.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setSandbox(createSeedData())}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Sandbox</span>
          </button>

          {confirmCopy ? (
            <div className="inline-flex items-center gap-2 bg-[var(--bg-surface)] px-3 py-1.5 rounded-md border border-[var(--border-strong)]">
              <span className="text-xs font-medium">Load into live CRM?</span>
              <button
                type="button"
                onClick={() => {
                  loadDemoDataIntoWorkspace();
                  setConfirmCopy(false);
                  navigate('/dashboard');
                }}
                className="h-7 px-2.5 rounded bg-[var(--accent-primary)] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmCopy(false)}
                className="h-7 px-2 rounded border border-[var(--border-hairline)] text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmCopy(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              <CopyPlus className="h-3.5 w-3.5" />
              <span>Copy Sample Data to Live CRM</span>
            </button>
          )}
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center flex-wrap gap-1 p-1 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          {(
            [
              ['overview', 'Overview & Chart'],
              ['pipeline', `Pipeline (${sandbox.deals.length})`],
              ['contacts', `Contacts & Quotes`],
              ['tasks', `Tasks (${sandbox.tasks.length})`],
              ['audit', `Audit Rollback (${sandbox.auditLogs.length})`],
            ] as Array<[DemoSection, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={cn(
                'px-3 py-1.5 rounded-[5px] text-xs font-medium whitespace-nowrap cursor-pointer',
                section === key
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          <span>Return to My Live Workspace</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Section: Overview */}
      {section === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Demo Active Pipeline</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold">
                {formatCurrency(metrics.openPipeline)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {metrics.openCount} sample open deals
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Weighted Forecast</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                {formatCurrency(metrics.weightedForecast)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Updates live when you move deals
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Sample Win Rate</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#059669] dark:text-[#34D399]">
                {metrics.winRate}%
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Closed won vs. closed lost
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Stalled Deals</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#DC2626] dark:text-[#F87171]">
                {metrics.stalled.length}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Flagged after 7+ idle days
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-display text-base font-semibold mb-1">
                Sample Raw vs. Weighted Pipeline
              </h2>
              <p className="text-xs text-[var(--text-muted)] mb-4">
                Try moving a deal in the Pipeline tab and come back to see these bars shift live.
              </p>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="stage"
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => formatCurrency(v, true)}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: unknown) => formatCurrency(Number(value) || 0)}
                    />
                    <Bar dataKey="Raw" fill={isDark ? '#475569' : '#CBD5E1'} radius={[3, 3, 0, 0]} />
                    <Bar
                      dataKey="Weighted"
                      fill={isDark ? '#3B82F6' : '#2563EB'}
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" />
                <h2 className="font-display text-base font-semibold">Sample Stalled Alerts</h2>
              </div>
              <ul className="divide-y divide-[var(--border-hairline)]">
                {metrics.stalled.map((deal) => (
                  <li key={deal.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{deal.title}</p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {deal.stage} · {getDaysSince(deal.lastActivityAt)}d inactive
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-sm font-semibold">
                        {formatCurrency(deal.value)}
                      </p>
                      <StatusBadge status={deal.status} compact className="mt-1" />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Section: Interactive Pipeline */}
      {section === 'pipeline' && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs font-medium text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Sample Deal</th>
                <th className="py-2.5 px-3">Move Stage (Live Demo)</th>
                <th className="py-2.5 px-3 text-right">Value</th>
                <th className="py-2.5 px-3 text-right">Weighted</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
              {sandbox.deals.map((deal) => {
                const company = sandbox.companies.find((c) => c.id === deal.companyId);
                return (
                  <tr key={deal.id} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[var(--text-primary)]">{deal.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {company?.name} · {deal.owner}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Demo stage for ${deal.title}`}
                        value={deal.stage}
                        onChange={(e) => handleDemoMoveStage(deal.id, e.target.value as DealStage)}
                        className="h-8 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                      >
                        {DEAL_STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s} ({STAGE_PROBABILITIES[s]}%)
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-semibold">
                      {formatCurrency(deal.value)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[var(--text-secondary)]">
                      {formatCurrency(Math.round(deal.value * (deal.probability / 100)))}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={deal.status} compact />
                    </td>
                    <td className="py-3 px-3">
                      <PriorityBadge priority={deal.priority} compact />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Section: Contacts & Quotes */}
      {section === 'contacts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-base font-semibold">
                Sample Contacts ({sandbox.contacts.length})
              </h2>
            </div>
            <ul className="divide-y divide-[var(--border-hairline)] text-xs">
              {sandbox.contacts.map((c) => {
                const comp = sandbox.companies.find((co) => co.id === c.companyId);
                return (
                  <li key={c.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {c.firstName} {c.lastName}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {c.title} · {comp?.name}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {c.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={c.status} compact />
                      <PriorityBadge priority={c.priority} compact />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="lg:col-span-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-base font-semibold">
                Sample Quotes &amp; Auto-Sync ({sandbox.quotes.length})
              </h2>
            </div>
            <ul className="divide-y divide-[var(--border-hairline)] text-xs">
              {sandbox.quotes.map((q) => {
                const total = Math.round(calculateQuoteTotals(q).grandTotal);
                const deal = sandbox.deals.find((d) => d.id === q.dealId);
                return (
                  <li key={q.id} className="px-5 py-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular font-semibold text-[var(--accent-primary)] mr-2">
                          {q.quoteNumber}
                        </span>
                        <span className="font-semibold">{q.title}</span>
                      </div>
                      <span className="font-mono-tabular text-sm font-semibold">
                        {formatCurrency(total)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Linked Deal: {deal?.title ?? '—'} ({formatCurrency(deal?.value ?? 0)})
                      </span>
                      {q.status === 'Done' ? (
                        <StatusBadge status="Done" compact />
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDemoAcceptQuote(q.id)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Accept &amp; Sync</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Section: Tasks */}
      {section === 'tasks' && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <ul className="divide-y divide-[var(--border-hairline)]">
            {sandbox.tasks.map((task) => {
              const isDone = task.status === 'Done';
              return (
                <li
                  key={task.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/40"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleDemoToggleTask(task.id)}
                      className={cn(
                        'mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 cursor-pointer',
                        isDone
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'border-[var(--border-strong)] text-transparent hover:border-[#059669] hover:text-[#059669]'
                      )}
                      aria-label={`Toggle ${task.title}`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-sm font-medium',
                          isDone && 'line-through text-[var(--text-muted)]'
                        )}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        Due <span className="font-mono-tabular">{formatShortDate(task.dueDate)}</span>{' '}
                        · {task.owner}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={task.status} compact />
                    <PriorityBadge priority={task.priority} compact />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Section: Audit Rollback */}
      {section === 'audit' && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px] text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-3">Sample Record</th>
                <th className="py-2.5 px-3">Field Diff</th>
                <th className="py-2.5 px-4 text-right">Demo Rollback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {sandbox.auditLogs.map((entry) => {
                const canRollback =
                  (entry.action === 'update' || entry.action === 'sync') &&
                  entry.entityType === 'deal' &&
                  Boolean(entry.field) &&
                  !entry.reverted;
                return (
                  <tr key={entry.id}>
                    <td className="py-3 px-4 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                      {formatTimestamp(entry.timestamp)}
                    </td>
                    <td className="py-3 px-3 font-semibold">{entry.entityName}</td>
                    <td className="py-3 px-3 font-mono-tabular text-[var(--text-secondary)]">
                      {entry.field}: {formatAuditValue(entry.previousValue)} →{' '}
                      <span className="text-[var(--text-primary)] font-medium">
                        {formatAuditValue(entry.newValue)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canRollback ? (
                        <button
                          type="button"
                          onClick={() => handleDemoRollback(entry.id)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-[var(--border-hairline)] text-[var(--accent-primary)] hover:bg-[var(--accent-soft)] font-medium cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Rollback</span>
                        </button>
                      ) : entry.reverted ? (
                        <span className="text-[var(--text-muted)]">Rolled back</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
