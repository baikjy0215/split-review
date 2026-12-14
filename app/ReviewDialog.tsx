import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  wide?: boolean;
}

export default function ReviewDialog({ title, onClose, children, busy, wide }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    (dialog.querySelector('input') ?? dialog.querySelector('h2'))?.focus();
    return () => dialog.close();
  }, []);

  return <dialog className={wide ? 'wide' : undefined} ref={modal} aria-labelledby="dialog-title"
    onCancel={event => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
    <div className="between">
      <h2 id="dialog-title" tabIndex={-1}>{title}</h2>
      <button type="button" className="quiet" aria-label="Close" disabled={busy} onClick={onClose}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
    {children}
  </dialog>;
}
