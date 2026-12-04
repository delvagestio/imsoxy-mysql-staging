import React, { useState } from 'react';
import { HelpCircle, Info, X } from 'lucide-react';

export interface DiscussionGuidanceBannerProps {
  canReplyChat: boolean;
  canCloseTicket: boolean;
  defaultOpen?: boolean;
}

export const DiscussionGuidanceBanner: React.FC<DiscussionGuidanceBannerProps> = ({
  canReplyChat,
  canCloseTicket,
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
          Tampilkan panduan Ruang Diskusi
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Panduan Ruang Diskusi dan status tiket tertutup"
      data-testid="discussion-guidance"
      className="rounded-2xl border border-sky-200 bg-[#f0f7ff]/80 px-4 py-3.5 text-xs text-slate-700"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Info aria-hidden="true" className="w-4 h-4 text-[#0077d8] mt-0.5 shrink-0" />
          <div className="space-y-1.5 min-w-0">
            <div className="font-bold text-[#1d236e]">
              Panduan Ruang Diskusi &amp; Penguncian Tiket
            </div>
            <ul className="space-y-1 text-[11px] leading-relaxed text-slate-600 list-disc pl-4">
              <li>
                Nomor tiket selalu menempel di bagian atas ruang diskusi agar Anda yakin sedang
                membaca dan membalas tiket yang tepat.
              </li>
              <li>
                Pada tiket berstatus Done Feedback atau Ticket Closed, kolom balasan dinonaktifkan
                secara otomatis. Seluruh riwayat pesan dan lampiran lama tetap dapat dibaca serta
                dibuka kembali.
              </li>
              <li>
                {canCloseTicket
                  ? 'Peran Anda memiliki izin untuk menutup tiket aktif menjadi Done Feedback / Ticket Closed.'
                  : canReplyChat
                    ? 'Peran Anda dapat mengirim balasan pada tiket aktif; penutupan tiket hanya dapat dilakukan peran berizin.'
                    : 'Peran Anda saat ini berada dalam mode baca riwayat diskusi.'}
              </li>
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Sembunyikan panduan Ruang Diskusi"
          className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-sky-100/70 hover:text-[#1d236e] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
