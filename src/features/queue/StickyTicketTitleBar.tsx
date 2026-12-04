import React from 'react';
import { ArrowLeft, CheckCircle2, Clock, MessageSquare, X } from 'lucide-react';
import type { QueueTicketStatus } from './types';

export interface StickyTicketTitleBarProps {
  ticketNumber: string;
  status: QueueTicketStatus;
  subtitle?: string;
  onBack?: () => void;
  onClose?: () => void;
}

const STICKY_STATUS_META: Record<
  QueueTicketStatus,
  { label: string; className: string; isClosed: boolean }
> = {
  open: {
    label: 'Open',
    className: 'bg-sky-50 border-sky-200 text-sky-800',
    isClosed: false,
  },
  follow_up: {
    label: 'Follow Up',
    className: 'bg-amber-50 border-amber-200 text-amber-800',
    isClosed: false,
  },
  done_feedback: {
    label: 'Done Feedback',
    className: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    isClosed: true,
  },
  ticket_closed: {
    label: 'Ticket Closed',
    className: 'bg-slate-100 border-slate-300 text-slate-700',
    isClosed: true,
  },
};

export const StickyTicketTitleBar: React.FC<StickyTicketTitleBarProps> = ({
  ticketNumber,
  status,
  subtitle,
  onBack,
  onClose,
}) => {
  const statusMeta = STICKY_STATUS_META[status];

  return (
    <header
      data-sticky-ticket-header="true"
      className="sticky top-0 z-10 px-5 py-3.5 border-b border-slate-200 bg-[#f0f7ff]/95 backdrop-blur-xs shadow-2xs flex flex-wrap items-start justify-between gap-3"
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali ke daftar antrian"
              className="inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Antrian</span>
            </button>
          )}

          <div className="inline-flex items-center gap-1.5 min-w-0">
            <MessageSquare aria-hidden="true" className="w-4 h-4 text-[#0077d8] shrink-0" />
            <h2
              data-testid="sticky-ticket-title"
              className="text-base font-bold font-mono text-[#1d236e] tracking-tight truncate"
            >
              {ticketNumber}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusMeta.className}`}
          >
            {statusMeta.isClosed ? (
              <CheckCircle2 aria-hidden="true" className="w-3 h-3" />
            ) : (
              <Clock aria-hidden="true" className="w-3 h-3" />
            )}
            {statusMeta.label}
          </span>
        </div>

        {subtitle && <p className="text-xs text-slate-600 truncate">{subtitle}</p>}
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={`Tutup Ruang Diskusi ${ticketNumber}`}
          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </header>
  );
};
