import { CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import type { VerificationStatus } from '../types/database';

interface VerificationLabelProps {
  status: VerificationStatus;
  className?: string;
}

export function VerificationLabel({ status, className = '' }: VerificationLabelProps) {
  if (status === 'Verified') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 ${className}`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Verified</span>
      </span>
    );
  }

  if (status === 'Pending verification') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 ${className}`}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Pending verification</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 ${className}`}
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Information unavailable</span>
    </span>
  );
}
