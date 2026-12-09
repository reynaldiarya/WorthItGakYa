import { ChevronDown, ExternalLink } from 'lucide-react';
import { useId } from 'react';

import { formatDate } from '../lib/format';

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import type { Metadata } from '../lib/data-schema';

type FieldProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
};

export function Field({ id, label, hint, error, children }: FieldProps & { children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs font-semibold text-danger">
          {error}
        </p>
      )}
      {hint && (
        <div id={`${id}-hint`} className="text-xs leading-relaxed text-muted">
          {hint}
        </div>
      )}
    </div>
  );
}

export function fieldAttributes(id: string, hint: ReactNode, error?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby':
      [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined,
  };
}

export function InputField({
  id,
  label,
  hint,
  error,
  prefix,
  suffix,
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement> & { prefix?: string; suffix?: string }) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        {prefix && (
          <span className="input-affix left-3.5" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          {...props}
          {...fieldAttributes(id, hint, error)}
          className={`field-control ${prefix ? 'pl-10' : ''} ${suffix ? 'pr-12' : ''}`}
        />
        {suffix && (
          <span className="input-affix right-3" aria-hidden="true">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
}

export function SelectField({
  id,
  label,
  hint,
  error,
  children,
  ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          {...props}
          {...fieldAttributes(id, hint, error)}
          className="field-control appearance-none pr-10"
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
      </div>
    </Field>
  );
}

export function CardHeading({
  as: Heading = 'h2',
  title,
  subtitle,
  action,
}: {
  as?: 'h2' | 'h3';
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <Heading className="section-title">{title}</Heading>
        {subtitle && <p className="mt-1 text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const statuses = {
  official: { label: 'Resmi', classes: 'bg-mint text-good' },
  estimated: { label: 'Estimasi', classes: 'bg-amber-soft text-amber-ink' },
  unavailable: { label: 'Belum diisi', classes: 'bg-subtle text-muted' },
} as const;

export function DataBadge({
  metadata,
  align = 'start',
}: {
  metadata: Metadata;
  align?: 'start' | 'end';
}) {
  const tooltip = useId();
  const { source, sourceDate, status } = metadata;
  const { label, classes } = statuses[status];
  return status === 'estimated' ? (
    <span
      className={`group/status relative inline-flex w-fit cursor-help rounded-full px-2 py-0.5 text-xs font-bold ${classes}`}
      tabIndex={0}
      aria-describedby={tooltip}
    >
      {label}
      <span
        id={tooltip}
        role="tooltip"
        className={`pointer-events-none invisible absolute bottom-full z-10 mb-1 w-48 rounded-lg bg-ink px-3 py-2 text-xs leading-relaxed break-words text-panel group-hover/status:visible group-focus/status:visible ${align === 'end' ? 'right-0' : 'left-0'}`}
      >
        {source} · {formatDate(sourceDate)}
      </span>
    </span>
  ) : (
    <span className={`inline-flex w-fit rounded-md px-2 py-0.5 text-xs font-bold ${classes}`}>
      {label}
    </span>
  );
}

export function SourceLink({
  source,
  compact = false,
}: {
  source: string | null;
  compact?: boolean;
}) {
  if (!source) return <span className="text-muted">-</span>;
  if (!/^https?:\/\//i.test(source) || !URL.canParse(source)) {
    return <span className="break-words">{source}</span>;
  }
  const host = new URL(source).hostname.replace(/^www\./, '');
  const title = host.endsWith('jdih.jatimprov.go.id')
    ? 'JDIH Jawa Timur'
    : host === 'jdih.jakarta.go.id'
      ? 'JDIH DKI Jakarta'
      : host;
  return (
    <a
      className="font-semibold break-words text-good underline decoration-good/30 underline-offset-3 hover:decoration-good"
      href={source}
      target="_blank"
      rel="noreferrer"
    >
      {compact ? 'Lihat sumber' : title}
      <ExternalLink className="ml-1 inline size-3 align-[-0.125em]" aria-hidden="true" />
    </a>
  );
}
