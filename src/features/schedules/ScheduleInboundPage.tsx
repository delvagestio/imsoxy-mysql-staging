import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  CalendarX2,
  CheckCircle2,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { SuratJalanPdfViewer } from '../documents/SuratJalanPdfViewer';
import { useSuratJalanPreview } from '../documents/useSuratJalanPreview';
import { AsnDetailPanel } from './AsnDetailPanel';
import { AsnInputGuidanceBanner } from './AsnInputGuidanceBanner';
import { InlineAsnForm } from './InlineAsnForm';
import type { InlineAsnFormSubmitPayload } from './InlineAsnForm';
import { simulateSaveAsn } from './mockAsnService';
import { MOCK_INBOUND_SCHEDULES } from './mockSchedules';
import { resolveSchedulePermissions } from './permissions';
import type { RolePermissionFlags } from './permissions';
import { ScheduleAsnCardRow, ScheduleAsnTableRow } from './ScheduleAsnRow';
import { useScheduleAsnSync } from './useScheduleAsnSync';
import type {
  InboundAsn,
  InboundScheduleRow,
  ScheduleFilterState,
  SchedulePermissions,
} from './types';

export interface ScheduleInboundPageProps {
  initialSchedules?: InboundScheduleRow[];
  permissions?: Partial<SchedulePermissions>;
  currentUserId?: string;
  currentUserName?: string;
  currentUserRole?: string;
  rolePermissions?: RolePermissionFlags | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  simulateUploadFailure?: boolean;
  onRetry?: () => void;
  onSaveAsn?: (payload: InlineAsnFormSubmitPayload) => Promise<InboundAsn> | InboundAsn;
  onOpenInputAsn?: (
    schedule: InboundScheduleRow,
    onSaved: (savedAsn: InboundAsn) => void
  ) => void;
  onOpenAsnDetail?: (
    schedule: InboundScheduleRow,
    onSaved: (savedAsn: InboundAsn) => void
  ) => void;
  onPreviewAsnFile?: (asn: InboundAsn, schedule: InboundScheduleRow) => void;
  onPreviewSj?: (schedule: InboundScheduleRow) => void;
}

const INITIAL_FILTERS: ScheduleFilterState = {
  query: '',
  statusJadwal: 'all',
  asnStatus: 'all',
  tanggal: '',
};

type SortField = 'nomorPo' | 'nomorIn' | 'tanggalKedatangan';
type SortDirection = 'asc' | 'desc';

