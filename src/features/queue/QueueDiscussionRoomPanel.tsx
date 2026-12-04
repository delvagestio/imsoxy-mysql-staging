import React, { useEffect, useState } from 'react';
import { Lock, Send } from 'lucide-react';
import { formatScheduleDateTime } from '../schedules/dateFormat';
import { MOCK_DISCUSSION_MESSAGES } from './mockQueue';
import { StickyTicketTitleBar } from './StickyTicketTitleBar';
import type {
  MockDiscussionMessage,
  QueueRowItem,
  QueueTicketStatus,
} from './types';

export interface QueueDiscussionRoomPanelProps {
  row: QueueRowItem;
  currentUserName?: string;
  currentUserRole?: string;
  initialMessages?: MockDiscussionMessage[];
  onClose: () => void;
}

const STATUS_BADGE_META: Record<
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

export const QueueDiscussionRoomPanel: React.FC<QueueDiscussionRoomPanelProps> = ({
  row,
  currentUserName = 'Admin Inbound',
  currentUserRole = 'Admin Inbound',
  initialMessages,
  onClose,
}) => {
  const ticket = row.ticket;
  const ticketId = ticket?.id ?? row.id;

  const [messages, setMessages] = useState<MockDiscussionMessage[]>(
    () => initialMessages ?? MOCK_DISCUSSION_MESSAGES[ticketId] ?? []
  );
  const [draft, setDraft] = useState('');

  useEffect(() => {
    setMessages(initialMessages ?? MOCK_DISCUSSION_MESSAGES[ticketId] ?? []);
    setDraft('');
  }, [ticketId, initialMessages]);

  if (!ticket) {
    return null;
  }

  const statusMeta = STATUS_BADGE_META[ticket.status];
  const isLocked = statusMeta.isClosed;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isLocked) return;

    const nextMsg: MockDiscussionMessage = {
      id: `msg-local-${Date.now()}`,
      ticketId: ticket.id,
      senderName: currentUserName,
      senderRole: currentUserRole,
      message: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, nextMsg]);
    setDraft('');
  };

  return (
    <section
      role="region"
      aria-label={`Ruang Diskusi Tiket ${ticket.ticketNumber}`}
      data-testid="mock-discussion-room"
      data-ticket-number={ticket.ticketNumber}
      className="rounded-2xl border border-sky-200 bg-white shadow-md overflow-hidden flex flex-col"
    >
      {/* Viewport Gulir dengan Judul Nomor Tiket Lengket di Atas */}
      <div className="max-h-[460px] overflow-y-auto bg-slate-50/50">
        <StickyTicketTitleBar
          ticketNumber={ticket.ticketNumber}
          status={ticket.status}
          subtitle={`${row.namaSupplier} (${row.noPolisi}) · PO ${row.nomorPo}${
            ticket.category ? ` · ${ticket.category}` : ''
          }`}
          onBack={onClose}
          onClose={onClose}
        />

        {/* Riwayat Percakapan Tiruan */}
        <div className="p-5 space-y-3">
          {messages.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              Belum ada pesan pada tiket {ticket.ticketNumber}.
            </p>
          ) : (
            messages.map((msg) => (
              <article
                key={msg.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-[#1d236e]">{msg.senderName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-semibold text-sky-800">
                      {msg.senderRole}
                    </span>
                  </div>
                  <time className="text-[11px] font-mono text-slate-400">
                    {formatScheduleDateTime(msg.createdAt)}
                  </time>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {msg.message}
                </p>
              </article>
            ))
          )}
        </div>
      </div>

      {/* Penanda Tiket Tertutup */}
      {isLocked && (
        <div
          role="status"
          className="px-5 py-2.5 border-t border-slate-200 bg-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700"
        >
          <div className="inline-flex items-center gap-2 font-semibold">
            <Lock aria-hidden="true" className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span>Tiket sudah ditutup — balasan tidak dapat dikirim.</span>
          </div>
          {ticket.closedAt && (
            <span className="text-[11px] text-slate-500">
              Ditutup {formatScheduleDateTime(ticket.closedAt)}
              {ticket.closedByName ? ` oleh ${ticket.closedByName}` : ''}
            </span>
          )}
        </div>
      )}

      {/* Formulir Balasan Tiruan */}
      <form
        onSubmit={handleSend}
        className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isLocked}
          placeholder={
            isLocked
              ? 'Tiket sudah ditutup — kolom balasan dinonaktifkan'
              : `Tulis balasan untuk tiket ${ticket.ticketNumber}...`
          }
          aria-label={`Balas tiket ${ticket.ticketNumber}`}
          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
        />
        <button
          type="submit"
          disabled={isLocked || !draft.trim()}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0077d8] hover:bg-[#005fa8] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {isLocked ? (
            <Lock aria-hidden="true" className="w-3.5 h-3.5" />
          ) : (
            <Send aria-hidden="true" className="w-3.5 h-3.5" />
          )}
          <span>{isLocked ? 'Terkunci' : 'Kirim'}</span>
        </button>
      </form>
    </section>
  );
};
