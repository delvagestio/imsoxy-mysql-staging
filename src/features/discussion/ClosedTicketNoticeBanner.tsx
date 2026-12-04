import React from 'react';
import { CalendarClock, Lock, UserCheck } from 'lucide-react';
import {
  UI_STATUS_MESSAGES,
  UI_TICKET_STATUS_LABELS,
} from '../office-workspace/uiLabels';
import { formatScheduleDateTime } from '../schedules/dateFormat';
import type { DiscussionTicketStatus } from './types';

export interface ClosedTicketNoticeBannerProps {
  status: DiscussionTicketStatus;
  closedAt?: string | null;
  closedByName?: string | null;
  closedNote?: string | null;
}

const CLOSED_STATUS_TITLE: Record<DiscussionTicketStatus, string> = {
  open: UI_TICKET_STATUS_LABELS.open,
  follow_up: UI_TICKET_STATUS_LABELS.follow_up,
  done_feedback: UI_TICKET_STATUS_LABELS.done_feedback,
  ticket_closed: UI_TICKET_STATUS_LABELS.ticket_closed,
};

export const ClosedTicketNoticeBanner: React.FC<ClosedTicketNoticeBannerProps> = ({
  status,
  closedAt = null,
  closedByName = null,
  closedNote = null,
}) => {
  const formattedClosedAt = closedAt ? formatScheduleDateTime(closedAt) : null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="closed-ticket-banner"
      data-closed-status={status}
      className="px-4 py-3 border-b border-slate-200 bg-slate-100/90 text-slate-800 space-y-1.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#1d236e]">
          <span className="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 inline-flex items-center justify-center shrink-0">
            <Lock aria-hidden="true" className="w-3.5 h-3.5" />
          </span>
          <span>{UI_STATUS_MESSAGES.ticketClosedBanner}</span>
        </div>

        <span className="px-2 py-0.5 rounded-full border border-slate-300 bg-white text-[10px] font-semibold text-slate-700">
          Status: {CLOSED_STATUS_TITLE[status]}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-8 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1" data-testid="closed-ticket-timestamp">
          <CalendarClock aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            Waktu penutupan:{' '}
            <span className="font-mono font-semibold text-slate-800">
              {formattedClosedAt || 'Tercatat saat penutupan tiket'}
            </span>
          </span>
        </span>

        {closedByName && (
          <span className="inline-flex items-center gap-1" data-testid="closed-ticket-actor">
            <UserCheck aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>
              Ditutup oleh <span className="font-semibold text-slate-800">{closedByName}</span>
            </span>
          </span>
        )}
      </div>

      {closedNote && (
        <p className="pl-8 text-[11px] text-slate-600 italic">
          Catatan penutupan: {closedNote}
        </p>
      )}
    </div>
  );
};
