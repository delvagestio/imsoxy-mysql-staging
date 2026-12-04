import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatFileSize } from '../schedules/asnValidation';
import { formatScheduleDateTime } from '../schedules/dateFormat';
import type { DiscussionAttachment, DiscussionTicket } from './types';

export interface DiscussionAttachmentModalProps {
  attachment: DiscussionAttachment;
  ticket: DiscussionTicket;
  onDownload?: (attachment: DiscussionAttachment, ticket: DiscussionTicket) => void;
  onClose: () => void;
}

const MIN_ZOOM = 75;
const MAX_ZOOM = 150;
const ZOOM_STEP = 25;

export const DiscussionAttachmentModal: React.FC<DiscussionAttachmentModalProps> = ({
  attachment,
  ticket,
  onDownload,
  onClose,
}) => {
  const [zoomPercent, setZoomPercent] = useState(100);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
  const isPdf = attachment.mimeType === 'application/pdf';

  const handleDownload = () => {
    if (onDownload) {
      onDownload(attachment, ticket);
      return;
    }
    setDownloadMessage(`Salinan ${attachment.fileName} siap diunduh dari riwayat diskusi.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau lampiran diskusi ${attachment.fileName}`}
      data-testid="discussion-attachment-modal"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden">
        <header className="px-4 py-3 border-b border-slate-200 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isPdf ? (
              <FileText aria-hidden="true" className="w-5 h-5 text-rose-300 shrink-0" />
            ) : (
              <ImageIcon aria-hidden="true" className="w-5 h-5 text-sky-300 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">{attachment.fileName}</h2>
              <p className="text-[11px] text-slate-300 truncate">
                Tiket {ticket.ticketNumber} · PO {ticket.nomorPo} ·{' '}
                {formatFileSize(attachment.sizeBytes)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
              disabled={zoomPercent <= MIN_ZOOM}
              aria-label="Perkecil lampiran"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="min-w-[44px] text-center text-xs font-mono font-semibold text-slate-100">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
              disabled={zoomPercent >= MAX_ZOOM}
              aria-label="Perbesar lampiran"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="ml-1 inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 rounded-lg bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
            >
              <Download aria-hidden="true" className="w-3.5 h-3.5" />
              Unduh
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau lampiran diskusi"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {downloadMessage && (
          <div
            role="status"
            className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800 flex items-center gap-2"
          >
            <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{downloadMessage}</span>
          </div>
        )}

        <div className="flex-1 overflow-auto bg-slate-100 p-6 flex items-start justify-center">
          {attachment.previewUrl && !isPdf ? (
            <img
              src={attachment.previewUrl}
              alt={attachment.fileName}
              style={{ width: `${zoomPercent}%` }}
              className="max-w-none rounded-xl border border-slate-200 bg-white shadow-sm"
            />
          ) : (
            <div
              style={{
                transform: `scale(${zoomPercent / 100})`,
                transformOrigin: 'top center',
              }}
              className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-4 text-xs text-slate-700 transition-transform"
            >
              <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0077d8]">
                    Arsip Lampiran Ruang Diskusi
                  </div>
                  <div className="text-base font-bold font-mono text-[#1d236e] mt-0.5">
                    {attachment.fileName}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-mono text-[11px] font-semibold">
                  {isPdf ? 'PDF' : 'GAMBAR'}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                <div>
                  <dt className="text-[11px] text-slate-500">Nomor Tiket</dt>
                  <dd className="font-mono font-semibold text-slate-800">{ticket.ticketNumber}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Nomor PO</dt>
                  <dd className="font-mono font-semibold text-slate-800">{ticket.nomorPo}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Supplier</dt>
                  <dd className="font-semibold text-slate-800">{ticket.namaSupplier}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Ukuran Berkas</dt>
                  <dd className="font-mono font-semibold text-slate-800">
                    {formatFileSize(attachment.sizeBytes)}
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] text-slate-500">
                Lampiran riwayat ini tetap dapat diperiksa dan diunduh meskipun tiket sudah ditutup.
                {ticket.closedAt ? ` Tiket ditutup pada ${formatScheduleDateTime(ticket.closedAt)}.` : ''}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
