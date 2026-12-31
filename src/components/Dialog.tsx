import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { registerDialog } from '../lib/backNav';

/**
 * Modal dialog: takes the focus, keeps it inside, and closes with Escape, the system back button
 * and (unless `keepOnBackdrop`) a tap next to it.
 */
export default function Dialog({
  title,
  onClose,
  className,
  keepOnBackdrop,
  children,
}: {
  title: string;
  onClose: () => void;
  className?: string;
  keepOnBackdrop?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => registerDialog(() => close.current()), []);
  // The box itself gets the focus, not a button: a player still hitting keys must not trigger anything
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]') ?? [])];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === box.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="overlay" onKeyDown={onKeyDown} onClick={(e) => !keepOnBackdrop && e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`dialog stack ${className ?? ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
