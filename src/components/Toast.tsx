import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div className="toast-banner no-print" role="status" aria-live="polite">
      <CheckCircle2 size={17} />
      <span>{message}</span>
    </div>
  );
}
