import React, { useMemo, useState } from 'react';
import {
  Calendar,
  FileSearch,
  ListOrdered,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { DiscussionRoomPage } from '../discussion/DiscussionRoomPage';
import { MOCK_DISCUSSION_TICKETS } from '../discussion/mockDiscussions';
import { resolveDiscussionPermissions } from '../discussion/permissions';
import { MOCK_SURAT_JALAN_DOCUMENTS } from '../documents/mockDocuments';
import { resolveDocumentPreviewPermissions } from '../documents/permissions';
import { SuratJalanPreviewPage } from '../documents/SuratJalanPreviewPage';
import { AntrianPage } from '../queue/AntrianPage';
import { MOCK_QUEUE_ROWS } from '../queue/mockQueue';
import { resolveQueuePermissions } from '../queue/permissions';
import type { QueueRowItem } from '../queue/types';
import { MOCK_INBOUND_SCHEDULES } from '../schedules/mockSchedules';
import { resolveSchedulePermissions } from '../schedules/permissions';
import { ScheduleInboundPage } from '../schedules/ScheduleInboundPage';
import { NextWaveHandoverCard } from './NextWaveHandoverCard';
import type { OfficeRolePreset, OfficeWorkspaceTab } from './types';

export const OFFICE_ROLE_PRESETS: OfficeRolePreset[] = [
  {
    value: 'Admin Inbound',
    label: 'Admin Inbound',
    summary: 'Akses penuh ASN, pratinjau SJ, antrian, balas dan tutup tiket',
  },
  {
    value: 'Leader Inbound',
    label: 'Leader Inbound',
    summary: 'Akses penuh ASN, pratinjau SJ, antrian, balas dan tutup tiket',
  },
  {
    value: 'QC Inbound',
    label: 'QC Inbound',
    summary: 'Lihat ASN, pratinjau SJ, balas diskusi tanpa izin tutup tiket',
  },
  {
    value: 'Viewer',
    label: 'Viewer',
    summary: 'Baca jadwal dan riwayat diskusi saja tanpa aksi ubah',
  },
  {
    value: 'Security',
    label: 'Security',
    summary: 'Akses terbatas tanpa pratinjau SJ dan tanpa ruang diskusi',
  },
];

export interface InboundOfficeShellProps {
  initialTab?: OfficeWorkspaceTab;
  initialRole?: string;
  currentUserName?: string;
  showRoleSwitcher?: boolean;
  headerExtra?: React.ReactNode;
  footerSlot?: React.ReactNode;
}

export const InboundOfficeShell: React.FC<InboundOfficeShellProps> = ({
  initialTab = 'schedules',
  initialRole = 'Admin Inbound',
  currentUserName = 'Rina Kusuma',
  showRoleSwitcher = true,
  headerExtra,
  footerSlot,
}) => {
  const [activeTab, setActiveTab] = useState<OfficeWorkspaceTab>(initialTab);
  const [activeRole, setActiveRole] = useState(initialRole);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    MOCK_DISCUSSION_TICKETS[0]?.id ?? null
  );

  const schedulePerms = useMemo(
    () => resolveSchedulePermissions({ role: activeRole }),
    [activeRole]
  );
  const docPerms = useMemo(
    () => resolveDocumentPreviewPermissions({ role: activeRole }),
    [activeRole]
  );
  const queuePerms = useMemo(
    () => resolveQueuePermissions({ role: activeRole }),
    [activeRole]
  );
  const discussionPerms = useMemo(
    () => resolveDiscussionPermissions({ role: activeRole }),
    [activeRole]
  );

  const handleOpenDiscussionFromQueue = (row: QueueRowItem) => {
    if (!row.ticket) return;
    setSelectedTicketId(row.ticket.id);
    setActiveTab('discussion');
  };

  const navItems: Array<{
    id: OfficeWorkspaceTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'schedules',
      label: 'Schedule Inbound',
      count: MOCK_INBOUND_SCHEDULES.length,
      icon: <Calendar aria-hidden="true" className="w-4 h-4" />,
    },
    {
      id: 'queue',
      label: 'Antrian Inbound',
      count: MOCK_QUEUE_ROWS.length,
      icon: <ListOrdered aria-hidden="true" className="w-4 h-4" />,
    },
    {
      id: 'documents',
      label: 'Pratinjau Surat Jalan',
      count: MOCK_SURAT_JALAN_DOCUMENTS.length,
      icon: <FileSearch aria-hidden="true" className="w-4 h-4" />,
    },
    {
      id: 'discussion',
      label: 'Ruang Diskusi',
      count: MOCK_DISCUSSION_TICKETS.length,
      icon: <MessageSquare aria-hidden="true" className="w-4 h-4" />,
    },
  ];

  return (
    <div
      data-testid="inbound-office-shell"
      className="min-h-screen w-full bg-slate-100/80 text-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Bilah Navigasi Terpadu Layar Jadwal, Antrian, Dokumen & Diskusi */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0077d8]">
                Inbound Management System · Operasional Kantor
              </div>
              <h1 className="text-lg font-bold text-[#1d236e]">
                Jadwal Inbound, Antrian &amp; Tindak Lanjut
              </h1>
            </div>

            {showRoleSwitcher && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
                  <span className="font-medium">Peran aktif:</span>
                </div>
                <select
                  aria-label="Pilih peran operasional kantor"
                  value={activeRole}
                  onChange={(e) => setActiveRole(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
                >
                  {OFFICE_ROLE_PRESETS.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Tab Navigasi Layar */}
          <nav
            aria-label="Navigasi modul operasional kantor"
            className="px-3 py-2 bg-slate-50/80 flex flex-wrap items-center gap-1.5"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-office-tab={item.id}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1d236e] text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white hover:text-[#1d236e]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </nav>

          {headerExtra}
        </div>

        {/* Konten Layar Aktif */}
        <main className="w-full">
          {activeTab === 'schedules' && (
            <ScheduleInboundPage
              initialSchedules={MOCK_INBOUND_SCHEDULES}
              currentUserName={currentUserName}
              currentUserRole={activeRole}
              permissions={schedulePerms}
            />
          )}

          {activeTab === 'queue' && (
            <AntrianPage
              initialRows={MOCK_QUEUE_ROWS}
              currentUserName={currentUserName}
              currentUserRole={activeRole}
              permissions={queuePerms}
              disableBuiltInDiscussionRoom
              onOpenDiscussionRoom={handleOpenDiscussionFromQueue}
            />
          )}

          {activeTab === 'documents' && (
            <SuratJalanPreviewPage
              initialDocuments={MOCK_SURAT_JALAN_DOCUMENTS}
              currentUserRole={activeRole}
              permissions={docPerms}
            />
          )}

          {activeTab === 'discussion' && (
            <DiscussionRoomPage
              initialTickets={MOCK_DISCUSSION_TICKETS}
              initialSelectedTicketId={selectedTicketId}
              currentUserName={currentUserName}
              currentUserRole={activeRole}
              permissions={discussionPerms}
              onBackToQueue={() => setActiveTab('queue')}
            />
          )}
        </main>

        {footerSlot ?? <NextWaveHandoverCard />}
      </div>
    </div>
  );
};
