import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Filter,
  ListOrdered,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import {
  UI_QUEUE_GATE_STATUS_LABELS,
} from '../office-workspace/uiLabels';
import { formatScheduleDate } from '../schedules/dateFormat';
import { MOCK_QUEUE_ROWS } from './mockQueue';
import {
  getDiscussionAccessDeniedMessage,
  resolveQueuePermissions,
} from './permissions';
import type { QueueRolePermissionFlags } from './permissions';
import { QueueColumnCell } from './QueueColumnCell';
import { QueueDiscussionRoomPanel } from './QueueDiscussionRoomPanel';
import type {
  QueueFilterState,
  QueueGateStatus,
  QueuePermissions,
  QueueRowItem,
} from './types';

export interface AntrianPageProps {
  initialRows?: QueueRowItem[];
  initialSelectedRowId?: string | null;
  currentUserName?: string;
  currentUserRole?: string;
  rolePermissions?: QueueRolePermissionFlags | null;
  permissions?: Partial<QueuePermissions>;
  disableBuiltInDiscussionRoom?: boolean;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onOpenDiscussionRoom?: (row: QueueRowItem) => void;
}

const INITIAL_FILTERS: QueueFilterState = {
  query: '',
  gateStatus: 'all',
  ticketFilter: 'all',
};

const GATE_STATUS_META: Record<
  QueueGateStatus,
  { label: string; className: string }
