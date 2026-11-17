import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Send } from './transactions';
export interface Actions { send: Send; enabled: boolean; busy: boolean }
export function ActionForm({ title, submit, disabled, children, onSubmit, showHeading = true }: { title: string; submit: string; disabled: boolean; children: ReactNode; onSubmit: (data: FormData) => Promise<unknown>; showHeading?: boolean }) {
  const [error, setError] = useState('');
  const errorId = useId();
  const errorRef = useRef<HTMLParagraphElement>(null);
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    try { await onSubmit(new FormData(e.currentTarget)); } catch (e) { setError(e instanceof Error ? e.message : String(e)); requestAnimationFrame(() => errorRef.current?.focus()); }
  }
  const sensitive = /Dar de baja|Revocar|Reemplazar|Pausa/.test(title);
  return <form aria-label={title} aria-describedby={error ? errorId : undefined} onSubmit={handle}>
    {showHeading && <h3>{title}</h3>}
    <fieldset disabled={disabled}>
      {children}
      <button type="submit" className={sensitive ? 'danger' : undefined}>{sensitive && <span aria-hidden="true">⚠ </span>}{submit}</button>
    </fieldset>
    {error && <p id={errorId} ref={errorRef} tabIndex={-1} role="alert">{error}</p>}
  </form>;
}
export const value = (data: FormData, name: string) => String(data.get(name) ?? '');
export function Field({ name, label, placeholder, type = 'text', defaultValue }: { name: string; label: string; placeholder?: string; type?: string; defaultValue?: string }) {
  return <label>{label}<input name={name} required type={type} placeholder={placeholder} defaultValue={defaultValue} autoComplete="off" /></label>;
}
