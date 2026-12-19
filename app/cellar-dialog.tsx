import { useLayoutEffect, useRef, type ReactNode } from 'react';

type Props = {
  label: string;
  close?: () => void;
  children: ReactNode;
  className?: string;
  dismissOutside?: boolean;
};

// The browser manages focus containment, focus restoration and stacked dialogs.
// Keep dismissal in React so busy forms can decline Escape and backdrop clicks.
export default function CellarDialog({ label, close, children, className = '', dismissOutside = true }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} aria-label={label} className={'overlay ' + className}
    closedby={close ? undefined : 'none'}
    onKeyDown={event => {
      // Older browsers may ignore closedby and force a close on repeated Escape.
      if (!close && event.key === 'Escape') event.preventDefault();
    }}
    onCancel={event => {
      event.stopPropagation(); // Escape should close only the innermost dialog.
      event.preventDefault();
      close?.();
    }}
    onClick={event => {
      if (dismissOutside && event.target === event.currentTarget) close?.();
    }}>{children}</dialog>;
}
