import React from 'react';
import {
  Calendar,
  Eye,
  FilePenLine,
  FileText,
  Image as ImageIcon,
  StickyNote,
  X,
} from 'lucide-react';
import { AsnAuditTrail } from './AsnAuditTrail';
import { formatFileSize } from './asnValidation';
import { formatScheduleDate } from './dateFormat';
import { AsnStatusBadge, ScheduleStatusBadge } from './ScheduleBadges';
import type { InboundAsn, InboundScheduleRow } from './types';

export interface AsnDetailPanelProps {
  schedule: InboundScheduleRow;
  asn: InboundAsn;
  canEdit: boolean;
  onStartEdit: () => void;
  onPreviewFile?: (asn: InboundAsn, schedule: InboundScheduleRow) => void;
  onClose: () => void;
}

export const AsnDetailPanel: React.FC<AsnDetailPanelProps> = ({
  schedule,
  asn,
  canEdit,
  onStartEdit,
  onPreviewFile,
  onClose,
}) => {
  const isPdf = asn.mimeType === 'application/pdf';

  return (
    <section
      aria-label={`Detail ASN ${asn.nomorAsn}`}
      className="rounded-2xl border-2 border-emerald-200 bg-white shadow-md overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-[#1d236e]">Detail Dokumen ASN</h2>
            <AsnStatusBadge status="sudah_dilampirkan" />
            <ScheduleStatusBadge status={schedule.statusJadwal} />
          </div>
          <p className="text-xs text-slate-600">
            <span className="font-mono font-semibold text-[#1d236e]">{schedule.nomorPo}</span>
            {' · '}
            <span className="font-mono">{schedule.nomorIn}</span>
            {' · '}
            <span>{schedule.namaSupplier}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail ASN"
          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Nomor ASN</div>
            <div className="mt-1 font-mono font-bold text-[#1d236e] text-sm">{asn.nomorAsn}</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
              <Calendar aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" />
              <span>Tanggal ASN</span>
            </div>
            <div className="mt-1 font-semibold text-slate-800">
              {formatScheduleDate(asn.tanggalAsn)}
            </div>
          </div>

          <AsnAuditTrail asn={asn} variant="detailed" />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
              {isPdf ? (
                <FileText aria-hidden="true" className="w-5 h-5 text-rose-600" />
              ) : (
                <ImageIcon aria-hidden="true" className="w-5 h-5 text-[#0077d8]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">{asn.fileName}</div>
              <div className="text-[11px] text-slate-500">
                {isPdf ? 'Dokumen PDF' : 'Lampiran Gambar'}
                {asn.sizeBytes ? ` · ${formatFileSize(asn.sizeBytes)}` : ''}
                {` · ${asn.mimeType}`}
              </div>
            </div>
          </div>

          {onPreviewFile && (
            <button
              type="button"
              onClick={() => onPreviewFile(asn, schedule)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#0077d8]" />
              Lihat Berkas
            </button>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1 text-xs">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <StickyNote aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" />
            <span>Catatan Pengisi</span>
          </div>
          <p className="text-slate-700 leading-relaxed">
            {asn.catatan ? asn.catatan : 'Tidak ada catatan tambahan.'}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
          >
            Tutup
          </button>

          {canEdit && (
            <button
              type="button"
              data-action="start-edit-asn"
              onClick={onStartEdit}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
            >
              <FilePenLine className="w-3.5 h-3.5" />
              Perbaiki / Ganti ASN
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
