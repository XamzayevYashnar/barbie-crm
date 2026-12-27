import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMessage, t } from '../../i18n';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Sahifalash"
      className={cn('flex items-center justify-center gap-3', className)}
    >
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label={t.common.previous}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">{t.common.previous}</span>
      </Button>

      <span className="text-sm text-gray-text tabular-nums">
        {formatMessage(t.common.pageOf, { page, totalPages })}
      </span>

      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label={t.common.next}
      >
        <span className="hidden sm:inline">{t.common.next}</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}
