import { cn } from '@/utils';
import type { TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ className, label, error, id, ...props }: TextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <label className="flex w-full flex-col gap-1.5 text-sm">
      {label ? <span className="font-medium text-ink-700">{label}</span> : null}
      <textarea
        id={textareaId}
        className={cn(
          'min-h-24 w-full rounded-lg border bg-white px-3 py-2 text-ink-900 outline-none transition',
          'placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
          error ? 'border-danger' : 'border-ink-200',
          className,
        )}
        {...props}
      />
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </label>
  );
}
