import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { DiscussionRoomPage } from './DiscussionRoomPage';
import { MOCK_DISCUSSION_TICKETS } from './mockDiscussions';
import { resolveDiscussionPermissions } from './permissions';
import type { DiscussionTicket } from './types';

export interface DiscussionWorkspaceProps {
  initialTickets?: DiscussionTicket[];
  initialRole?: string;
  currentUserName?: string;
  showRoleSwitcher?: boolean;
}

const DEMO_ROLES = [
  { value: 'Admin Inbound', label: 'Admin Inbound (Balas & Tutup Tiket)' },
  { value: 'QC Inbound', label: 'QC Inbound (Balas saja, tidak bisa tutup)' },
  { value: 'Viewer', label: 'Viewer (Baca riwayat saja)' },
  { value: 'Security', label: 'Security (Tanpa akses Ruang Diskusi)' },
] as const;

export const DiscussionWorkspace: React.FC<DiscussionWorkspaceProps> = ({
  initialTickets = MOCK_DISCUSSION_TICKETS,
  initialRole = 'Admin Inbound',
  currentUserName = 'Rina Kusuma',
  showRoleSwitcher = true,
}) => {
  const [activeRole, setActiveRole] = useState(initialRole);
  const [simulateRemoteTicketClosed, setSimulateRemoteTicketClosed] = useState(false);

  const activePermissions = useMemo(
    () => resolveDiscussionPermissions({ role: activeRole }),
    [activeRole]
  );

  return (
    <div className="w-full space-y-4">
      {showRoleSwitcher && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d236e]">
              <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
              <span>Simulasi Peran &amp; Penolakan Tiket Tertutup</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateRemoteTicketClosed}
                  onChange={(e) => setSimulateRemoteTicketClosed(e.target.checked)}
                  className="rounded border-slate-300 text-[#0077d8] focus:ring-[#0077d8]"
                />
                <span>Simulasi tiket ditutup saat kirim</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <span className="font-medium">Peran aktif:</span>
                <select
                  aria-label="Pilih peran simulasi ruang diskusi"
                  value={activeRole}
                  onChange={(e) => setActiveRole(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
                >
                  {DEMO_ROLES.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div
            aria-label="Ringkasan izin ruang diskusi peran aktif"
            className="flex flex-wrap items-center gap-2 text-[11px]"
          >
            {[
              { label: 'Buka Diskusi', allowed: activePermissions.canViewDiscussion },
              { label: 'Kirim Balasan', allowed: activePermissions.canReplyChat },
              { label: 'Tutup Tiket', allowed: activePermissions.canCloseTicket },
            ].map((item) => (
              <span
                key={item.label}
                className={`px-2 py-0.5 rounded-full font-semibold border ${
                  item.allowed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {item.label}: {item.allowed ? 'Diizinkan' : 'Dibatasi'}
              </span>
            ))}
          </div>
        </div>
      )}

      <DiscussionRoomPage
        initialTickets={initialTickets}
        currentUserName={currentUserName}
        currentUserRole={activeRole}
        simulateRemoteTicketClosed={simulateRemoteTicketClosed}
      />
    </div>
  );
};
