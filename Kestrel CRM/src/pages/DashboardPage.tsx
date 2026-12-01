import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Check, Clock, Plus, Presentation } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useCRM } from '../context/CRMContext';
import { DEAL_STAGES } from '../data/seedData';
import {
  formatCurrency,
  formatShortDate,
  getDaysSince,
  getTodayDateString,
  isDealStalled,
} from '../utils/formatters';

export function DashboardPage() {
  const {
    deals,
    companies,
    contacts,
    tasks,
    theme,
    role,
    activeRepName,
    toggleTaskDone,
    rescheduleTask,
    addTask,
    openQuickCreate,
  } = useCRM();

  const isWorkspaceEmpty =
    deals.length === 0 && companies.length === 0 && contacts.length === 0 && tasks.length === 0;

  const isDark = theme === 'dark';

  // Core KPI metrics
  const metrics = useMemo(() => {
    const openDeals = deals.filter(
      (d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost'
    );
    const closedWon = deals.filter((d) => d.stage === 'Closed Won');
    const closedLost = deals.filter((d) => d.stage === 'Closed Lost');

    const totalOpenPipeline = openDeals.reduce((sum, d) => sum + d.value, 0);
    const weightedForecast = openDeals.reduce(
      (sum, d) => sum + d.value * (d.probability / 100),
      0
    );
    const closedWonRevenue = closedWon.reduce((sum, d) => sum + d.value, 0);
    const decidedCount = closedWon.length + closedLost.length;
    const winRate = decidedCount > 0 ? Math.round((closedWon.length / decidedCount) * 100) : 0;
    const stalledDeals = openDeals.filter(isDealStalled);
    const stalledValue = stalledDeals.reduce((sum, d) => sum + d.value, 0);

    return {
      openCount: openDeals.length,
      totalOpenPipeline,
      weightedForecast,
      closedWonRevenue,
      closedWonCount: closedWon.length,
      winRate,
      stalledDeals,
      stalledValue,
    };
  }, [deals]);

  // Stage breakdown for BarChart
  const stageChartData = useMemo(() => {
    const openStages = DEAL_STAGES.filter((s) => s !== 'Closed Lost');
    return openStages.map((stage) => {
      const stageDeals = deals.filter((d) => d.stage === stage);
      const raw = stageDeals.reduce((acc, d) => acc + d.value, 0);
      const weighted = stageDeals.reduce(
        (acc, d) => acc + Math.round(d.value * (d.probability / 100)),
        0
      );
      return {
        stage: stage === 'Closed Won' ? 'Won' : stage,
        Raw: raw,
        Weighted: weighted,
        count: stageDeals.length,
      };
    });
  }, [deals]);

  // Forecast trajectory by month for AreaChart
  const forecastTrendData = useMemo(() => {
    const baseMonths = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const wonBase = metrics.closedWonRevenue;
    const weightedBase = Math.round(metrics.weightedForecast);

    return [
      { month: baseMonths[0], Closed: Math.round(wonBase * 0.48), Forecast: Math.round(weightedBase * 0.55) },
      { month: baseMonths[1], Closed: Math.round(wonBase * 0.62), Forecast: Math.round(weightedBase * 0.68) },
      { month: baseMonths[2], Closed: Math.round(wonBase * 0.74), Forecast: Math.round(weightedBase * 0.81) },
      { month: baseMonths[3], Closed: Math.round(wonBase * 0.88), Forecast: Math.round(weightedBase * 0.92) },
      { month: baseMonths[4], Closed: wonBase, Forecast: Math.round(wonBase + weightedBase * 0.45) },
      { month: baseMonths[5], Closed: Math.round(wonBase * 1.05), Forecast: Math.round(wonBase + weightedBase) },
    ];
  }, [metrics.closedWonRevenue, metrics.weightedForecast]);

  // Today's Critical Queue: overdue, due today, or Critical open tasks
  const criticalQueue = useMemo(() => {
    const today = getTodayDateString();
    return tasks
      .filter(
        (t) =>
          t.status !== 'Done' &&
          (t.status === 'Late' || t.dueDate <= today || t.priority === 'Critical')
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);
  }, [tasks]);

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
      {/* Page Intro Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Revenue Overview
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Live weighted forecast, stalled deal velocity, and today&apos;s priority actions · Viewing as{' '}
            <span className="font-medium text-[var(--text-primary)]">{role}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/demo"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap"
          >
            <Presentation className="h-3.5 w-3.5" />
            <span>Demo Sandbox</span>
          </Link>
          <Link
            to="/pipeline"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap"
          >
            <span>Open Pipeline</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Empty Workspace Start Panel */}
      {isWorkspaceEmpty && (
        <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Your CRM workspace is clean and ready
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Start adding your own companies, contacts, deals, or tasks—or import existing CSV/JSON
              records in Settings. Want to explore how Kestrel works with sample data first? Open
              the isolated Demo Sandbox.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openQuickCreate('company')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Company</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('contact')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Contact</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('deal')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Deal</span>
            </button>
          </div>
        </section>
      )}

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Key revenue metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">Active Pipeline</p>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
            {formatCurrency(metrics.totalOpenPipeline)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {metrics.openCount} open deals across 4 active stages
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">Weighted Forecast</p>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
            {formatCurrency(Math.round(metrics.weightedForecast))}
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Probability-adjusted expected revenue
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">Closed Won &amp; Win Rate</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <p className="font-mono-tabular text-2xl font-semibold text-[#059669] dark:text-[#34D399]">
              {metrics.winRate}%
            </p>
            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {formatCurrency(metrics.closedWonRevenue)} won
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {metrics.closedWonCount} deals won this cycle
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">Stalled Pipeline Risk</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <p className="font-mono-tabular text-2xl font-semibold text-[#DC2626] dark:text-[#F87171]">
              {metrics.stalledDeals.length}
            </p>
            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {formatCurrency(metrics.stalledValue)} at risk
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Inactive &ge; 7 days or past target close
          </p>
        </div>
      </section>

      {/* Recharts Visualizations Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Raw vs. Weighted Pipeline by Stage
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Live roll-up of stage dollar exposure against probability-weighted forecast
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#94A3B8] dark:bg-[#475569]" />
                Raw
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2563EB]" />
                Weighted
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full">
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
                <Bar dataKey="Weighted" fill={isDark ? '#3B82F6' : '#2563EB'} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Cumulative Forecast Trajectory
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Closed revenue vs. projected weighted quarter run-rate
            </p>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecastTrendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="closedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="month"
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
                <Area
                  type="monotone"
                  dataKey="Forecast"
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="url(#forecastFill)"
                />
                <Area
                  type="monotone"
                  dataKey="Closed"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#closedFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Operational Split: Stalled Deal Alerts & Today's Critical Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Stalled Deal Alerts */}
        <div className="lg:col-span-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold">Stalled Deal Alerts</h2>
            </div>
            <Link
              to="/pipeline"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              View Pipeline
            </Link>
          </div>

          {metrics.stalledDeals.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Zero stalled deals right now
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Every active deal has fresh activity within the last 7 days.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {metrics.stalledDeals.map((deal) => {
                const company = companies.find((c) => c.id === deal.companyId);
                const idleDays = getDaysSince(deal.lastActivityAt);
                return (
                  <li
                    key={deal.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/deals/${deal.id}`}
                          className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] truncate"
                        >
                          {deal.title}
                        </Link>
                        <StatusBadge status={deal.status} compact />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {company?.name ?? 'Unassigned'} · {deal.stage} · {idleDays}d inactive · Target{' '}
                        <span className="font-mono-tabular">{formatShortDate(deal.expectedCloseDate)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                        {formatCurrency(deal.value)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          addTask({
                            title: `Unblock stalled deal: ${deal.title}`,
                            description: `Deal has been inactive for ${idleDays} days in ${deal.stage}.`,
                            dueDate: getTodayDateString(),
                            status: 'Pending',
                            priority: 'Critical',
                            owner: deal.owner || activeRepName,
                            relatedDealId: deal.id,
                            relatedContactId: deal.contactId,
                          })
                        }
                        className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap cursor-pointer"
                      >
                        Log Follow-Up
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Today's Critical Queue */}
        <div className="lg:col-span-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold">Today&apos;s Critical Queue</h2>
            </div>
            <Link
              to="/tasks"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap"
            >
              All Tasks
            </Link>
          </div>

          {criticalQueue.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Critical queue is clear
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                No overdue or critical tasks remaining today.
              </p>
              <button
                type="button"
                onClick={() => openQuickCreate('task')}
                className="mt-3 h-8 px-3 rounded-md border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Schedule Follow-Up
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {criticalQueue.map((task) => {
                const relatedDeal = deals.find((d) => d.id === task.relatedDealId);
                return (
                  <li
                    key={task.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-[var(--bg-subtle)]/50"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTaskDone(task.id)}
                        className="mt-0.5 h-5 w-5 rounded border border-[var(--border-strong)] flex items-center justify-center text-transparent hover:border-[#059669] hover:text-[#059669] shrink-0 cursor-pointer"
                        aria-label={`Mark "${task.title}" done`}
                        title="Mark Done"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap mt-1.5">
                          <StatusBadge status={task.status} compact />
                          <PriorityBadge priority={task.priority} compact />
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            Due {formatShortDate(task.dueDate)}
                          </span>
                          {relatedDeal && (
                            <Link
                              to={`/deals/${relatedDeal.id}`}
                              className="text-[11px] text-[var(--accent-primary)] hover:underline truncate max-w-[180px]"
                            >
                              {relatedDeal.title}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => rescheduleTask(task.id, 1)}
                      className="h-7 px-2 rounded border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] shrink-0 cursor-pointer"
                      title="Reschedule +1 day"
                    >
                      +1d
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
