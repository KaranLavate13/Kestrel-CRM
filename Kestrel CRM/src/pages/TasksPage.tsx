import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, Trash2 } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useCRM } from '../context/CRMContext';
import type { PriorityType } from '../types/crm';
import { cn, formatShortDate, getTodayDateString } from '../utils/formatters';

type TaskFilterTab = 'active' | 'overdue' | 'critical' | 'done' | 'all';

export function TasksPage() {
  const {
    tasks,
    deals,
    contacts,
    toggleTaskDone,
    rescheduleTask,
    updateTask,
    softDeleteEntity,
    openQuickCreate,
  } = useCRM();

  const [tab, setTab] = useState<TaskFilterTab>('active');
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    const today = getTodayDateString();
    return {
      active: tasks.filter((t) => t.status !== 'Done').length,
      overdue: tasks.filter((t) => t.status === 'Late' || (t.status !== 'Done' && t.dueDate < today))
        .length,
      critical: tasks.filter((t) => t.status !== 'Done' && t.priority === 'Critical').length,
      done: tasks.filter((t) => t.status === 'Done').length,
      all: tasks.length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (tab === 'active' && t.status === 'Done') return false;
        if (tab === 'overdue' && t.status !== 'Late') return false;
        if (tab === 'critical' && (t.status === 'Done' || t.priority !== 'Critical')) return false;
        if (tab === 'done' && t.status !== 'Done') return false;
        if (q) {
          const deal = deals.find((d) => d.id === t.relatedDealId);
          const hay = `${t.title} ${t.description} ${t.owner} ${deal?.title ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Done' && b.status !== 'Done') return 1;
        if (a.status !== 'Done' && b.status === 'Done') return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [deals, search, tab, tasks]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Tasks &amp; Follow-Ups
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {counts.active} open actions ·{' '}
            <span className="font-mono-tabular font-semibold text-[#DC2626] dark:text-[#F87171]">
              {counts.overdue} overdue
            </span>{' '}
            auto-flagged as Late
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickCreate('task')}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Follow-Up</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="inline-flex items-center flex-wrap gap-1 p-1 rounded-md bg-[var(--bg-subtle)]">
          {(
            [
              ['active', `Open (${counts.active})`],
              ['overdue', `Late (${counts.overdue})`],
              ['critical', `Critical (${counts.critical})`],
              ['done', `Done (${counts.done})`],
              ['all', `All (${counts.all})`],
            ] as Array<[TaskFilterTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'px-3 py-1.5 rounded-[5px] text-xs font-medium whitespace-nowrap cursor-pointer',
                tab === key
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks or linked deals…"
          className="h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs w-full sm:w-64"
        />
      </div>

      {/* Task List */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">No tasks in this view</p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Add a follow-up cadence item or switch filters above.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)]">
            {filteredTasks.map((task) => {
              const deal = deals.find((d) => d.id === task.relatedDealId);
              const contact = contacts.find((c) => c.id === task.relatedContactId);
              const isDone = task.status === 'Done';

              return (
                <li
                  key={task.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--bg-subtle)]/40"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleTaskDone(task.id)}
                      className={cn(
                        'mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 cursor-pointer',
                        isDone
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'border-[var(--border-strong)] text-transparent hover:border-[#059669] hover:text-[#059669]'
                      )}
                      aria-label={isDone ? `Reopen ${task.title}` : `Complete ${task.title}`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          isDone
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-primary)]'
                        )}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {task.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2.5 flex-wrap mt-2 text-xs">
                        <StatusBadge status={task.status} compact />
                        <PriorityBadge priority={task.priority} compact />
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          Due {formatShortDate(task.dueDate)}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          · {task.owner}
                        </span>
                        {deal && (
                          <Link
                            to={`/deals/${deal.id}`}
                            className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            Deal: {deal.title}
                          </Link>
                        )}
                        {contact && (
                          <Link
                            to={`/contacts/${contact.id}`}
                            className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            {contact.firstName} {contact.lastName}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Reschedule & Inline Priority Controls */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap pl-8 lg:pl-0">
                    {!isDone && (
                      <div className="inline-flex items-center rounded-md border border-[var(--border-hairline)] overflow-hidden">
                        {[1, 3, 7].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => rescheduleTask(task.id, days)}
                            className="h-7 px-2.5 text-[11px] font-mono-tabular bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-r last:border-r-0 border-[var(--border-hairline)] cursor-pointer"
                            title={`Reschedule +${days} day${days > 1 ? 's' : ''}`}
                          >
                            +{days}d
                          </button>
                        ))}
                      </div>
                    )}

                    <select
                      aria-label={`Priority for ${task.title}`}
                      value={task.priority}
                      onChange={(e) =>
                        updateTask(task.id, { priority: e.target.value as PriorityType })
                      }
                      className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px]"
                    >
                      <option value="Critical">Critical</option>
                      <option value="Average">Average</option>
                      <option value="Least Priority">Least Priority</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => softDeleteEntity('task', task.id)}
                      className="p-1.5 rounded text-[var(--text-muted)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                      aria-label={`Delete task ${task.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
