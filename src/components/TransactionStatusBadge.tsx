import React from 'react';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import type { TxStatus } from '../types/banking';

interface TransactionStatusBadgeProps {
  status: TxStatus;
  compact?: boolean;
}

export function TransactionStatusBadge({ status, compact = false }: TransactionStatusBadgeProps) {
  const config: Record<
    TxStatus,
    {
      text: string;
      icon: React.ComponentType<{ className?: string }>;
      spin?: boolean;
    }
  > = {
    Successful: {
      text: 'text-emerald-700 dark:text-emerald-400',
      icon: CheckCircle2,
    },
    Pending: {
      text: 'text-amber-700 dark:text-amber-400',
      icon: Clock,
    },
    Processing: {
      text: 'text-blue-600 dark:text-blue-400',
      icon: Loader2,
      spin: true,
    },
    Failed: {
      text: 'text-red-600 dark:text-red-400',
      icon: XCircle,
    },
  };

  const current = config[status] || config.Pending;
  const Icon = current.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium ${
        compact ? 'text-[11px]' : 'text-xs'
      } ${current.text}`}
    >
      <Icon className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 ${current.spin ? 'animate-spin' : ''}`} />
      <span>{status}</span>
    </span>
  );
}
