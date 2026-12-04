import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Paperclip,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { StickyTicketTitleBar } from '../queue/StickyTicketTitleBar';
import { formatFileSize } from '../schedules/asnValidation';
import { formatScheduleDateTime } from '../schedules/dateFormat';
import { DiscussionAttachmentModal } from './DiscussionAttachmentModal';
import { DiscussionGuidanceBanner } from './DiscussionGuidanceBanner';
import {
  DiscussionReplyComposer,
} from './DiscussionReplyComposer';
import type { DiscussionReplySubmitPayload } from './DiscussionReplyComposer';
import {
  isTicketClosedRejectionError,
  simulateSendDiscussionReply,
} from './discussionService';
import {
  MOCK_DISCUSSION_TICKETS,
  isDiscussionTicketClosed,
} from './mockDiscussions';
import { resolveDiscussionPermissions } from './permissions';
import type { DiscussionRolePermissionFlags } from './permissions';
import type {
  DiscussionAttachment,
  DiscussionMessage,
  DiscussionPermissions,
  DiscussionTicket,
  DiscussionTicketFilter,
  DiscussionTicketStatus,
} from './types';

export interface DiscussionRoomPageProps {
  initialTickets?: DiscussionTicket[];
  initialSelectedTicketId?: string | null;
  currentUserId?: string;
  currentUserName?: string;
  currentUserRole?: string;
  rolePermissions?: DiscussionRolePermissionFlags | null;
  permissions?: Partial<DiscussionPermissions>;
  simulateRemoteTicketClosed?: boolean;
  onSendReply?: (
    payload: DiscussionReplySubmitPayload
  ) => Promise<DiscussionMessage | void> | DiscussionMessage | void;
  onCloseTicket?: (ticket: DiscussionTicket) => Promise<void> | void;
  onOpenAttachment?: (
    attachment: DiscussionAttachment,
    ticket: DiscussionTicket
  ) => void;
  onBackToQueue?: () => void;
  renderComposer?: (context: {
    ticket: DiscussionTicket;
    isClosed: boolean;
    canReply: boolean;
  }) => React.ReactNode;
}

const STATUS_BADGE: Record<
  DiscussionTicketStatus,
  { label: string; className: string }
