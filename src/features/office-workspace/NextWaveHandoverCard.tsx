import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, Layers } from 'lucide-react';

export interface HandoverWaveItem {
  title: string;
  scope: string;
  targetWave: string;
}

export const NEXT_WAVE_HANDOVER_ITEMS: HandoverWaveItem[] = [
  {
    title: 'Modul Lapangan di Ponsel',
    scope:
      'Pencatatan Gate-In/Gate-Out, checklist proses bongkar, Berita Acara lapangan, serta unggah ulang otomatis saat jaringan kembali.',
    targetWave: 'Gelombang Berikutnya',
  },
  {
    title: 'Pembersihan Tampilan Lama',
    scope:
      'Memensiunkan antarmuka lama di index.html dan skrip legacy di folder public setelah seluruh modul mencapai kesetaraan fitur tanpa jalur ganda.',
    targetWave: 'Gelombang Berikutnya',
  },
  {
    title: 'Pemantauan SLA & Notifikasi Lanjutan',
    scope:
      'Pengingat tenggat SLA otomatis dan integrasi penuh sesi autentikasi langsung ke seluruh layar operasional kantor.',
    targetWave: 'Gelombang Berikutnya',
  },
];

export interface NextWaveHandoverCardProps {
  defaultExpanded?: boolean;
}

export const NextWaveHandoverCard: React.FC<NextWaveHandoverCardProps> = ({
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section
      aria-label="Catatan serah terima gelombang berikutnya"
      data-testid="next-wave-handover-card"
      className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden text-xs text-slate-700"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ClipboardList aria-hidden="true" className="w-4 h-4 text-[#0077d8] shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-[#1d236e]">
              Catatan Serah Terima — Batas Versi &amp; Gelombang Berikutnya
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Versi ini fokus pada operasional kantor; modul lapangan ponsel dan pembersihan tampilan lama masuk gelombang berikutnya.
            </div>
          </div>
        </div>
        {expanded ? (
          <ChevronUp aria-hidden="true" className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown aria-hidden="true" className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="p-5 border-t border-slate-200 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {NEXT_WAVE_HANDOVER_ITEMS.map((item) => (
              <article
                key={item.title}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#1d236e]">
                    <Layers aria-hidden="true" className="w-3.5 h-3.5 text-[#0077d8]" />
                    {item.title}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{item.scope}</p>
                <span className="inline-block px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                  {item.targetWave}
                </span>
              </article>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Dokumentasi serah terima lengkap tersedia pada berkas docs/HANDOVER_GELOMBANG_BERIKUTNYA.md.
          </p>
        </div>
      )}
    </section>
  );
};
