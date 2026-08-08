import { cn } from '@/utils';
import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ className, label, error, hint, id, ...props }: InputProps) {
  const inputId = id ?? props.name;

  return (
    <label className="flex w-full flex-col gap-1.5 text-sm">
      {label ? <span className="font-medium text-ink-700">{label}</span> : null}
      <input
        id={inputId}
        className={cn(
          'h-10 w-full rounded-lg border bg-white px-3 text-ink-900 outline-none transition',
          'placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
          error ? 'border-danger' : 'border-ink-200',
          className,
        )}
        {...props}
      />
      {error ? <span className="text-xs text-danger">{error}</span> : null}
      {!error && hint ? <span className="text-xs text-ink-500">{hint}</span> : null}
    </label>
  );
}
