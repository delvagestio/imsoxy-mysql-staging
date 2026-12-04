import React, { useState } from 'react';
import { HelpCircle, Info, X } from 'lucide-react';

export interface SuratJalanGuidanceBannerProps {
  canPreviewSj: boolean;
  defaultOpen?: boolean;
}

export const SuratJalanGuidanceBanner: React.FC<SuratJalanGuidanceBannerProps> = ({
  canPreviewSj,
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
          Tampilkan panduan Pratinjau Surat Jalan
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Panduan penampil pratinjau Surat Jalan"
      data-testid="sj-preview-guidance"
      className="rounded-2xl border border-sky-200 bg-[#f0f7ff]/80 px-4 py-3.5 text-xs text-slate-700"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Info aria-hidden="true" className="w-4 h-4 text-[#0077d8] mt-0.5 shrink-0" />
          <div className="space-y-1.5 min-w-0">
            <div className="font-bold text-[#1d236e]">
              Panduan Penampil Pratinjau Surat Jalan
            </div>
            <ul className="space-y-1 text-[11px] leading-relaxed text-slate-600 list-disc pl-4">
              {canPreviewSj ? (
                <>
                  <li>
                    Menekan Export PDF (SJ) membuka dokumen langsung di dalam aplikasi tanpa
                    mengunduh otomatis. Anda dapat menggulir halaman, berpindah halaman, dan
                    memperbesar hingga 200 persen.
                  </li>
                  <li>
                    Gunakan tombol Unduh di pojok kanan atas penampil bila Anda perlu menyimpan
                    salinan PDF ke perangkat.
                  </li>
                  <li>
                    Setiap pratinjau memakai tautan sementara berbatas waktu. Jika jaringan lambat
                    atau berkas gagal dimuat, gunakan tombol Coba Lagi atau Unduh Berkas.
                  </li>
                </>
              ) : (
                <li>
                  Peran aktif tidak memiliki izin pratinjau Surat Jalan. Hubungi admin untuk
                  mengaktifkan izin pratinjau dokumen bila diperlukan.
                </li>
              )}
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Sembunyikan panduan pratinjau Surat Jalan"
          className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-sky-100/70 hover:text-[#1d236e] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