export const ScheduleInboundPage: React.FC<ScheduleInboundPageProps> = ({
  initialSchedules = MOCK_INBOUND_SCHEDULES,
  permissions,
  currentUserId = 'usr-admin-local',
  currentUserName = 'Admin Inbound',
  currentUserRole,
  rolePermissions = null,
  isLoading = false,
  errorMessage = null,
  simulateUploadFailure = false,
  onRetry,
  onSaveAsn,
  onOpenInputAsn,
  onOpenAsnDetail,
  onPreviewAsnFile,
  onPreviewSj,
}) => {
  const { schedules, lastSyncNotice, syncSavedAsn, clearSyncNotice } =
    useScheduleAsnSync(initialSchedules);
  const [filters, setFilters] = useState<ScheduleFilterState>(INITIAL_FILTERS);
  const [sortField, setSortField] = useState<SortField>('tanggalKedatangan');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [activeAsnScheduleId, setActiveAsnScheduleId] = useState<string | null>(null);
  const [asnPanelMode, setAsnPanelMode] = useState<'detail' | 'form'>('form');
  const [isSavingAsn, setIsSavingAsn] = useState(false);
  const [asnSubmitError, setAsnSubmitError] = useState<string | null>(null);
  const {
    activeDocument: activeSjDocument,
    openForSchedule: openSjForSchedule,
    closePreview: closeSjPreview,
  } = useSuratJalanPreview();

  const effectivePermissions: SchedulePermissions = useMemo(
    () =>
      resolveSchedulePermissions({
        role: currentUserRole,
        rolePermissions,
        overrides: permissions,
      }),
    [currentUserRole, rolePermissions, permissions]
  );

  const activeAsnSchedule = useMemo(
    () => schedules.find((row) => row.id === activeAsnScheduleId) ?? null,
    [schedules, activeAsnScheduleId]
  );

  useEffect(() => {
    if (activeSjDocument && !effectivePermissions.canPreviewSj) {
      closeSjPreview();
    }
  }, [activeSjDocument, effectivePermissions.canPreviewSj, closeSjPreview]);

  useEffect(() => {
    if (!activeAsnSchedule) return;
    const isExisting = activeAsnSchedule.asnStatus === 'sudah_dilampirkan';
    if (!isExisting && !effectivePermissions.canInputAsn) {
      setActiveAsnScheduleId(null);
      setAsnSubmitError(null);
      return;
    }
    if (isExisting && !effectivePermissions.canViewAsn && !effectivePermissions.canEditAsn) {
      setActiveAsnScheduleId(null);
      setAsnSubmitError(null);
      return;
    }
    if (isExisting && asnPanelMode === 'form' && !effectivePermissions.canEditAsn) {
      setAsnPanelMode('detail');
      setAsnSubmitError(null);
    }
  }, [activeAsnSchedule, asnPanelMode, effectivePermissions]);

  const handleOpenInputAsn = (schedule: InboundScheduleRow) => {
    if (!effectivePermissions.canInputAsn || schedule.asnStatus !== 'belum_ada') {
      return;
    }
    setAsnSubmitError(null);
    setAsnPanelMode('form');
    setActiveAsnScheduleId(schedule.id);
    onOpenInputAsn?.(schedule, (savedAsn) => {
      syncSavedAsn(schedule.id, savedAsn);
    });
  };

  const handleOpenAsnDetail = (schedule: InboundScheduleRow) => {
    if (
      schedule.asnStatus !== 'sudah_dilampirkan' ||
      (!effectivePermissions.canViewAsn && !effectivePermissions.canEditAsn)
    ) {
      return;
    }
    setAsnSubmitError(null);
    setAsnPanelMode('detail');
    setActiveAsnScheduleId(schedule.id);
    onOpenAsnDetail?.(schedule, (savedAsn) => {
      syncSavedAsn(schedule.id, savedAsn);
    });
  };

  const handlePreviewSj = (schedule: InboundScheduleRow) => {
    if (!effectivePermissions.canPreviewSj || !schedule.sjMediaObjectId) {
      return;
    }
    if (onPreviewSj) {
      onPreviewSj(schedule);
      return;
    }
    openSjForSchedule(schedule);
  };

  const handleInlineAsnSubmit = async (payload: InlineAsnFormSubmitPayload) => {
    const isEditing = Boolean(activeAsnSchedule?.asn);
    if (isEditing && !effectivePermissions.canEditAsn) {
      setAsnSubmitError('Peran Anda tidak memiliki izin untuk mengubah dokumen ASN.');
      return;
    }
    if (!isEditing && !effectivePermissions.canInputAsn) {
      setAsnSubmitError('Peran Anda tidak memiliki izin untuk menginput dokumen ASN.');
      return;
    }

    setIsSavingAsn(true);
    setAsnSubmitError(null);
    try {
      const savedAsn: InboundAsn = onSaveAsn
        ? await onSaveAsn(payload)
        : await simulateSaveAsn(payload, {
            existingAsn: activeAsnSchedule?.asn ?? null,
            currentUserId,
            currentUserName,
            simulateUploadFailure,
          });

      syncSavedAsn(payload.scheduleId, savedAsn);
      setActiveAsnScheduleId(null);
    } catch (err) {
      setAsnSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan dokumen ASN. Silakan coba lagi.'
      );
    } finally {
      setIsSavingAsn(false);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortField(field);
    setSortDirection('asc');
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#0077d8]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0077d8]" />
    );
  };

  const summary = useMemo(() => {
    const total = schedules.length;
    const adaDiSchedule = schedules.filter((s) => s.statusJadwal === 'ada_di_schedule').length;
    const tidakDiSchedule = total - adaDiSchedule;
    const asnSudah = schedules.filter((s) => s.asnStatus === 'sudah_dilampirkan').length;
    const asnBelum = total - asnSudah;
    return { total, adaDiSchedule, tidakDiSchedule, asnSudah, asnBelum };
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const matched = schedules.filter((row) => {
      if (filters.statusJadwal !== 'all' && row.statusJadwal !== filters.statusJadwal) {
        return false;
      }
      if (filters.asnStatus !== 'all' && row.asnStatus !== filters.asnStatus) {
        return false;
      }
      if (filters.tanggal && row.tanggalKedatangan !== filters.tanggal) {
        return false;
      }
      if (q) {
        const haystack = [
          row.nomorPo,
          row.nomorIn,
          row.namaSupplier,
          row.noPolisi || '',
          row.asn?.nomorAsn || '',
          row.asn?.filledByName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const factor = sortDirection === 'asc' ? 1 : -1;
    return [...matched].sort((a, b) => {
      const valA =
        sortField === 'tanggalKedatangan'
          ? `${a.tanggalKedatangan} ${a.jamEstimasi || ''}`
          : a[sortField];
      const valB =
        sortField === 'tanggalKedatangan'
          ? `${b.tanggalKedatangan} ${b.jamEstimasi || ''}`
          : b[sortField];
      return valA.localeCompare(valB) * factor;
    });
  }, [schedules, filters, sortField, sortDirection]);

  const hasActiveFilter =
    filters.query.trim() !== '' ||
    filters.statusJadwal !== 'all' ||
    filters.asnStatus !== 'all' ||
    filters.tanggal !== '';

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  return (
    <section
      aria-label="Halaman Schedule Inbound"
      className="w-full space-y-5 text-slate-800"
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0077d8]" />
            <h1 className="text-lg font-bold text-[#1d236e]">Schedule Inbound</h1>
          </div>
          <p className="text-xs text-slate-500">
            Pantau jadwal kedatangan armada, kelengkapan dokumen ASN, dan pratinjau Surat Jalan.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl border border-sky-200 bg-[#f0f7ff] px-3 py-1.5 text-xs font-medium text-[#1d236e]">
          <Truck className="w-4 h-4 text-[#0077d8]" />
          <span>Data tiruan lokal aktif ({schedules.length} jadwal)</span>
        </div>
      </header>

      {lastSyncNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">
              ASN <span className="font-mono font-bold">{lastSyncNotice.nomorAsn}</span>{' '}
              {lastSyncNotice.mode === 'created' ? 'berhasil dilampirkan' : 'berhasil diperbarui'}{' '}
              untuk <span className="font-mono font-semibold">{lastSyncNotice.nomorPo}</span>.
              Status ASN kini Sudah dilampirkan.
            </span>
          </div>
          <button
            type="button"
            onClick={clearSyncNotice}
            aria-label="Tutup notifikasi pembaruan ASN"
            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg hover:bg-emerald-100 text-emerald-700 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Jadwal
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1d236e]">{summary.total}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {summary.adaDiSchedule} terjadwal · {summary.tidakDiSchedule} non-schedule
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            ASN Sudah Dilampirkan
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-800">{summary.asnSudah}</div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Siap diperiksa &amp; diperbaiki</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            ASN Belum Ada
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-900">{summary.asnBelum}</div>
          <div className="mt-0.5 text-[11px] text-amber-800">Menunggu input ASN</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Tidak Ada di Schedule
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-800">{summary.tidakDiSchedule}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">Tetap mendukung Input ASN</div>
        </div>
      </div>

      {/* Pesan Bantuan Input ASN */}
      <AsnInputGuidanceBanner
        canInputAsn={effectivePermissions.canInputAsn}
        canPreviewSj={effectivePermissions.canPreviewSj}
        pendingAsnCount={summary.asnBelum}
      />

      {activeAsnSchedule &&
        (asnPanelMode === 'detail' && activeAsnSchedule.asn ? (
          <AsnDetailPanel
            schedule={activeAsnSchedule}
            asn={activeAsnSchedule.asn}
            canEdit={effectivePermissions.canEditAsn}
            onStartEdit={() => {
              setAsnSubmitError(null);
              setAsnPanelMode('form');
            }}
            onPreviewFile={onPreviewAsnFile}
            onClose={() => {
              setActiveAsnScheduleId(null);
              setAsnSubmitError(null);
            }}
          />
        ) : (
          <InlineAsnForm
            schedule={activeAsnSchedule}
            readOnly={
              activeAsnSchedule.asnStatus === 'sudah_dilampirkan' &&
              !effectivePermissions.canEditAsn
            }
            isSubmitting={isSavingAsn}
            submitError={asnSubmitError}
            currentUserName={currentUserName}
            onSubmit={handleInlineAsnSubmit}
            onCancel={() => {
              if (activeAsnSchedule.asn) {
                setAsnPanelMode('detail');
              } else {
                setActiveAsnScheduleId(null);
              }
              setAsnSubmitError(null);
            }}
          />
        ))}

      {/* Filter & Pencarian */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1d236e]">
            <Filter className="w-4 h-4 text-[#0077d8]" />
            <span>Pencarian &amp; Filter Jadwal</span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077d8] hover:text-[#005fa8] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="relative block">
            <span className="sr-only">Cari jadwal inbound</span>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              placeholder="Cari PO, IN, supplier, atau ASN..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            />
          </label>

          <label className="block">
            <span className="sr-only">Filter status jadwal</span>
            <select
              aria-label="Filter status jadwal"
              value={filters.statusJadwal}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  statusJadwal: e.target.value as ScheduleFilterState['statusJadwal'],
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            >
              <option value="all">Semua Status Jadwal</option>
              <option value="ada_di_schedule">Ada di Schedule</option>
              <option value="tidak_ada_di_schedule">Tidak ada di Schedule</option>
            </select>
          </label>

          <label className="block">
            <span className="sr-only">Filter status ASN</span>
            <select
              aria-label="Filter status ASN"
              value={filters.asnStatus}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  asnStatus: e.target.value as ScheduleFilterState['asnStatus'],
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            >
              <option value="all">Semua Status ASN</option>
              <option value="belum_ada">ASN Belum ada</option>
              <option value="sudah_dilampirkan">ASN Sudah dilampirkan</option>
            </select>
          </label>

          <label className="block">
            <span className="sr-only">Filter tanggal kedatangan</span>
            <input
              type="date"
              aria-label="Filter tanggal kedatangan"
              value={filters.tanggal}
              onChange={(e) => setFilters((prev) => ({ ...prev, tanggal: e.target.value }))}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            />
          </label>
        </div>
      </div>

      {/* Tabel Daftar Jadwal */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1d236e]">Daftar Jadwal Inbound</h2>
          <span className="text-xs text-slate-500">
            Menampilkan {filteredSchedules.length} dari {schedules.length} jadwal
          </span>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="p-10 flex flex-col items-center justify-center gap-3 text-center"
          >
            <Loader2 className="w-6 h-6 text-[#0077d8] animate-spin" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#1d236e]">Memuat daftar jadwal inbound...</p>
              <p className="text-xs text-slate-500">
                Mohon tunggu sebentar, sistem sedang menyiapkan data jadwal dan status ASN.
              </p>
            </div>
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
              <p className="text-sm font-bold text-rose-800">Gagal memuat jadwal inbound</p>
              <p className="text-xs text-rose-700">{errorMessage}</p>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-1 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Coba Muat Ulang
              </button>
            )}
          </div>
        ) : schedules.length === 0 ? (
          <div className="p-10 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
              <CalendarX2 className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-semibold text-slate-700">Belum ada jadwal inbound</p>
              <p className="text-xs text-slate-500">
                Jadwal kedatangan armada yang masuk akan tampil otomatis di sini beserta status ASN.
              </p>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-1 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat Ulang Data
              </button>
            )}
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada jadwal yang cocok dengan filter saat ini.
            </p>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau reset filter untuk melihat seluruh jadwal inbound.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Tampilkan Semua Jadwal
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Tampilan Tabel Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('nomorPo')}
                        className="inline-flex items-center gap-1 hover:text-[#1d236e] cursor-pointer"
                      >
                        <span>Nomor PO</span>
                        {renderSortIcon('nomorPo')}
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('nomorIn')}
                        className="inline-flex items-center gap-1 hover:text-[#1d236e] cursor-pointer"
                      >
                        <span>Nomor IN</span>
                        {renderSortIcon('nomorIn')}
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('tanggalKedatangan')}
                        className="inline-flex items-center gap-1 hover:text-[#1d236e] cursor-pointer"
                      >
                        <span>Tanggal Kedatangan</span>
                        {renderSortIcon('tanggalKedatangan')}
                      </button>
                    </th>
                    <th className="py-3 px-4">Supplier &amp; Armada</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status Jadwal</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status ASN</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap min-w-[232px]">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredSchedules.map((row) => (
                    <ScheduleAsnTableRow
                      key={row.id}
                      row={row}
                      permissions={effectivePermissions}
                      isHighlighted={lastSyncNotice?.scheduleId === row.id}
                      onOpenInputAsn={handleOpenInputAsn}
                      onOpenAsnDetail={handleOpenAsnDetail}
                      onPreviewSj={handlePreviewSj}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tampilan Kartu Mobile */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredSchedules.map((row) => (
                <ScheduleAsnCardRow
                  key={row.id}
                  row={row}
                  permissions={effectivePermissions}
                  isHighlighted={lastSyncNotice?.scheduleId === row.id}
                  onOpenInputAsn={handleOpenInputAsn}
                  onOpenAsnDetail={handleOpenAsnDetail}
                  onPreviewSj={handlePreviewSj}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {activeSjDocument && effectivePermissions.canPreviewSj && (
        <SuratJalanPdfViewer
          document={activeSjDocument}
          mode="modal"
          canPreview={effectivePermissions.canPreviewSj}
          canDownload={effectivePermissions.canPreviewSj}
          currentUserRole={currentUserRole}
          onClose={closeSjPreview}
        />
      )}
    </section>
  );
};
