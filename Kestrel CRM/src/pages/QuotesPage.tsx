import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useCRM } from '../context/CRMContext';
import type { PriorityType, Quote, QuoteLineItem, StatusType } from '../types/crm';
import {
  addDaysToDateString,
  calculateQuoteTotals,
  cn,
  formatCurrency,
  formatShortDate,
  formatTimestamp,
  getTodayDateString,
} from '../utils/formatters';

export function QuotesPage() {
  const {
    quotes,
    deals,
    companies,
    addQuote,
    updateQuote,
    acceptAndSyncQuote,
    softDeleteEntity,
  } = useCRM();

  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(quotes[0]?.id ?? null);
  const [creating, setCreating] = useState(false);

  // Builder state for new quote
  const [newTitle, setNewTitle] = useState('');
  const [newDealId, setNewDealId] = useState(deals[0]?.id ?? '');
  const [newPriority, setNewPriority] = useState<PriorityType>('Average');
  const [newTaxRate, setNewTaxRate] = useState('0');
  const [newValidUntil, setNewValidUntil] = useState(
    addDaysToDateString(getTodayDateString(), 14)
  );
  const [newNotes, setNewNotes] = useState('');
  const [newItems, setNewItems] = useState<QuoteLineItem[]>([
    {
      id: 'draft-1',
      description: '',
      quantity: 1,
      unitPrice: 0,
      discountPercent: 0,
    },
  ]);

  const activeQuote = useMemo(
    () => quotes.find((q) => q.id === selectedQuoteId) ?? quotes[0] ?? null,
    [quotes, selectedQuoteId]
  );

  const draftTotals = useMemo(
    () => calculateQuoteTotals({ lineItems: newItems, taxRate: Number(newTaxRate) || 0 }),
    [newItems, newTaxRate]
  );

  const handleAddDraftRow = () => {
    setNewItems((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}`,
        description: '',
        quantity: 1,
        unitPrice: 0,
        discountPercent: 0,
      },
    ]);
  };

  const handleCreateQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || newItems.length === 0) return;
    const deal = deals.find((d) => d.id === newDealId);
    const created = addQuote({
      title: newTitle.trim(),
      dealId: newDealId,
      companyId: deal?.companyId ?? companies[0]?.id ?? '',
      status: 'Pending',
      priority: newPriority,
      validUntil: newValidUntil,
      taxRate: Math.max(0, Number(newTaxRate) || 0),
      lineItems: newItems.filter((li) => li.description.trim().length > 0),
      notes: newNotes.trim(),
    });
    setSelectedQuoteId(created.id);
    setCreating(false);
    setNewTitle('');
  };

  const handleUpdateLineItem = (
    quote: Quote,
    itemId: string,
    patch: Partial<QuoteLineItem>
  ) => {
    const nextItems = quote.lineItems.map((li) =>
      li.id === itemId ? { ...li, ...patch } : li
    );
    updateQuote(quote.id, { lineItems: nextItems });
  };

  const handleAddLineItemToExisting = (quote: Quote) => {
    const nextItems: QuoteLineItem[] = [
      ...quote.lineItems,
      {
        id: `li-${Date.now().toString(36)}`,
        description: 'Additional Services / Seats',
        quantity: 1,
        unitPrice: 2500,
        discountPercent: 0,
      },
    ];
    updateQuote(quote.id, { lineItems: nextItems });
  };

  const handleRemoveLineItemFromExisting = (quote: Quote, itemId: string) => {
    if (quote.lineItems.length <= 1) return;
    updateQuote(quote.id, {
      lineItems: quote.lineItems.filter((li) => li.id !== itemId),
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Quotes &amp; Proposals
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Itemized commercial quotes linked to Deals · Accepting a quote automatically syncs its
            grand total to Deal value
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreating((prev) => !prev)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{creating ? 'Close Builder' : 'New Quote'}</span>
        </button>
      </div>

      {/* New Quote Builder Panel */}
      {creating && (
        <form
          onSubmit={handleCreateQuote}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold">Build Itemized Quote</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Quote Title
              </label>
              <input
                required
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Q1 Multi-Region Enterprise Subscription"
                className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Linked Deal (Optional)
              </label>
              <select
                value={newDealId}
                onChange={(e) => setNewDealId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
              >
                <option value="">None (Standalone Quote)</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({formatCurrency(d.value)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Valid Until
                </label>
                <input
                  type="date"
                  value={newValidUntil}
                  onChange={(e) => setNewValidUntil(e.target.value)}
                  className="w-full h-9 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Tax %
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={newTaxRate}
                  onChange={(e) => setNewTaxRate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular"
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-[var(--border-hairline)] rounded-md overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-[var(--text-muted)]">
                  <th className="py-2 px-3">Line Item Description</th>
                  <th className="py-2 px-2 w-20 text-right">Qty</th>
                  <th className="py-2 px-2 w-32 text-right">Unit Price</th>
                  <th className="py-2 px-2 w-24 text-right">Disc %</th>
                  <th className="py-2 px-3 w-32 text-right">Line Total</th>
                  <th className="py-2 px-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {newItems.map((item) => {
                  const lineTotal =
                    item.quantity * item.unitPrice * (1 - item.discountPercent / 100);
                  return (
                    <tr key={item.id}>
                      <td className="p-2">
                        <input
                          required
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            setNewItems((prev) =>
                              prev.map((li) =>
                                li.id === item.id ? { ...li, description: e.target.value } : li
                              )
                            )
                          }
                          placeholder="Product or service line"
                          className="w-full h-8 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setNewItems((prev) =>
                              prev.map((li) =>
                                li.id === item.id
                                  ? { ...li, quantity: Math.max(1, Number(e.target.value) || 1) }
                                  : li
                              )
                            )
                          }
                          className="w-full h-8 px-2 text-right rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={0}
                          value={item.unitPrice}
                          onChange={(e) =>
                            setNewItems((prev) =>
                              prev.map((li) =>
                                li.id === item.id
                                  ? { ...li, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                                  : li
                              )
                            )
                          }
                          className="w-full h-8 px-2 text-right rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.discountPercent}
                          onChange={(e) =>
                            setNewItems((prev) =>
                              prev.map((li) =>
                                li.id === item.id
                                  ? {
                                      ...li,
                                      discountPercent: Math.min(
                                        100,
                                        Math.max(0, Number(e.target.value) || 0)
                                      ),
                                    }
                                  : li
                              )
                            )
                          }
                          className="w-full h-8 px-2 text-right rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                        />
                      </td>
                      <td className="px-3 text-right font-mono-tabular font-medium">
                        {formatCurrency(Math.round(lineTotal))}
                      </td>
                      <td className="p-2 text-center">
                        {newItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewItems((prev) => prev.filter((li) => li.id !== item.id))
                            }
                            className="text-[var(--text-muted)] hover:text-[#DC2626] cursor-pointer"
                            aria-label="Remove line item"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleAddDraftRow}
                className="h-8 px-3 rounded-md border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                + Add Line Item
              </button>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as PriorityType)}
                className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
              >
                <option value="Critical">Critical Priority</option>
                <option value="Average">Average Priority</option>
                <option value="Least Priority">Least Priority</option>
              </select>
            </div>

            <div className="flex items-center gap-5">
              <div className="text-right font-mono-tabular text-xs">
                <span className="text-[var(--text-muted)] mr-2">Grand Total:</span>
                <span className="text-base font-semibold text-[var(--text-primary)]">
                  {formatCurrency(Math.round(draftTotals.grandTotal))}
                </span>
              </div>
              <button
                type="submit"
                className="h-9 px-4 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
              >
                Save Quote
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Split Workspace: Quote Directory + Active Quote Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Quote List */}
        <div className="lg:col-span-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-hairline)]">
            <h2 className="font-display text-sm font-semibold">
              All Quotes ({quotes.length})
            </h2>
          </div>

          {quotes.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              No quotes created yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {quotes.map((q) => {
                const totals = calculateQuoteTotals(q);
                const comp = companies.find((c) => c.id === q.companyId);
                const isSelected = activeQuote?.id === q.id;
                return (
                  <li key={q.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedQuoteId(q.id)}
                      className={cn(
                        'w-full text-left px-4 py-3.5 transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-[var(--accent-soft)]'
                          : 'hover:bg-[var(--bg-subtle)]/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
                          {q.quoteNumber}
                        </span>
                        <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                          {formatCurrency(Math.round(totals.grandTotal))}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate mt-1">
                        {q.title}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <span className="text-[11px] text-[var(--text-muted)] truncate">
                          {comp?.name ?? '—'}
                        </span>
                        <StatusBadge status={q.status} compact />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Active Quote Detail & Sync Panel */}
        <div className="lg:col-span-8">
          {!activeQuote ? (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-12 text-center text-sm text-[var(--text-muted)]">
              Select a quote on the left or build a new quote.
            </div>
          ) : (
            <ActiveQuoteEditor
              quote={activeQuote}
              deal={deals.find((d) => d.id === activeQuote.dealId)}
              company={companies.find((c) => c.id === activeQuote.companyId)}
              onUpdate={(patch) => updateQuote(activeQuote.id, patch)}
              onAcceptSync={() => acceptAndSyncQuote(activeQuote.id)}
              onAddRow={() => handleAddLineItemToExisting(activeQuote)}
              onUpdateRow={(itemId, patch) =>
                handleUpdateLineItem(activeQuote, itemId, patch)
              }
              onRemoveRow={(itemId) =>
                handleRemoveLineItemFromExisting(activeQuote, itemId)
              }
              onDelete={() => {
                softDeleteEntity('quote', activeQuote.id);
                setSelectedQuoteId(null);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ActiveQuoteEditor({
  quote,
  deal,
  company,
  onUpdate,
  onAcceptSync,
  onAddRow,
  onUpdateRow,
  onRemoveRow,
  onDelete,
}: {
  quote: Quote;
  deal?: { id: string; title: string; value: number };
  company?: { id: string; name: string; domain: string };
  onUpdate: (patch: Partial<Quote>) => void;
  onAcceptSync: () => void;
  onAddRow: () => void;
  onUpdateRow: (itemId: string, patch: Partial<QuoteLineItem>) => void;
  onRemoveRow: (itemId: string) => void;
  onDelete: () => void;
}) {
  const totals = calculateQuoteTotals(quote);
  const roundedTotal = Math.round(totals.grandTotal);
  const outOfSync = deal && deal.value !== roundedTotal;

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
              {quote.quoteNumber}
            </span>
            <StatusBadge status={quote.status} compact />
            <PriorityBadge priority={quote.priority} compact />
          </div>
          <h2 className="font-display text-xl font-bold mt-1">{quote.title}</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {company?.name ?? 'No company'} · Valid until{' '}
            <span className="font-mono-tabular">{formatShortDate(quote.validUntil)}</span>
            {deal && (
              <>
                {' '}
                · Deal:{' '}
                <Link
                  to={`/deals/${deal.id}`}
                  className="text-[var(--accent-primary)] hover:underline"
                >
                  {deal.title}
                </Link>{' '}
                (currently{' '}
                <span className="font-mono-tabular font-medium">
                  {formatCurrency(deal.value)}
                </span>
                )
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {quote.status !== 'Done' || outOfSync ? (
            <button
              type="button"
              onClick={onAcceptSync}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {quote.status === 'Done' ? 'Re-Sync Total to Deal' : 'Accept & Sync to Deal'}
              </span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] dark:text-[#34D399]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Synced to Deal</span>
            </span>
          )}

          <button
            type="button"
            onClick={onDelete}
            className="h-9 px-2.5 rounded-md border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[#DC2626] hover:border-[#DC2626]/40 cursor-pointer"
            aria-label={`Delete quote ${quote.quoteNumber}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline Metadata Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <label className="block text-[var(--text-muted)] mb-1">Status</label>
          <select
            value={quote.status}
            onChange={(e) => onUpdate({ status: e.target.value as StatusType })}
            className="w-full h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <option value="Pending">Pending</option>
            <option value="On Time">On Time</option>
            <option value="Late">Late</option>
            <option value="Done">Done (Accepted &amp; Synced)</option>
          </select>
        </div>
        <div>
          <label className="block text-[var(--text-muted)] mb-1">Priority</label>
          <select
            value={quote.priority}
            onChange={(e) => onUpdate({ priority: e.target.value as PriorityType })}
            className="w-full h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <option value="Critical">Critical</option>
            <option value="Average">Average</option>
            <option value="Least Priority">Least Priority</option>
          </select>
        </div>
        <div>
          <label className="block text-[var(--text-muted)] mb-1">Tax Rate (%)</label>
          <input
            type="number"
            min={0}
            max={50}
            step="0.5"
            value={quote.taxRate}
            onChange={(e) =>
              onUpdate({ taxRate: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
        </div>
      </div>

      {/* Editable Line Items Table */}
      <div className="border border-[var(--border-hairline)] rounded-md overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[580px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-[var(--text-muted)]">
              <th className="py-2 px-3">Description</th>
              <th className="py-2 px-2 w-20 text-right">Qty</th>
              <th className="py-2 px-2 w-28 text-right">Unit Price</th>
              <th className="py-2 px-2 w-20 text-right">Disc %</th>
              <th className="py-2 px-3 w-28 text-right">Amount</th>
              <th className="py-2 px-2 w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {quote.lineItems.map((li) => {
              const amount = li.quantity * li.unitPrice * (1 - li.discountPercent / 100);
              return (
                <tr key={li.id}>
                  <td className="p-2">
                    <input
                      type="text"
                      value={li.description}
                      onChange={(e) => onUpdateRow(li.id, { description: e.target.value })}
                      className="w-full h-8 px-2 rounded border border-transparent hover:border-[var(--border-hairline)] focus:border-[var(--accent-primary)] bg-transparent focus:bg-[var(--bg-canvas)] text-xs focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={1}
                      value={li.quantity}
                      onChange={(e) =>
                        onUpdateRow(li.id, {
                          quantity: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full h-8 px-2 text-right rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={0}
                      value={li.unitPrice}
                      onChange={(e) =>
                        onUpdateRow(li.id, {
                          unitPrice: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-8 px-2 text-right rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={li.discountPercent}
                      onChange={(e) =>
                        onUpdateRow(li.id, {
                          discountPercent: Math.min(
                            100,
                            Math.max(0, Number(e.target.value) || 0)
                          ),
                        })
                      }
                      className="w-full h-8 px-2 text-right rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="px-3 text-right font-mono-tabular font-medium">
                    {formatCurrency(Math.round(amount))}
                  </td>
                  <td className="p-2 text-center">
                    {quote.lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveRow(li.id)}
                        className="text-[var(--text-muted)] hover:text-[#DC2626] cursor-pointer"
                        aria-label="Remove item"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onAddRow}
            className="h-8 px-3 rounded-md border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            + Add Line Item
          </button>
          {quote.syncedToDealAt && (
            <p className="text-[11px] text-[var(--text-muted)] mt-2">
              Last synced to deal value on {formatTimestamp(quote.syncedToDealAt)}
            </p>
          )}
        </div>

        <div className="w-full sm:w-64 space-y-1.5 text-xs font-mono-tabular">
          <div className="flex justify-between text-[var(--text-secondary)]">
            <span>Subtotal</span>
            <span>{formatCurrency(Math.round(totals.subtotal))}</span>
          </div>
          {totals.discountTotal > 0 && (
            <div className="flex justify-between text-[#059669] dark:text-[#34D399]">
              <span>Discounts</span>
              <span>-{formatCurrency(Math.round(totals.discountTotal))}</span>
            </div>
          )}
          <div className="flex justify-between text-[var(--text-secondary)]">
            <span>Tax ({quote.taxRate}%)</span>
            <span>{formatCurrency(Math.round(totals.taxAmount))}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[var(--border-hairline)] text-sm font-semibold text-[var(--text-primary)]">
            <span>Grand Total</span>
            <span>{formatCurrency(roundedTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
