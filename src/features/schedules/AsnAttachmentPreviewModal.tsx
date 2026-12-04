import React, { useState } from 'react';
import {
  Download,
  FileText,
  Image as ImageIcon,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatFileSize } from './asnValidation';
import { formatScheduleDate, formatScheduleDateTime } from './dateFormat';
import type { InboundAsn, InboundScheduleRow } from './types';

export interface AsnAttachmentPreviewModalProps {
  asn: InboundAsn;
  schedule: InboundScheduleRow;
  previewUrl?: string | null;
  onDownload?: (asn: InboundAsn) => void;
  onClose: () => void;
}

const MIN_ZOOM = 75;
const MAX_ZOOM = 150;
const ZOOM_STEP = 25;

export const AsnAttachmentPreviewModal: React.FC<AsnAttachmentPreviewModalProps> = ({
  asn,
  schedule,
  previewUrl = null,
  onDownload,
  onClose,
}) => {
  const [zoomPercent, setZoomPercent] = useState(100);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const isPdf = asn.mimeType === 'application/pdf';

  const handleZoomOut = () => setZoomPercent((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
  const handleZoomIn = () => setZoomPercent((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));

  const handleDownload = () => {
    if (onDownload) {
      onDownload(asn);
      return;
    }
    setDownloadNotice(`Simulasi unduh berkas ${asn.fileName} dimulai.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau lampiran ASN ${asn.fileName}`}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden">
        {/* Toolbar */}
        <header className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isPdf ? (
              <FileText aria-hidden="true" className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <ImageIcon aria-hidden="true" className="w-5 h-5 text-[#0077d8] shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#1d236e] truncate">{asn.fileName}</h2>
              <p className="text-[11px] text-slate-500 truncate">
                ASN {asn.nomorAsn} · PO {schedule.nomorPo}
                {asn.sizeBytes ? ` · ${formatFileSize(asn.sizeBytes)}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomPercent <= MIN_ZOOM}
              aria-label="Perkecil pratinjau"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="min-w-[48px] text-center text-xs font-mono font-semibold text-slate-700">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomPercent >= MAX_ZOOM}
              aria-label="Perbesar pratinjau"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="ml-1 inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau lampiran ASN"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {downloadNotice && (
          <div
            role="status"
            className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800"
          >
            {downloadNotice}
          </div>
        )}

        {/* Area Pratinjau */}
        <div className="flex-1 overflow-auto bg-slate-100 p-6 flex items-start justify-center">
          {previewUrl && !isPdf ? (
            <img
              src={previewUrl}
              alt={asn.fileName}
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
                    Advance Shipping Notice (Pratinjau Tiruan)
                  </div>
                  <div className="text-base font-bold text-[#1d236e] font-mono mt-0.5">
                    {asn.nomorAsn}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-mono text-[11px] font-semibold">
                  {isPdf ? 'PDF · Hal 1/1' : 'GAMBAR'}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                <div>
                  <dt className="text-[11px] text-slate-500">Nomor PO</dt>
                  <dd className="font-mono font-semibold text-slate-800">{schedule.nomorPo}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Nomor IN</dt>
                  <dd className="font-mono font-semibold text-slate-800">{schedule.nomorIn}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Supplier</dt>
                  <dd className="font-semibold text-slate-800">{schedule.namaSupplier}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Tanggal ASN</dt>
                  <dd className="font-semibold text-slate-800">
                    {formatScheduleDate(asn.tanggalAsn)}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">Catatan Lampiran</div>
                <p className="text-slate-700">
                  {asn.catatan || 'Tidak ada catatan tambahan pada dokumen ASN ini.'}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Diisi oleh {asn.filledByName}</span>
                <span>{formatScheduleDateTime(asn.updatedAt || asn.filledAt)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
