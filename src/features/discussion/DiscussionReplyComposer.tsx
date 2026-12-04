import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Lock, Paperclip, Send, X } from 'lucide-react';
import { ClosedTicketNoticeBanner } from './ClosedTicketNoticeBanner';
import { isDiscussionTicketClosed } from './mockDiscussions';
import type { DiscussionAttachment, DiscussionTicket } from './types';

export interface DiscussionReplySubmitPayload {
  ticketId: string;
  message: string;
  attachments: DiscussionAttachment[];
}

export interface DiscussionReplyComposerProps {
  ticket: DiscussionTicket;
  canReply?: boolean;
  isSending?: boolean;
  errorMessage?: string | null;
  lockNoticeSlot?: React.ReactNode;
  onSubmitReply: (payload: DiscussionReplySubmitPayload) => Promise<void> | void;
}

export interface ReplyBoxState {
  isClosed: boolean;
  isDisabled: boolean;
  reason: 'ticket_closed' | 'no_permission' | 'active';
}

export function resolveReplyBoxState(
  ticket: DiscussionTicket,
  canReply: boolean
): ReplyBoxState {
  const isClosed = isDiscussionTicketClosed(ticket.status);
  if (isClosed) {
    return { isClosed: true, isDisabled: true, reason: 'ticket_closed' };
  }
  if (!canReply) {
    return { isClosed: false, isDisabled: true, reason: 'no_permission' };
  }
  return { isClosed: false, isDisabled: false, reason: 'active' };
}

export const DiscussionReplyComposer: React.FC<DiscussionReplyComposerProps> = ({
  ticket,
  canReply = true,
  isSending = false,
  errorMessage = null,
  lockNoticeSlot,
  onSubmitReply,
}) => {
  const [draftText, setDraftText] = useState('');
  const [pendingFiles, setPendingFiles] = useState<DiscussionAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const boxState = resolveReplyBoxState(ticket, canReply);
  const inputDisabled = boxState.isDisabled || isSending;

  useEffect(() => {
    setDraftText('');
    setPendingFiles([]);
  }, [ticket.id, boxState.isClosed]);

  const handleAttachFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (inputDisabled) return;
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const mapped: DiscussionAttachment[] = files.map((file, idx) => ({
      id: `att-local-${Date.now()}-${idx}`,
      mediaObjectId: `media-local-${Date.now()}-${idx}`,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size || 0,
    }));

    setPendingFiles((prev) => [...prev, ...mapped]);
    event.target.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setPendingFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inputDisabled) return;
    const trimmed = draftText.trim();
    if (!trimmed && pendingFiles.length === 0) return;

    await onSubmitReply({
      ticketId: ticket.id,
      message: trimmed,
      attachments: pendingFiles,
    });
    setDraftText('');
    setPendingFiles([]);
  };

  return (
    <div
      data-testid="discussion-reply-composer"
      data-reply-locked={boxState.isClosed ? 'true' : 'false'}
      data-ticket-status={ticket.status}
      className="border-t border-slate-200 bg-white"
    >
      {lockNoticeSlot ??
        (boxState.isClosed && (
          <ClosedTicketNoticeBanner
            status={ticket.status}
            closedAt={ticket.closedAt}
            closedByName={ticket.closedByName}
            closedNote={ticket.closedNote}
          />
        ))}

      {errorMessage && (
        <div
          role="alert"
          className="mx-4 mt-3 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-medium text-rose-800"
        >
          {errorMessage}
        </div>
      )}

      {!boxState.isDisabled && pendingFiles.length > 0 && (
        <div className="px-4 pt-3 flex flex-wrap gap-2">
          {pendingFiles.map((file) => (
            <span
              key={file.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f0f7ff] border border-sky-200 text-[11px] font-medium text-[#1d236e]"
            >
              <Paperclip aria-hidden="true" className="w-3 h-3 text-[#0077d8]" />
              <span className="truncate max-w-[180px]">{file.fileName}</span>
              <button
                type="button"
                onClick={() => handleRemoveAttachment(file.id)}
                aria-label={`Hapus lampiran ${file.fileName}`}
                className="text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
        <div className="flex-1 flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="application/pdf,image/jpeg,image/png,image/webp"
            disabled={inputDisabled}
            onChange={handleAttachFiles}
            className="hidden"
          />

          <button
            type="button"
            disabled={inputDisabled}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Lampirkan berkas balasan"
            title={
              boxState.isClosed
                ? 'Lampiran dinonaktifkan karena tiket sudah ditutup'
                : 'Lampirkan berkas PDF atau gambar'
            }
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Paperclip aria-hidden="true" className="w-4 h-4" />
          </button>

          <input
            type="text"
            data-testid="discussion-reply-input"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            disabled={inputDisabled}
            readOnly={boxState.isClosed}
            aria-disabled={inputDisabled}
            aria-label={`Kotak balasan untuk tiket ${ticket.ticketNumber}`}
            placeholder={
              boxState.isClosed
                ? 'Tiket sudah ditutup — kolom balasan dinonaktifkan'
                : boxState.reason === 'no_permission'
                  ? 'Peran Anda hanya dapat membaca riwayat diskusi'
                  : `Tulis balasan untuk tiket ${ticket.ticketNumber}...`
            }
            className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8] disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:cursor-not-allowed"
          />
        </div>

        <button
          type="submit"
          data-testid="discussion-reply-submit"
          disabled={inputDisabled || (!draftText.trim() && pendingFiles.length === 0)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0077d8] hover:bg-[#005fa8] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          {boxState.isClosed ? (
            <>
              <Lock aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Terkunci</span>
            </>
          ) : isSending ? (
            <>
              <Loader2 aria-hidden="true" className="w-3.5 h-3.5 animate-spin" />
              <span>Mengirim...</span>
            </>
          ) : (
            <>
              <Send aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Kirim Balasan</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
