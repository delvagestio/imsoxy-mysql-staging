import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AsnAttachmentPreviewModal } from './AsnAttachmentPreviewModal';
import { MOCK_INBOUND_SCHEDULES } from './mockSchedules';
import { resolveSchedulePermissions } from './permissions';
import { ScheduleInboundPage } from './ScheduleInboundPage';
import type { InboundAsn, InboundScheduleRow } from './types';

export interface ScheduleAsnWorkspaceProps {
  initialSchedules?: InboundScheduleRow[];
  initialRole?: string;
  currentUserName?: string;
  showRoleSwitcher?: boolean;
  onPreviewSj?: (schedule: InboundScheduleRow) => void;
  onPreviewAsnFile?: (asn: InboundAsn, schedule: InboundScheduleRow) => void;
}

const DEMO_ROLES = [
  { value: 'Admin Inbound', label: 'Admin Inbound (Input & Edit ASN)' },
  { value: 'Leader Inbound', label: 'Leader Inbound (Input & Edit ASN)' },
  { value: 'QC Inbound', label: 'QC Inbound (Lihat ASN & Pratinjau SJ)' },
  { value: 'Viewer', label: 'Viewer (Lihat ASN saja)' },
  { value: 'Security', label: 'Security (Tanpa izin ASN)' },
] as const;

export const ScheduleAsnWorkspace: React.FC<ScheduleAsnWorkspaceProps> = ({
  initialSchedules = MOCK_INBOUND_SCHEDULES,
  initialRole = 'Admin Inbound',
  currentUserName = 'Rina Kusuma',
  showRoleSwitcher = true,
  onPreviewSj,
  onPreviewAsnFile,
}) => {
  const [activeRole, setActiveRole] = useState(initialRole);
  const [simulateUploadFailure, setSimulateUploadFailure] = useState(false);
  const [previewedAsn, setPreviewedAsn] = useState<{
    asn: InboundAsn;
    schedule: InboundScheduleRow;
  } | null>(null);

  const activePermissions = useMemo(
    () => resolveSchedulePermissions({ role: activeRole }),
    [activeRole]
  );

  const handlePreviewAsnFile = (asn: InboundAsn, schedule: InboundScheduleRow) => {
    if (onPreviewAsnFile) {
      onPreviewAsnFile(asn, schedule);
      return;
    }
    setPreviewedAsn({ asn, schedule });
  };

  return (
    <div className="w-full space-y-4">
      {showRoleSwitcher && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d236e]">
              <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
              <span>Simulasi Peran Pengguna (Mode Data Tiruan)</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateUploadFailure}
                  onChange={(e) => setSimulateUploadFailure(e.target.checked)}
                  className="rounded border-slate-300 text-[#0077d8] focus:ring-[#0077d8]"
                />
                <span>Simulasikan gagal unggah</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <span className="font-medium">Peran aktif:</span>
                <select
                  aria-label="Pilih peran simulasi"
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
            aria-label="Ringkasan izin peran aktif"
            className="flex flex-wrap items-center gap-2 text-[11px]"
          >
            {[
              { label: 'Input ASN', allowed: activePermissions.canInputAsn },
              { label: 'Edit ASN', allowed: activePermissions.canEditAsn },
              { label: 'Lihat ASN', allowed: activePermissions.canViewAsn },
              { label: 'Pratinjau SJ', allowed: activePermissions.canPreviewSj },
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

      {previewedAsn && (
        <AsnAttachmentPreviewModal
          asn={previewedAsn.asn}
          schedule={previewedAsn.schedule}
          onClose={() => setPreviewedAsn(null)}
        />
      )}

      <ScheduleInboundPage
        initialSchedules={initialSchedules}
        currentUserName={currentUserName}
        currentUserRole={activeRole}
        simulateUploadFailure={simulateUploadFailure}
        onPreviewSj={onPreviewSj}
        onPreviewAsnFile={handlePreviewAsnFile}
      />
    </div>
  );
};
