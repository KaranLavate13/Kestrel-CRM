import { AlertCircle, CheckCircle2, Clock, Flag, Hourglass } from 'lucide-react';
import type { PriorityType, StatusType } from '../types/crm';
import { cn } from '../utils/formatters';

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
  compact?: boolean;
}

const STATUS_STYLES: Record<
  StatusType,
  {
    colorHex: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    icon: typeof Clock;
  }
> = {
  'On Time': {
    colorHex: '#2563EB',
    bgClass: 'bg-[#2563EB]/[0.08] dark:bg-[#2563EB]/20',
    textClass: 'text-[#2563EB] dark:text-[#60A5FA]',
    borderClass: 'border-[#2563EB]/25 dark:border-[#2563EB]/40',
    icon: Clock,
  },
  Pending: {
    colorHex: '#D97706',
    bgClass: 'bg-[#D97706]/[0.09] dark:bg-[#D97706]/20',
    textClass: 'text-[#B45309] dark:text-[#FBBF24]',
    borderClass: 'border-[#D97706]/25 dark:border-[#D97706]/40',
    icon: Hourglass,
  },
  Late: {
    colorHex: '#DC2626',
    bgClass: 'bg-[#DC2626]/[0.08] dark:bg-[#DC2626]/20',
    textClass: 'text-[#DC2626] dark:text-[#F87171]',
    borderClass: 'border-[#DC2626]/25 dark:border-[#DC2626]/40',
    icon: AlertCircle,
  },
  Done: {
    colorHex: '#059669',
    bgClass: 'bg-[#059669]/[0.08] dark:bg-[#059669]/20',
    textClass: 'text-[#059669] dark:text-[#34D399]',
    borderClass: 'border-[#059669]/25 dark:border-[#059669]/40',
    icon: CheckCircle2,
  },
};

export function StatusBadge({ status, className, compact = false }: StatusBadgeProps) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.Pending;
  const Icon = cfg.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[5px] border font-medium whitespace-nowrap shrink-0 leading-none',
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs',
        cfg.bgClass,
        cfg.textClass,
        cfg.borderClass,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

interface PriorityBadgeProps {
  priority: PriorityType;
  className?: string;
  compact?: boolean;
}

const PRIORITY_STYLES: Record<
  PriorityType,
  {
    colorHex: string;
    barClass: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
  }
> = {
  Critical: {
    colorHex: '#991B1B',
    barClass: 'bg-[#991B1B] dark:bg-[#F87171]',
    bgClass: 'bg-[#991B1B]/[0.08] dark:bg-[#991B1B]/25',
    textClass: 'text-[#991B1B] dark:text-[#FCA5A5]',
    borderClass: 'border-[#991B1B]/25 dark:border-[#991B1B]/45',
  },
  Average: {
    colorHex: '#4338CA',
    barClass: 'bg-[#4338CA] dark:bg-[#818CF8]',
    bgClass: 'bg-[#4338CA]/[0.08] dark:bg-[#4338CA]/22',
    textClass: 'text-[#4338CA] dark:text-[#A5B4FC]',
    borderClass: 'border-[#4338CA]/25 dark:border-[#4338CA]/40',
  },
  'Least Priority': {
    colorHex: '#4B5563',
    barClass: 'bg-[#4B5563] dark:bg-[#9CA3AF]',
    bgClass: 'bg-[#4B5563]/[0.08] dark:bg-[#4B5563]/25',
    textClass: 'text-[#4B5563] dark:text-[#D1D5DB]',
    borderClass: 'border-[#4B5563]/25 dark:border-[#4B5563]/40',
  },
};

export function PriorityBadge({ priority, className, compact = false }: PriorityBadgeProps) {
  const cfg = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.Average;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[5px] border font-medium whitespace-nowrap shrink-0 leading-none',
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs',
        cfg.bgClass,
        cfg.textClass,
        cfg.borderClass,
        className
      )}
    >
      <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}
