import { cn } from '@/utils';
import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: boolean;
}

export function Card({ children, className, padding = true }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-ink-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-ink-200/60 dark:bg-ink-50 dark:shadow-none',
        padding && 'p-5',
        className,
      )}
    >
      {children}
    </div>
  );
}
