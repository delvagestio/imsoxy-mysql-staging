import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { MOCK_SURAT_JALAN_DOCUMENTS } from './mockDocuments';
import { resolveDocumentPreviewPermissions } from './permissions';
import { SuratJalanPreviewPage } from './SuratJalanPreviewPage';
import type { SuratJalanDocument } from './types';

export interface SuratJalanWorkspaceProps {
  initialDocuments?: SuratJalanDocument[];
  initialRole?: string;
  showRoleSwitcher?: boolean;
}

const DEMO_ROLES = [
  { value: 'Admin Inbound', label: 'Admin Inbound (Pratinjau & Unduh SJ)' },
  { value: 'QC Inbound', label: 'QC Inbound (Pratinjau & Unduh SJ)' },
  { value: 'Viewer', label: 'Viewer (Tanpa izin Pratinjau SJ)' },
  { value: 'Security', label: 'Security (Tanpa izin Pratinjau SJ)' },
] as const;

export const SuratJalanWorkspace: React.FC<SuratJalanWorkspaceProps> = ({
  initialDocuments = MOCK_SURAT_JALAN_DOCUMENTS,
  initialRole = 'Admin Inbound',
  showRoleSwitcher = true,
}) => {
  const [activeRole, setActiveRole] = useState(initialRole);
  const [simulatePreviewFailure, setSimulatePreviewFailure] = useState(false);
  const [simulateSlowNetwork, setSimulateSlowNetwork] = useState(false);

  const activePermissions = useMemo(
    () => resolveDocumentPreviewPermissions({ role: activeRole }),
    [activeRole]
  );

  return (
    <div className="w-full space-y-4">
      {showRoleSwitcher && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d236e]">
              <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
              <span>Simulasi Peran &amp; Kondisi Jaringan (Pratinjau SJ)</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateSlowNetwork}
                  onChange={(e) => setSimulateSlowNetwork(e.target.checked)}
                  className="rounded border-slate-300 text-[#0077d8] focus:ring-[#0077d8]"
                />
                <span>Simulasi jaringan lambat</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulatePreviewFailure}
                  onChange={(e) => setSimulatePreviewFailure(e.target.checked)}
                  className="rounded border-slate-300 text-[#0077d8] focus:ring-[#0077d8]"
                />
                <span>Simulasi gagal muat</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <span className="font-medium">Peran aktif:</span>
                <select
                  aria-label="Pilih peran simulasi pratinjau SJ"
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
            aria-label="Ringkasan izin pratinjau peran aktif"
            className="flex flex-wrap items-center gap-2 text-[11px]"
          >
            {[
              { label: 'Pratinjau SJ', allowed: activePermissions.canPreviewSj },
              { label: 'Unduh SJ', allowed: activePermissions.canDownloadSj },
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

      <SuratJalanPreviewPage
        initialDocuments={initialDocuments}
        currentUserRole={activeRole}
        simulatePreviewFailure={simulatePreviewFailure}
        simulateSlowNetwork={simulateSlowNetwork}
      />
    </div>
  );
};
