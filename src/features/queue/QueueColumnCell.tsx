import React from 'react';
import { CheckCircle2, Clock, Lock, Truck } from 'lucide-react';
import {
  UI_ACTION_LABELS,
  UI_TICKET_STATUS_LABELS,
} from '../office-workspace/uiLabels';
import { formatScheduleDateTime } from '../schedules/dateFormat';
import { OpenDiscussionRoomButton } from './OpenDiscussionRoomButton';
import type { QueueGateStatus, QueueRowItem, QueueTicketStatus } from './types';

export interface QueueColumnCellProps {
  row: QueueRowItem;
  isActiveTicket?: boolean;
  canOpenDiscussionRoom?: boolean;
  onOpenDiscussionRoom?: (row: QueueRowItem) => void;
}

export type QueueCellDisplayModel =
  | {
      mode: 'standard';
      nomorAntrian: string;
      dockLabel?: string;
      gateStatus: QueueGateStatus;
      showConversationPreview: false;
      showOpenDiscussionButton: false;
    }
  | {
      mode: 'follow_up_compact';
      ticketId: string;
      ticketNumber: string;
      showConversationPreview: false;
      showOpenDiscussionButton: true;
    }
  | {
      mode: 'ticket_standard';
      ticketId: string;
      ticketNumber: string;
      ticketStatus: Exclude<QueueTicketStatus, 'follow_up'>;
      nomorAntrian: string;
      category?: string;
      lastMessagePreview?: string;
      messageCount?: number;
      closedByName?: string | null;
      closedAt?: string | null;
      isClosed: boolean;
      showConversationPreview: boolean;
      showOpenDiscussionButton: boolean;
    };

const TICKET_STATUS_LABEL: Record<Exclude<QueueTicketStatus, 'follow_up'>, string> = {
  open: UI_TICKET_STATUS_LABELS.open,
  done_feedback: UI_TICKET_STATUS_LABELS.done_feedback,
  ticket_closed: UI_TICKET_STATUS_LABELS.ticket_closed,
};

const REGULAR_STAGE_LABEL: Record<QueueGateStatus, string> = {
  menunggu_bongkar: 'Antrian Menunggu',
  sedang_bongkar: 'Sedang Bongkar',
  follow_up: 'Tindak Lanjut',
  selesai: 'Antrian Selesai',
};

export function isFollowUpQueueRow(row: QueueRowItem): boolean {
  if (!row.ticket) return false;
  return (
    row.ticket.status === 'follow_up' ||
    (row.gateStatus === 'follow_up' &&
      row.ticket.status !== 'done_feedback' &&
      row.ticket.status !== 'ticket_closed')
  );
}

/**
 * Menentukan tampilan kolom Antrian secara deterministik:
 * - Baris bertiket Follow Up diringkas: hanya nomor tiket dan tombol Buka Ruang Diskusi,
 *   tanpa pratinjau isi percakapan.
 * - Baris status lain (reguler, Open, Done Feedback, Ticket Closed) tetap mempertahankan
 *   rincian antrian, status tiket, kategori, dan ringkasan catatan yang ada sebelumnya.
 */
export function resolveQueueCellDisplay(row: QueueRowItem): QueueCellDisplayModel {
  const { ticket } = row;
  if (!ticket) {
    return {
      mode: 'standard',
      nomorAntrian: row.nomorAntrian,
      dockLabel: row.dockLabel,
      gateStatus: row.gateStatus,
      showConversationPreview: false,
      showOpenDiscussionButton: false,
    };
  }

  if (isFollowUpQueueRow(row)) {
    return {
      mode: 'follow_up_compact',
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      showConversationPreview: false,
      showOpenDiscussionButton: true,
    };
  }

  const nonFollowUpStatus: Exclude<QueueTicketStatus, 'follow_up'> =
    ticket.status === 'done_feedback' || ticket.status === 'ticket_closed'
      ? ticket.status
      : 'open';

  const trimmedPreview = ticket.lastMessagePreview?.trim();

  return {
    mode: 'ticket_standard',
    ticketId: ticket.id,
    ticketNumber: ticket.ticketNumber,
    ticketStatus: nonFollowUpStatus,
    nomorAntrian: row.nomorAntrian,
    category: ticket.category,
    lastMessagePreview: trimmedPreview || undefined,
    messageCount: ticket.messageCount,
    closedByName: ticket.closedByName,
    closedAt: ticket.closedAt,
    isClosed: nonFollowUpStatus !== 'open',
    showConversationPreview: Boolean(trimmedPreview),
    showOpenDiscussionButton: true,
  };
}

