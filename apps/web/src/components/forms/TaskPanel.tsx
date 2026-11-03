import { useRef, type ReactNode } from 'react';

// Non-modal disclosure: the surrounding page stays reachable with Tab.
export function TaskPanel({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  const panel = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  return <details ref={panel} open={open} className="task-panel" onKeyDown={e => {
    if (e.key === 'Escape' && panel.current?.open) { e.preventDefault(); e.stopPropagation(); panel.current.open = false; trigger.current?.focus(); }
  }}><summary ref={trigger} onClick={e => {
    if (!(e.currentTarget.parentElement as HTMLDetailsElement).open) requestAnimationFrame(() => {
      panel.current?.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled), button:not(:disabled)')?.focus();
    });
  }}>{title}</summary>{children}</details>;
}
