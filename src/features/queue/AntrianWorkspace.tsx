import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AntrianPage } from './AntrianPage';
import { MOCK_QUEUE_ROWS } from './mockQueue';
import { resolveQueuePermissions } from './permissions';
import type { QueueRowItem } from './types';

export interface AntrianWorkspaceProps {
  initialRows?: QueueRowItem[];
  initialRole?: string;
  currentUserName?: string;
  showRoleSwitcher?: boolean;
  onOpenDiscussionRoom?: (row: QueueRowItem) => void;
}

const DEMO_ROLES = [
  { value: 'Admin Inbound', label: 'Admin Inbound (Buka Ruang Diskusi)' },
  { value: 'QC Inbound', label: 'QC Inbound (Buka Ruang Diskusi)' },
  { value: 'Viewer', label: 'Viewer (Tanpa tombol Ruang Diskusi)' },
  { value: 'Security', label: 'Security (Tanpa tombol Ruang Diskusi)' },
] as const;

export const AntrianWorkspace: React.FC<AntrianWorkspaceProps> = ({
  initialRows = MOCK_QUEUE_ROWS,
  initialRole = 'Admin Inbound',
  currentUserName = 'Rina Kusuma',
  showRoleSwitcher = true,
  onOpenDiscussionRoom,
}) => {
  const [activeRole, setActiveRole] = useState(initialRole);

  const activePermissions = useMemo(
    () => resolveQueuePermissions({ role: activeRole }),
    [activeRole]
  );

  return (
    <div className="w-full space-y-4">
      {showRoleSwitcher && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d236e]">
              <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
              <span>Simulasi Peran Pengguna (Antrian Ringkas)</span>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <span className="font-medium">Peran aktif:</span>
              <select
                aria-label="Pilih peran simulasi antrian"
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

          <div
            aria-label="Ringkasan izin antrian peran aktif"
            className="flex flex-wrap items-center gap-2 text-[11px]"
          >
            {[
              { label: 'Lihat Antrian', allowed: activePermissions.canViewQueue },
              {
                label: 'Buka Ruang Diskusi',
                allowed: activePermissions.canOpenDiscussionRoom,
              },
            ].map((item) => (
              <span
                key={item.label}
                className={`px-2 py-0.5 rounded-full font-semibold border ${
                  item.allowed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {item.label}: {item.allowed ? 'Diizinkan' : 'Disembunyikan'}
              </span>
            ))}
          </div>
        </div>
      )}

      <AntrianPage
        initialRows={initialRows}
        currentUserName={currentUserName}
        currentUserRole={activeRole}
        onOpenDiscussionRoom={onOpenDiscussionRoom}
      />
    </div>
  );
};