export const QueueColumnCell: React.FC<QueueColumnCellProps> = ({
  row,
  isActiveTicket = false,
  canOpenDiscussionRoom = true,
  onOpenDiscussionRoom,
}) => {
  const display = resolveQueueCellDisplay(row);

  if (display.mode === 'standard') {
    return (
      <div className="space-y-1" data-queue-variant="standard">
        <div className="flex items-center gap-1.5">
          <Truck aria-hidden="true" className="w-3.5 h-3.5 text-[#0077d8] shrink-0" />
          <span className="font-mono font-bold text-[#1d236e] text-xs">
            {display.nomorAntrian}
          </span>
        </div>
        <div className="text-[11px] text-slate-600 font-medium">
          {display.dockLabel || REGULAR_STAGE_LABEL[display.gateStatus]}
        </div>
      </div>
    );
  }

  if (display.mode === 'follow_up_compact') {
    return (
      <div
        className="flex flex-col items-start gap-1.5"
        data-queue-variant="follow-up-compact"
        data-has-conversation-preview="false"
      >
        <span
          data-testid="queue-ticket-number"
          className="font-mono font-bold text-[#1d236e] text-xs tracking-tight"
        >
          {display.ticketNumber}
        </span>

        {canOpenDiscussionRoom && (
          <OpenDiscussionRoomButton
            ticketNumber={display.ticketNumber}
            label={UI_ACTION_LABELS.openDiscussionRoom}
            variant="primary"
            isActive={isActiveTicket}
            onClick={() => onOpenDiscussionRoom?.(row)}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className="space-y-1.5 max-w-[260px]"
      data-queue-variant="ticket-default"
      data-has-conversation-preview={display.showConversationPreview ? 'true' : 'false'}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          data-testid="queue-ticket-number"
          className="font-mono font-bold text-[#1d236e] text-xs"
        >
          {display.ticketNumber}
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
            display.isClosed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-sky-50 border-sky-200 text-sky-800'
          }`}
        >
          {display.isClosed ? (
            <CheckCircle2 aria-hidden="true" className="w-3 h-3" />
          ) : (
            <Clock aria-hidden="true" className="w-3 h-3" />
          )}
          {TICKET_STATUS_LABEL[display.ticketStatus]}
        </span>
      </div>

      <div className="text-[11px] text-slate-500">
        Antrian <span className="font-mono font-semibold text-slate-700">{display.nomorAntrian}</span>
        {display.category ? ` · ${display.category}` : ''}
      </div>

      {display.showConversationPreview && display.lastMessagePreview && (
        <p
          data-testid="queue-non-followup-preview"
          className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed"
        >
          {display.lastMessagePreview}
        </p>
      )}

      {display.isClosed && (display.closedByName || display.closedAt) && (
        <div className="inline-flex items-center gap-1 text-[10px] text-slate-500">
          <Lock aria-hidden="true" className="w-3 h-3 text-slate-400 shrink-0" />
          <span>
            Ditutup{display.closedByName ? ` oleh ${display.closedByName}` : ''}
            {display.closedAt ? ` · ${formatScheduleDateTime(display.closedAt)}` : ''}
          </span>
        </div>
      )}

      {canOpenDiscussionRoom && (
        <OpenDiscussionRoomButton
          ticketNumber={display.ticketNumber}
          label={
            display.isClosed
              ? UI_ACTION_LABELS.viewDiscussionHistory
              : UI_ACTION_LABELS.openDiscussionRoom
          }
          variant="subtle"
          isActive={isActiveTicket}
          onClick={() => onOpenDiscussionRoom?.(row)}
        />
      )}
    </div>
  );
};
