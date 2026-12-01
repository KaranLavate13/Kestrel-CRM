import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Deal, Quote, StatusType, UserRole } from '../types/crm';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, compact = false): string {
  if (!Number.isFinite(amount)) return '$0';
  if (compact && Math.abs(amount) >= 1000000) {
    return `$${(amount / 1000000).toFixed(2)}M`;
  }
  if (compact && Math.abs(amount) >= 10000) {
    return `$${(amount / 1000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const base = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(input?: string): string {
  if (!input) return '—';
  const normalized = input.length === 10 ? `${input}T12:00:00` : input;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return input;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function getDaysSince(iso?: string): number {
  if (!iso) return 0;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 0;
  const diffMs = Date.now() - date.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function computeEffectiveStatus(
  rawStatus: StatusType,
  dueDate?: string,
  isClosedOrDone = false
): StatusType {
  if (rawStatus === 'Done' || isClosedOrDone) {
    return 'Done';
  }
  if (dueDate && dueDate < getTodayDateString()) {
    return 'Late';
  }
  return rawStatus;
}

export function isDealStalled(deal: Deal): boolean {
  if (deal.stage === 'Closed Won' || deal.stage === 'Closed Lost') return false;
  const inactiveDays = getDaysSince(deal.lastActivityAt);
  const overdue = Boolean(deal.expectedCloseDate && deal.expectedCloseDate < getTodayDateString());
  return inactiveDays >= 7 || overdue;
}

export function calculateQuoteTotals(quote: Pick<Quote, 'lineItems' | 'taxRate'>): {
  subtotal: number;
  discountTotal: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
} {
  let subtotal = 0;
  let discountTotal = 0;

  for (const item of quote.lineItems) {
    const lineGross = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    const discPct = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));
    const lineDiscount = lineGross * (discPct / 100);
    subtotal += lineGross;
    discountTotal += lineDiscount;
  }

  const taxableAmount = Math.max(0, subtotal - discountTotal);
  const taxAmount = taxableAmount * ((Number(quote.taxRate) || 0) / 100);
  const grandTotal = taxableAmount + taxAmount;

  return {
    subtotal,
    discountTotal,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

export function maskFieldByRole(
  value: string,
  fieldType: 'email' | 'phone',
  role: UserRole,
  owner: string,
  activeRepName: string
): { display: string; isMasked: boolean } {
  if (!value) return { display: '—', isMasked: false };
  if (role === 'Admin' || role === 'Sales Manager' || owner === activeRepName) {
    return { display: value, isMasked: false };
  }

  if (fieldType === 'email') {
    const [local, domain] = value.split('@');
    if (!domain) return { display: '••••••', isMasked: true };
    const prefix = local.slice(0, 2);
    return { display: `${prefix}•••@${domain}`, isMasked: true };
  }

  const digits = value.replace(/\D/g, '');
  const lastFour = digits.slice(-4) || '••••';
  return { display: `•••-•••-${lastFour}`, isMasked: true };
}

export function formatAuditValue(val: unknown): string {
  if (val === undefined || val === null || val === '') return 'Empty';
  if (typeof val === 'number') {
    return val.toLocaleString('en-US');
  }
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];
}