> = {
  open: {
    label: 'Open',
    className: 'bg-sky-50 border-sky-200 text-sky-800',
  },
  follow_up: {
    label: 'Follow Up',
    className: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  done_feedback: {
    label: 'Done Feedback',
    className: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
  ticket_closed: {
    label: 'Ticket Closed',
    className: 'bg-slate-100 border-slate-300 text-slate-700',
  },
};

export const DiscussionRoomPage: React.FC<DiscussionRoomPageProps> = ({
  initialTickets = MOCK_DISCUSSION_TICKETS,
  initialSelectedTicketId,
  currentUserId = 'usr-admin-01',
  currentUserName = 'Rina Kusuma',
  currentUserRole = 'Admin Inbound',
  rolePermissions = null,
  permissions,
  simulateRemoteTicketClosed = false,
  onSendReply,
  onCloseTicket,
  onOpenAttachment,
  onBackToQueue,
  renderComposer,
}) => {
  const [tickets, setTickets] = useState<DiscussionTicket[]>(initialTickets);
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    () => initialSelectedTicketId || initialTickets[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<DiscussionTicketFilter>('all');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{
    attachment: DiscussionAttachment;
    ticket: DiscussionTicket;
  } | null>(null);

  const effectivePermissions: DiscussionPermissions = useMemo(
    () =>
      resolveDiscussionPermissions({
        role: currentUserRole,
        rolePermissions,
        overrides: permissions,
      }),
    [currentUserRole, rolePermissions, permissions]
  );

  const summary = useMemo(() => {
    const total = tickets.length;
    const closed = tickets.filter((t) => isDiscussionTicketClosed(t.status)).length;
    const active = total - closed;
    return { total, active, closed };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((ticket) => {
      const closed = isDiscussionTicketClosed(ticket.status);
      if (statusFilter === 'active' && closed) return false;
      if (statusFilter === 'closed' && !closed) return false;
      if (q) {
        const hay = [
          ticket.ticketNumber,
          ticket.nomorPo,
          ticket.nomorIn,
          ticket.namaSupplier,
          ticket.noPolisi,
          ticket.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, searchQuery, statusFilter]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? filteredTickets[0] ?? null,
    [tickets, selectedTicketId, filteredTickets]
  );

  const isActiveTicketClosed = activeTicket
    ? isDiscussionTicketClosed(activeTicket.status)
    : false;

  const activeAttachmentCount = useMemo(
    () =>
      activeTicket
        ? activeTicket.messages.reduce((acc, m) => acc + m.attachments.length, 0)
        : 0,
    [activeTicket]
  );

  const handleOpenAttachment = (
    attachment: DiscussionAttachment,
    ticket: DiscussionTicket
  ) => {
    if (onOpenAttachment) {
      onOpenAttachment(attachment, ticket);
      return;
    }
    setPreviewAttachment({ attachment, ticket });
  };

  const handleSubmitReply = async (payload: DiscussionReplySubmitPayload) => {
    const targetTicket = tickets.find((t) => t.id === payload.ticketId);
    if (!targetTicket || isDiscussionTicketClosed(targetTicket.status)) {
      setReplyError('Tiket sudah ditutup — balasan tidak dapat dikirim.');
      return;
    }
    if (!effectivePermissions.canReplyChat) {
      setReplyError('Peran Anda tidak memiliki izin untuk mengirim balasan.');
      return;
    }

    setIsSendingReply(true);
    setReplyError(null);
    try {
      const appendedMessage = onSendReply
        ? ((await onSendReply(payload)) ?? {
            id: `dmsg-local-${Date.now()}`,
            ticketId: payload.ticketId,
            senderId: currentUserId,
            senderName: currentUserName,
            senderRole: currentUserRole,
            message: payload.message,
            attachments: payload.attachments,
            createdAt: new Date().toISOString(),
          })
        : await simulateSendDiscussionReply(payload, {
            ticket: targetTicket,
            currentUserId,
            currentUserName,
            currentUserRole,
            simulateRemoteTicketClosed,
          });

      setTickets((prev) =>
        prev.map((ticket) =>
          ticket.id === payload.ticketId
            ? { ...ticket, messages: [...ticket.messages, appendedMessage] }
            : ticket
        )
      );
    } catch (err) {
      if (isTicketClosedRejectionError(err)) {
        const closedAt = err.closedAt || new Date().toISOString();
        const closedByName = err.closedByName || 'Admin Inbound';
        const nextStatus = err.ticketStatus || 'done_feedback';

        setTickets((prev) =>
          prev.map((ticket) =>
            ticket.id === payload.ticketId
              ? {
                  ...ticket,
                  status: nextStatus,
                  closedAt: ticket.closedAt || closedAt,
                  closedByName: ticket.closedByName || closedByName,
                }
              : ticket
          )
        );
        setReplyError(err.message);
      } else {
        setReplyError(
          err instanceof Error
            ? err.message
            : 'Gagal mengirim balasan. Silakan coba lagi.'
        );
      }
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleCloseActiveTicket = async () => {
    if (!activeTicket || isActiveTicketClosed || !effectivePermissions.canCloseTicket) {
      return;
    }
    setReplyError(null);
    const closedAt = new Date().toISOString();
    if (onCloseTicket) {
      await onCloseTicket(activeTicket);
    }
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === activeTicket.id
          ? {
              ...ticket,
              status: 'done_feedback',
              closedAt,
              closedByName: currentUserName,
              closedNote: 'Tiket ditandai selesai oleh petugas berizin.',
              messages: [
                ...ticket.messages,
                {
                  id: `dmsg-close-${Date.now()}`,
                  ticketId: ticket.id,
                  senderId: currentUserId,
                  senderName: currentUserName,
                  senderRole: currentUserRole,
                  message: 'Tiket ditutup dengan status Done Feedback / Ticket Closed.',
                  attachments: [],
                  createdAt: closedAt,
                  isSystemEvent: true,
                },
              ],
            }
          : ticket
      )
    );
  };

  return (
    <section
      aria-label="Halaman Ruang Diskusi Tindak Lanjut"
      className="w-full space-y-4 text-slate-800"
    >
      {/* Header Halaman */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquare aria-hidden="true" className="w-5 h-5 text-[#0077d8]" />
            <h1 className="text-lg font-bold text-[#1d236e]">Ruang Diskusi Tindak Lanjut</h1>
          </div>
          <p className="text-xs text-slate-500">
            Baca riwayat percakapan per tiket, periksa lampiran lama, dan balas tiket yang masih aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
            {summary.active} Aktif
          </span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold">
            {summary.closed} Tertutup
          </span>
          {activeTicket && !isActiveTicketClosed && effectivePermissions.canCloseTicket && (
            <button
              type="button"
              data-action="close-discussion-ticket"
              onClick={handleCloseActiveTicket}
              className="inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
            >
              <Lock aria-hidden="true" className="w-3.5 h-3.5 text-slate-600" />
              Tutup Tiket
            </button>
          )}
        </div>
      </header>

      {!effectivePermissions.canViewDiscussion ? (
        <div
          role="alert"
          data-testid="discussion-access-denied"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-6 flex items-start gap-3 text-xs text-amber-900"
        >
          <ShieldAlert aria-hidden="true" className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm">Akses Ruang Diskusi Dibatasi</p>
            <p>
              Peran {currentUserRole} tidak memiliki izin untuk membuka Ruang Diskusi tindak lanjut.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <DiscussionGuidanceBanner
            canReplyChat={effectivePermissions.canReplyChat}
            canCloseTicket={effectivePermissions.canCloseTicket}
          />
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col lg:flex-row min-h-[560px]">
        {/* Sidebar Daftar Tiket */}
        <aside
          aria-label="Daftar tiket ruang diskusi"
          className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 flex flex-col shrink-0"
        >
          <div className="p-3 border-b border-slate-200 bg-white space-y-2.5">
            <label className="relative block">
              <span className="sr-only">Cari tiket diskusi</span>
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor tiket, PO, supplier..."
                className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
              />
            </label>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
              {(
                [
                  { id: 'all', label: `Semua (${summary.total})` },
                  { id: 'active', label: `Aktif (${summary.active})` },
                  { id: 'closed', label: `Tutup (${summary.closed})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[30px] rounded-lg px-2 transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#1d236e] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2 space-y-1.5 overflow-y-auto max-h-64 lg:max-h-[480px]">
            {filteredTickets.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6 px-3">
                Tidak ada tiket yang cocok dengan filter saat ini.
              </p>
            ) : (
              filteredTickets.map((ticket) => {
                const isSelected = activeTicket?.id === ticket.id;
                const closed = isDiscussionTicketClosed(ticket.status);
                const badge = STATUS_BADGE[ticket.status];
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    data-ticket-id={ticket.id}
                    onClick={() => {
                      setSelectedTicketId(ticket.id);
                      setReplyError(null);
                    }}
                    className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#f0f7ff] border-[#0077d8]/50 shadow-2xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs text-[#1d236e] truncate">
                        {ticket.ticketNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${badge.className}`}
                      >
                        {closed ? (
                          <Lock aria-hidden="true" className="w-2.5 h-2.5" />
                        ) : (
                          <Clock aria-hidden="true" className="w-2.5 h-2.5" />
                        )}
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      {ticket.namaSupplier}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{ticket.category}</span>
                      <span className="font-mono shrink-0">{ticket.messages.length} pesan</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Panel Utama Percakapan */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center text-xs text-slate-500">
              Pilih tiket dari daftar di sebelah kiri untuk membuka Ruang Diskusi.
            </div>
          ) : (
            <>
              {/* Area Gulir Riwayat Percakapan + Judul Tiket Lengket */}
              <div
                data-testid="discussion-scroll-region"
                data-history-readable="true"
                className="flex-1 overflow-y-auto max-h-[440px] bg-slate-50/50"
              >
                <StickyTicketTitleBar
                  ticketNumber={activeTicket.ticketNumber}
                  status={activeTicket.status}
                  subtitle={`${activeTicket.namaSupplier} (${activeTicket.noPolisi}) · PO ${activeTicket.nomorPo} · ${activeTicket.category}`}
                  onBack={onBackToQueue}
                />

                {isActiveTicketClosed && (
                  <div
                    data-testid="discussion-readonly-history-bar"
                    className="mx-5 mt-4 px-3.5 py-2 rounded-xl border border-sky-200 bg-[#f0f7ff] text-[11px] text-[#1d236e] flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <BookOpen aria-hidden="true" className="w-3.5 h-3.5 text-[#0077d8]" />
                      Mode baca riwayat utuh — seluruh percakapan tetap dapat digulir
                    </span>
                    <span className="font-mono text-slate-600">
                      {activeTicket.messages.length} pesan · {activeAttachmentCount} lampiran dapat dibuka
                    </span>
                  </div>
                )}

                <div className="p-5 space-y-3">
                  {activeTicket.messages.map((msg) => (
                    <article
                      key={msg.id}
                      data-testid="discussion-message-item"
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        msg.isSystemEvent
                          ? 'bg-emerald-50/60 border-emerald-200'
                          : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {msg.isSystemEvent && (
                            <CheckCircle2
                              aria-hidden="true"
                              className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            />
                          )}
                          <span className="text-xs font-bold text-[#1d236e]">
                            {msg.senderName}
                          </span>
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

                      {msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.attachments.map((att) => {
                            const isPdf = att.mimeType === 'application/pdf';
                            return (
                              <button
                                key={att.id}
                                type="button"
                                data-action="open-discussion-attachment"
                                onClick={() => handleOpenAttachment(att, activeTicket)}
                                aria-label={`Buka lampiran ${att.fileName}`}
                                className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#f0f7ff] hover:border-[#0077d8]/40 text-[11px] font-medium text-slate-700 cursor-pointer"
                              >
                                {isPdf ? (
                                  <FileText
                                    aria-hidden="true"
                                    className="w-3.5 h-3.5 text-rose-600 shrink-0"
                                  />
                                ) : (
                                  <ImageIcon
                                    aria-hidden="true"
                                    className="w-3.5 h-3.5 text-[#0077d8] shrink-0"
                                  />
                                )}
                                <span className="truncate max-w-[200px]">{att.fileName}</span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  ({formatFileSize(att.sizeBytes)})
                                </span>
                                <Paperclip
                                  aria-hidden="true"
                                  className="w-3 h-3 text-slate-400 shrink-0"
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>

              {/* Slot Composer Balasan */}
              {renderComposer ? (
                renderComposer({
                  ticket: activeTicket,
                  isClosed: isActiveTicketClosed,
                  canReply: effectivePermissions.canReplyChat && !isActiveTicketClosed,
                })
              ) : (
                <DiscussionReplyComposer
                  ticket={activeTicket}
                  canReply={effectivePermissions.canReplyChat}
                  isSending={isSendingReply}
                  errorMessage={replyError}
                  onSubmitReply={handleSubmitReply}
                />
              )}
            </>
          )}
        </div>
      </div>
        </div>
      )}
      {previewAttachment && (
        <DiscussionAttachmentModal
          attachment={previewAttachment.attachment}
          ticket={previewAttachment.ticket}
          onClose={() => setPreviewAttachment(null)}
        />
      )}
    </section>
  );
};
