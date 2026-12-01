import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import type { EntityType } from '../types/crm';
import { cn, formatAuditValue, formatTimestamp } from '../utils/formatters';

export function AuditTrashPage() {
  const {
    auditLogs,
    trash,
    role,
    rollbackAuditEntry,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    emptyTrash,
  } = useCRM();

  const [tab, setTab] = useState<'audit' | 'trash'>('audit');
  const [entityFilter, setEntityFilter] = useState<EntityType | 'all'>('all');
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((entry) => {
      if (entityFilter !== 'all' && entry.entityType !== entityFilter) return false;
      return true;
    });
  }, [auditLogs, entityFilter]);

  const getEntityRoute = (entityType: EntityType, entityId: string): string | null => {
    if (entityType === 'deal') return `/deals/${entityId}`;
    if (entityType === 'contact') return `/contacts/${entityId}`;
    if (entityType === 'task') return '/tasks';
    if (entityType === 'quote') return '/quotes';
    if (entityType === 'company') return '/contacts';
    return null;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Audit Changelog &amp; Trash Recovery
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Every field edit is recorded with previous values for 1-click rollback · Deleted records
            stay recoverable in Trash
          </p>
        </div>
      </div>

      {/* Tab & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="inline-flex items-center p-1 rounded-md bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium cursor-pointer',
              tab === 'audit'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            )}
          >
            <History className="h-3.5 w-3.5" />
            <span>Field Changelog ({auditLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('trash')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium cursor-pointer',
              tab === 'trash'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Trash Bin ({trash.length})</span>
          </button>
        </div>

        {tab === 'audit' ? (
          <select
            aria-label="Filter changelog by entity"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value as EntityType | 'all')}
            className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
          >
            <option value="all">All Record Types</option>
            <option value="deal">Deals</option>
            <option value="contact">Contacts</option>
            <option value="company">Companies</option>
            <option value="task">Tasks</option>
            <option value="quote">Quotes</option>
          </select>
        ) : (
          trash.length > 0 && (
            <div className="flex items-center gap-2">
              {role !== 'Admin' ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Admin role required to permanently purge Trash</span>
                </span>
              ) : confirmEmpty ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#DC2626] dark:text-[#F87171]">
                    Permanently purge all {trash.length} items?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      emptyTrash();
                      setConfirmEmpty(false);
                    }}
                    className="h-7 px-2.5 rounded bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Purge
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEmpty(false)}
                    className="h-7 px-2.5 rounded border border-[var(--border-hairline)] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEmpty(true)}
                  className="h-8 px-3 rounded-md border border-[#DC2626]/35 text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 text-xs font-medium cursor-pointer"
                >
                  Empty Trash
                </button>
              )}
            </div>
          )
        )}
      </div>

      {/* Changelog Table */}
      {tab === 'audit' ? (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs font-medium text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-3">Record</th>
                <th className="py-2.5 px-3">Event &amp; Field Diff</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-4 text-right">Rollback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">
                    No audit entries match this filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((entry) => {
                  const link = getEntityRoute(entry.entityType, entry.entityId);
                  const canRollback =
                    (entry.action === 'update' || entry.action === 'sync') &&
                    Boolean(entry.field) &&
                    entry.field !== 'note' &&
                    entry.field !== 'grandTotal' &&
                    !entry.reverted;

                  return (
                    <tr key={entry.id} className="hover:bg-[var(--bg-subtle)]/40">
                      <td className="py-3 px-4 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                        {formatTimestamp(entry.timestamp)}
                      </td>
                      <td className="py-3 px-3">
                        <span className="capitalize text-[11px] font-mono-tabular text-[var(--text-muted)] mr-1.5">
                          [{entry.entityType}]
                        </span>
                        {link && entry.action !== 'delete' ? (
                          <Link
                            to={link}
                            className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                          >
                            {entry.entityName}
                          </Link>
                        ) : (
                          <span className="font-semibold text-[var(--text-primary)]">
                            {entry.entityName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-[var(--text-primary)] capitalize">
                          {entry.action}
                          {entry.field ? ` · ${entry.field}` : ''}
                        </p>
                        {entry.field && entry.field !== 'note' && (
                          <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)] mt-0.5">
                            <span className="line-through opacity-70">
                              {formatAuditValue(entry.previousValue)}
                            </span>{' '}
                            →{' '}
                            <span className="text-[var(--text-primary)] font-medium">
                              {formatAuditValue(entry.newValue)}
                            </span>
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-[var(--text-primary)]">{entry.actorName}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{entry.actorRole}</p>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canRollback ? (
                          <button
                            type="button"
                            onClick={() => rollbackAuditEntry(entry.id)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-soft)] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Rollback</span>
                          </button>
                        ) : entry.reverted ? (
                          <span className="text-[11px] text-[var(--text-muted)]">Rolled back</span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Trash Bin */
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          {trash.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">Trash Bin is empty</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Deleted deals, contacts, companies, tasks, and quotes appear here for 1-click
                recovery.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {trash.map((item) => (
                <li
                  key={item.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[11px] uppercase text-[var(--text-muted)]">
                        {item.entityType}
                      </span>
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.entityName}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Deleted by {item.deletedBy} · {formatTimestamp(item.deletedAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => restoreTrashItem(item.id)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>1-Click Restore</span>
                    </button>
                    {role === 'Admin' && (
                      <button
                        type="button"
                        onClick={() => permanentlyDeleteTrashItem(item.id)}
                        className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-muted)] hover:text-[#DC2626] hover:border-[#DC2626]/40 cursor-pointer"
                      >
                        Purge
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
