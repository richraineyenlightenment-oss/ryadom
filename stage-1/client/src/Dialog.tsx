import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Dialog({ title, onClose, children, small }: { title: string; onClose: () => void; children: ReactNode; small?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const back = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => { dialog.close(); back?.focus?.(); };
  }, []);
  // Escape ловим на всём окне: после отключения кнопки «Отправить» фокус может оказаться вне диалога.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || [...document.querySelectorAll('dialog[open]')].at(-1) !== ref.current) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <dialog ref={ref} className={small ? 'small' : undefined} aria-labelledby={id}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="close" onClick={onClose} aria-label="Закрыть">×</button>
      </header>
      {children}
    </dialog>
  );
}

export function Confirm({ title, text, action, busy, error, onYes, onNo }: {
  title: string; text: string; action: string; busy?: boolean; error?: string | null; onYes: () => void; onNo: () => void;
}) {
  return (
    <Dialog title={title} onClose={onNo} small>
      <p>{text}</p>
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="row end">
        <button type="button" className="quiet" onClick={onNo}>Оставить</button>
        <button type="button" className="solid" onClick={onYes} disabled={busy}>{action}</button>
      </div>
    </Dialog>
  );
}