> = {
  menunggu_bongkar: {
    label: UI_QUEUE_GATE_STATUS_LABELS.menunggu_bongkar,
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  sedang_bongkar: {
    label: UI_QUEUE_GATE_STATUS_LABELS.sedang_bongkar,
    className: 'bg-sky-50 text-[#0077d8] border-sky-200',
  },
  follow_up: {
    label: UI_QUEUE_GATE_STATUS_LABELS.follow_up,
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  selesai: {
    label: UI_QUEUE_GATE_STATUS_LABELS.selesai,
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export const AntrianPage: React.FC<AntrianPageProps> = ({
  initialRows = MOCK_QUEUE_ROWS,
  initialSelectedRowId = null,
  currentUserName = 'Rina Kusuma',
  currentUserRole,
  rolePermissions = null,
  permissions,
  disableBuiltInDiscussionRoom = false,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onOpenDiscussionRoom,
}) => {
  const [filters, setFilters] = useState<QueueFilterState>(INITIAL_FILTERS);
  const [activeDiscussionRowId, setActiveDiscussionRowId] = useState<string | null>(
    initialSelectedRowId
  );

  const effectivePermissions: QueuePermissions = useMemo(
    () =>
      resolveQueuePermissions({
        role: currentUserRole,
        rolePermissions,
        overrides: permissions,
      }),
    [currentUserRole, rolePermissions, permissions]
  );

  useEffect(() => {
    if (activeDiscussionRowId && !effectivePermissions.canOpenDiscussionRoom) {
      setActiveDiscussionRowId(null);
    }
  }, [activeDiscussionRowId, effectivePermissions.canOpenDiscussionRoom]);

  const activeDiscussionRow = useMemo(
    () => initialRows.find((row) => row.id === activeDiscussionRowId) ?? null,
    [initialRows, activeDiscussionRowId]
  );

  const handleOpenDiscussionRoom = (row: QueueRowItem) => {
    if (!effectivePermissions.canOpenDiscussionRoom || !row.ticket) {
      return;
    }
    onOpenDiscussionRoom?.(row);
    if (!disableBuiltInDiscussionRoom) {
      setActiveDiscussionRowId(row.id);
    }
  };

  const summary = useMemo(() => {
    const total = initialRows.length;
    const followUp = initialRows.filter(
      (row) => row.ticket?.status === 'follow_up'
    ).length;
    const closedTickets = initialRows.filter(
      (row) =>
        row.ticket?.status === 'done_feedback' ||
        row.ticket?.status === 'ticket_closed'
    ).length;
    const activeOps = initialRows.filter(
      (row) =>
        row.gateStatus === 'menunggu_bongkar' ||
        row.gateStatus === 'sedang_bongkar'
    ).length;
    return { total, followUp, closedTickets, activeOps };
  }, [initialRows]);

  const filteredRows = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return initialRows.filter((row) => {
      if (filters.gateStatus !== 'all' && row.gateStatus !== filters.gateStatus) {
        return false;
      }
      if (filters.ticketFilter === 'follow_up' && row.ticket?.status !== 'follow_up') {
        return false;
      }
      if (
        filters.ticketFilter === 'closed' &&
        row.ticket?.status !== 'done_feedback' &&
        row.ticket?.status !== 'ticket_closed'
      ) {
        return false;
      }
      if (filters.ticketFilter === 'no_ticket' && row.ticket !== null) {
        return false;
      }
      if (q) {
        const haystack = [
          row.nomorAntrian,
          row.nomorPo,
          row.nomorIn,
          row.namaSupplier,
          row.noPolisi,
          row.ticket?.ticketNumber ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [initialRows, filters]);

  const hasActiveFilter =
    filters.query.trim() !== '' ||
    filters.gateStatus !== 'all' ||
    filters.ticketFilter !== 'all';

  return (
    <section
      aria-label="Halaman Antrian Inbound"
      className="w-full space-y-5 text-slate-800"
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ListOrdered aria-hidden="true" className="w-5 h-5 text-[#0077d8]" />
            <h1 className="text-lg font-bold text-[#1d236e]">Antrian Inbound</h1>
          </div>
          <p className="text-xs text-slate-500">
            Pantau antrian kedatangan armada dan tindak lanjuti tiket Follow Up langsung di Ruang Diskusi.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl border border-sky-200 bg-[#f0f7ff] px-3 py-1.5 text-xs font-medium text-[#1d236e]">
          <Truck aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
          <span>Data tiruan lokal aktif ({summary.total} antrian)</span>
        </div>
      </header>

      {/* Ringkasan KPI */}
      {!effectivePermissions.canOpenDiscussionRoom && (
        <div
          role="status"
          data-testid="queue-discussion-restricted-banner"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <ShieldAlert aria-hidden="true" className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <p>{getDiscussionAccessDeniedMessage(currentUserRole)}</p>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Antrian
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1d236e]">{summary.total}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">Seluruh armada tercatat</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            Tiket Follow Up
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-900">{summary.followUp}</div>
          <div className="mt-0.5 text-[11px] text-amber-800">Tampilan antrian ringkas</div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-[#f0f7ff]/60 px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0077d8]">
            Proses Bongkar
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1d236e]">{summary.activeOps}</div>
          <div className="mt-0.5 text-[11px] text-slate-600">Menunggu &amp; sedang bongkar</div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            Tiket Selesai
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-800">{summary.closedTickets}</div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Done Feedback / Closed</div>
        </div>
      </div>

      {/* Panel Ruang Diskusi Tiruan (Aktif saat Buka Ruang Diskusi ditekan) */}
      {!disableBuiltInDiscussionRoom &&
        activeDiscussionRow?.ticket &&
        effectivePermissions.canOpenDiscussionRoom && (
          <QueueDiscussionRoomPanel
            row={activeDiscussionRow}
            currentUserName={currentUserName}
            currentUserRole={currentUserRole}
            onClose={() => setActiveDiscussionRowId(null)}
          />
        )}

      {/* Filter & Pencarian */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1d236e]">
            <Filter aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
            <span>Pencarian &amp; Filter Antrian</span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => setFilters(INITIAL_FILTERS)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077d8] hover:text-[#005fa8] cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="relative block">
            <span className="sr-only">Cari antrian inbound</span>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              placeholder="Cari nomor tiket, antrian, PO, atau supplier..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            />
          </label>

          <label className="block">
            <span className="sr-only">Filter status antrian</span>
            <select
              aria-label="Filter status antrian"
              value={filters.gateStatus}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  gateStatus: e.target.value as QueueFilterState['gateStatus'],
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            >
              <option value="all">Semua Status Operasional</option>
              <option value="follow_up">Perlu Follow Up</option>
              <option value="menunggu_bongkar">Menunggu Bongkar</option>
              <option value="sedang_bongkar">Sedang Bongkar</option>
              <option value="selesai">Selesai</option>
            </select>
          </label>

          <label className="block">
            <span className="sr-only">Filter kategori tiket</span>
            <select
              aria-label="Filter kategori tiket"
              value={filters.ticketFilter}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  ticketFilter: e.target.value as QueueFilterState['ticketFilter'],
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            >
              <option value="all">Semua Tiket</option>
              <option value="follow_up">Tiket Follow Up</option>
              <option value="closed">Done Feedback / Ticket Closed</option>
              <option value="no_ticket">Tanpa Tiket</option>
            </select>
          </label>
        </div>
      </div>

      {/* Tabel Antrian */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1d236e]">Daftar Kolom Antrian</h2>
          <span className="text-xs text-slate-500">
            Menampilkan {filteredRows.length} dari {initialRows.length} antrian
          </span>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="p-10 flex flex-col items-center justify-center gap-3 text-center"
          >
            <Loader2 className="w-6 h-6 text-[#0077d8] animate-spin" />
            <p className="text-sm font-semibold text-[#1d236e]">
              Memuat daftar antrian inbound...
            </p>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="p-10 flex flex-col items-center justify-center gap-3 text-center bg-rose-50/40"
          >
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-bold text-rose-800">Gagal memuat daftar antrian</p>
              <p className="text-xs text-rose-700">{errorMessage}</p>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-1 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Coba Lagi
              </button>
            )}
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada baris antrian yang cocok dengan filter saat ini.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => setFilters(INITIAL_FILTERS)}
                className="mt-2 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Tampilkan Semua Antrian
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Tabel Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 px-4 w-[256px] min-w-[232px] whitespace-nowrap">Antrian</th>
                    <th className="py-3 px-4 whitespace-nowrap">Referensi PO / IN</th>
                    <th className="py-3 px-4">Supplier &amp; Armada</th>
                    <th className="py-3 px-4 whitespace-nowrap">Kedatangan</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Status Operasional</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredRows.map((row) => {
                    const gateMeta = GATE_STATUS_META[row.gateStatus];
                    const isActive = activeDiscussionRow?.id === row.id;
                    return (
                      <tr
                        key={row.id}
                        className={
                          isActive
                            ? 'bg-[#f0f7ff]/80 transition-colors'
                            : 'hover:bg-slate-50/80 transition-colors'
                        }
                      >
                        <td className="py-3.5 px-4 align-top w-[256px] min-w-[232px]">
                          <QueueColumnCell
                            row={row}
                            isActiveTicket={isActive}
                            canOpenDiscussionRoom={effectivePermissions.canOpenDiscussionRoom}
                            onOpenDiscussionRoom={handleOpenDiscussionRoom}
                          />
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-slate-800">
                            {row.nomorPo}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                            {row.nomorIn}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-semibold text-slate-800">{row.namaSupplier}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Armada {row.noPolisi}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <div className="font-medium text-slate-800">
                            {formatScheduleDate(row.tanggalKedatangan)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Masuk {row.jamMasuk} WIB
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold ${gateMeta.className}`}
                          >
                            {gateMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Kartu Mobile */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const gateMeta = GATE_STATUS_META[row.gateStatus];
                const isActive = activeDiscussionRow?.id === row.id;
                return (
                  <article
                    key={row.id}
                    className={`p-4 space-y-3 text-xs ${isActive ? 'bg-[#f0f7ff]/70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <QueueColumnCell
                        row={row}
                        isActiveTicket={isActive}
                        canOpenDiscussionRoom={effectivePermissions.canOpenDiscussionRoom}
                        onOpenDiscussionRoom={handleOpenDiscussionRoom}
                      />
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${gateMeta.className}`}
                      >
                        {gateMeta.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 rounded-xl p-2.5">
                      <div>
                        <div className="text-slate-400">Nomor PO</div>
                        <div className="font-mono font-semibold text-slate-800">{row.nomorPo}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Masuk</div>
                        <div className="font-semibold text-slate-800">
                          {formatScheduleDate(row.tanggalKedatangan)} · {row.jamMasuk}
                        </div>
                      </div>
                      <div className="col-span-2">
                        <div className="text-slate-400">Supplier &amp; Armada</div>
                        <div className="font-semibold text-slate-800">
                          {row.namaSupplier} ({row.noPolisi})
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
