import React, { useState } from 'react';
import { HelpCircle, Info, X } from 'lucide-react';

export interface AsnInputGuidanceBannerProps {
  canInputAsn: boolean;
  canPreviewSj: boolean;
  pendingAsnCount: number;
  defaultOpen?: boolean;
}

export const AsnInputGuidanceBanner: React.FC<AsnInputGuidanceBannerProps> = ({
  canInputAsn,
  canPreviewSj,
  pendingAsnCount,
  defaultOpen = true,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  if (!isOpen) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077d8] hover:text-[#005fa8] cursor-pointer"
        >
          <HelpCircle aria-hidden="true" className="w-3.5 h-3.5" />
          Tampilkan panduan Input ASN
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Panduan pengisian ASN di Schedule Inbound"
      data-testid="asn-input-guidance"
      className="rounded-2xl border border-sky-200 bg-[#f0f7ff]/80 px-4 py-3.5 text-xs text-slate-700"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Info aria-hidden="true" className="w-4 h-4 text-[#0077d8] mt-0.5 shrink-0" />
          <div className="space-y-1.5 min-w-0">
            <div className="font-bold text-[#1d236e]">
              Panduan Singkat Input ASN &amp; Pratinjau Dokumen
            </div>
            <ul className="space-y-1 text-[11px] leading-relaxed text-slate-600 list-disc pl-4">
              {canInputAsn ? (
                <li>
                  Tombol Input ASN tersedia pada semua baris berstatus Belum ada, baik jadwal
                  berstatus Ada di Schedule maupun Tidak ada di Schedule
                  {pendingAsnCount > 0 ? ` (${pendingAsnCount} baris menunggu ASN)` : ''}.
                </li>
              ) : (
                <li>
                  Peran aktif tidak memiliki izin mengisi ASN. Anda tetap dapat memantau penanda
                  status ASN pada setiap baris jadwal.
                </li>
              )}
              <li>
                Lampiran ASN mendukung format PDF, JPG, PNG, atau WEBP maksimal 5 MB dan dapat
                dibuka kembali atau diperbaiki langsung dari baris jadwal tanpa berpindah halaman.
              </li>
              {canPreviewSj && (
                <li>
                  Tombol Export PDF (SJ) membuka pratinjau Surat Jalan di dalam aplikasi agar isi
                  dokumen dapat diperiksa terlebih dahulu sebelum menekan Unduh.
                </li>
              )}
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Sembunyikan panduan Input ASN"
          className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-sky-100/70 hover:text-[#1d236e] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
