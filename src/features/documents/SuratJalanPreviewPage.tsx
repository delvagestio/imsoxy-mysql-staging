import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileSearch,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { formatFileSize } from '../schedules/asnValidation';
import { formatScheduleDate, formatScheduleDateTime } from '../schedules/dateFormat';
import { ExportPdfSjButton } from './ExportPdfSjButton';
import { MOCK_SURAT_JALAN_DOCUMENTS } from './mockDocuments';
import {
  getPreviewAccessDeniedMessage,
  resolveDocumentPreviewPermissions,
} from './permissions';
import type { DocumentRolePermissionFlags } from './permissions';
import { SuratJalanGuidanceBanner } from './SuratJalanGuidanceBanner';
import { SuratJalanPdfViewer } from './SuratJalanPdfViewer';
import { useSuratJalanPreview } from './useSuratJalanPreview';
import type {
  DocumentKind,
  DocumentPreviewPermissions,
  SuratJalanDocument,
  SuratJalanFilterState,
} from './types';

export interface SuratJalanPreviewPageProps {
  initialDocuments?: SuratJalanDocument[];
  initialSelectedDocumentId?: string | null;
  currentUserRole?: string;
  rolePermissions?: DocumentRolePermissionFlags | null;
  permissions?: Partial<DocumentPreviewPermissions>;
  isLoading?: boolean;
  errorMessage?: string | null;
  simulatePreviewFailure?: boolean;
  simulateSlowNetwork?: boolean;
  onRetry?: () => void;
  onSelectDocument?: (document: SuratJalanDocument) => void;
  renderViewer?: (context: {
    document: SuratJalanDocument;
    canDownload: boolean;
    onClose: () => void;
  }) => React.ReactNode;
}

const INITIAL_FILTERS: SuratJalanFilterState = {
  query: '',
  documentKind: 'all',
  tanggal: '',
};

const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  surat_jalan: 'Surat Jalan (SJ)',
  asn: 'Dokumen ASN',
  ba_document: 'Berita Acara (BA)',
};

export const SuratJalanPreviewPage: React.FC<SuratJalanPreviewPageProps> = ({
  initialDocuments = MOCK_SURAT_JALAN_DOCUMENTS,
  initialSelectedDocumentId = null,
  currentUserRole,
  rolePermissions = null,
  permissions,
  isLoading = false,
  errorMessage = null,
  simulatePreviewFailure = false,
  simulateSlowNetwork = false,
  onRetry,
  onSelectDocument,
  renderViewer,
}) => {
  const [filters, setFilters] = useState<SuratJalanFilterState>(INITIAL_FILTERS);
  const initialDocument = useMemo(
    () =>
      initialSelectedDocumentId
        ? initialDocuments.find((doc) => doc.id === initialSelectedDocumentId) ?? null
        : null,
    [initialDocuments, initialSelectedDocumentId]
  );

  const { activeDocument: selectedDocument, openDocument, closePreview } =
    useSuratJalanPreview({
      documents: initialDocuments,
      initialDocument,
      onOpen: onSelectDocument,
    });

  const effectivePermissions: DocumentPreviewPermissions = useMemo(
    () =>
      resolveDocumentPreviewPermissions({
        role: currentUserRole,
        rolePermissions,
        overrides: permissions,
      }),
    [currentUserRole, rolePermissions, permissions]
  );

  useEffect(() => {
    if (selectedDocument && !effectivePermissions.canPreviewSj) {
      closePreview();
    }
  }, [selectedDocument, effectivePermissions.canPreviewSj, closePreview]);

  const filteredDocuments = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return initialDocuments.filter((doc) => {
      if (filters.documentKind !== 'all' && doc.documentKind !== filters.documentKind) {
        return false;
      }
      if (filters.tanggal && doc.tanggalTerbit !== filters.tanggal) {
        return false;
      }
      if (q) {
        const haystack = [
          doc.nomorSj,
          doc.nomorPo,
          doc.nomorIn,
          doc.namaSupplier,
          doc.fileName,
          doc.noPolisi ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [initialDocuments, filters]);

  const hasActiveFilter =
    filters.query.trim() !== '' ||
    filters.documentKind !== 'all' ||
    filters.tanggal !== '';

  const summary = useMemo(() => {
    const total = initialDocuments.length;
    const totalPages = initialDocuments.reduce((acc, doc) => acc + doc.pageCount, 0);
    const totalBytes = initialDocuments.reduce((acc, doc) => acc + doc.sizeBytes, 0);
    return { total, totalPages, totalBytes };
  }, [initialDocuments]);

  const handleOpenPreview = (doc: SuratJalanDocument) => {
    if (!effectivePermissions.canPreviewSj) return;
    openDocument(doc);
  };

  return (
    <section
      aria-label="Halaman Pratinjau Surat Jalan"
      className="w-full space-y-5 text-slate-800"
    >
      {/* Header Halaman */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileSearch aria-hidden="true" className="w-5 h-5 text-[#0077d8]" />
            <h1 className="text-lg font-bold text-[#1d236e]">Pratinjau Surat Jalan</h1>
          </div>
          <p className="text-xs text-slate-500">
            Periksa isi dokumen Surat Jalan (SJ) langsung di dalam aplikasi sebelum mengunduh salinan PDF.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl border border-sky-200 bg-[#f0f7ff] px-3 py-1.5 text-xs font-medium text-[#1d236e]">
          {effectivePermissions.canPreviewSj ? (
            <>
              <ShieldCheck aria-hidden="true" className="w-4 h-4 text-emerald-600" />
              <span>Akses Pratinjau Aktif ({summary.total} dokumen)</span>
            </>
          ) : (
            <>
              <ShieldAlert aria-hidden="true" className="w-4 h-4 text-amber-600" />
              <span>Akses Pratinjau Dibatasi</span>
            </>
          )}
        </div>
      </header>

      {/* Ringkasan KPI Dokumen */}
      {!effectivePermissions.canPreviewSj && (
        <div
          role="alert"
          data-testid="sj-permission-banner"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <ShieldAlert aria-hidden="true" className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <p>{getPreviewAccessDeniedMessage(currentUserRole)}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Dokumen Surat Jalan
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1d236e]">{summary.total}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Tersimpan di penyimpanan objek terenkripsi
          </div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-[#f0f7ff]/60 px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0077d8]">
            Total Halaman Siap Pratinjau
          </div>
          <div className="mt-1 text-2xl font-bold text-[#1d236e]">{summary.totalPages}</div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            Mendukung gulir halaman &amp; perbesaran
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Ukuran Berkas
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-800">
            {formatFileSize(summary.totalBytes)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Dibuka lewat tautan sementara berbatas waktu
          </div>
        </div>
      </div>

      {/* Pesan Bantuan Penampil Pratinjau SJ */}
      <SuratJalanGuidanceBanner canPreviewSj={effectivePermissions.canPreviewSj} />

      {/* Filter & Pencarian Dokumen */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1d236e]">
            <Filter aria-hidden="true" className="w-4 h-4 text-[#0077d8]" />
            <span>Pencarian &amp; Filter Dokumen</span>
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
            <span className="sr-only">Cari dokumen Surat Jalan</span>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              placeholder="Cari nomor SJ, PO, IN, atau supplier..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            />
          </label>

          <label className="block">
            <span className="sr-only">Filter jenis dokumen</span>
            <select
              aria-label="Filter jenis dokumen"
              value={filters.documentKind}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  documentKind: e.target.value as SuratJalanFilterState['documentKind'],
                }))
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            >
              <option value="all">Semua Jenis Dokumen</option>
              <option value="surat_jalan">Surat Jalan (SJ)</option>
              <option value="asn">Dokumen ASN</option>
              <option value="ba_document">Berita Acara (BA)</option>
            </select>
          </label>

          <label className="block">
            <span className="sr-only">Filter tanggal terbit</span>
            <input
              type="date"
              aria-label="Filter tanggal terbit"
              value={filters.tanggal}
              onChange={(e) => setFilters((prev) => ({ ...prev, tanggal: e.target.value }))}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0077d8]/25 focus:border-[#0077d8]"
            />
          </label>
        </div>
      </div>

      {/* Daftar Dokumen Surat Jalan */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1d236e]">Daftar Dokumen Surat Jalan</h2>
          <span className="text-xs text-slate-500">
            Menampilkan {filteredDocuments.length} dari {initialDocuments.length} dokumen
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
              <p className="text-sm font-semibold text-[#1d236e]">
                Memuat daftar dokumen Surat Jalan...
              </p>
              <p className="text-xs text-slate-500">
                Sistem sedang menyiapkan metadata berkas dan status ketersediaan pratinjau.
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
              <p className="text-sm font-bold text-rose-800">
                Gagal memuat daftar Surat Jalan
              </p>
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
        ) : filteredDocuments.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada dokumen Surat Jalan yang sesuai.
            </p>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau reset filter untuk menampilkan seluruh dokumen.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => setFilters(INITIAL_FILTERS)}
                className="mt-2 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Tampilkan Semua Dokumen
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
                    <th className="py-3 px-4">Dokumen &amp; Nomor SJ</th>
                    <th className="py-3 px-4">Referensi PO / IN</th>
                    <th className="py-3 px-4">Supplier &amp; Armada</th>
                    <th className="py-3 px-4 whitespace-nowrap">Tanggal &amp; Ukuran</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap min-w-[168px]">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredDocuments.map((doc) => {
                    const isSelected = selectedDocument?.id === doc.id;
                    return (
                      <tr
                        key={doc.id}
                        className={
                          isSelected
                            ? 'bg-[#f0f7ff]/70 transition-colors'
                            : 'hover:bg-slate-50/80 transition-colors'
                        }
                      >
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-start gap-2.5">
                            <FileText
                              aria-hidden="true"
                              className="w-4 h-4 text-rose-600 mt-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-[#1d236e]">
                                {doc.nomorSj}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
                                {doc.fileName}
                              </div>
                              <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                {DOCUMENT_KIND_LABELS[doc.documentKind]} · {doc.pageCount} hal
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-mono font-semibold text-slate-800">
                            {doc.nomorPo}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                            {doc.nomorIn}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-semibold text-slate-800">{doc.namaSupplier}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {doc.noPolisi ? `Armada ${doc.noPolisi}` : 'Tanpa info armada'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-medium text-slate-800">
                            {formatScheduleDate(doc.tanggalTerbit)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {formatFileSize(doc.sizeBytes)} · {doc.uploadedByName}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap min-w-[168px]">
                          {effectivePermissions.canPreviewSj ? (
                            <ExportPdfSjButton
                              compact
                              targetName={doc.nomorSj}
                              onClick={() => handleOpenPreview(doc)}
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Izin pratinjau diperlukan
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Kartu Mobile */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredDocuments.map((doc) => (
                <article key={doc.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-[#1d236e]">{doc.nomorSj}</div>
                      <div className="text-[11px] text-slate-500 truncate">{doc.fileName}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold shrink-0">
                      {doc.pageCount} hal
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-50 rounded-xl p-2.5">
                    <div>
                      <div className="text-slate-400">Nomor PO</div>
                      <div className="font-mono font-semibold text-slate-800">{doc.nomorPo}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Tanggal</div>
                      <div className="font-semibold text-slate-800">
                        {formatScheduleDate(doc.tanggalTerbit)}
                      </div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-slate-400">Supplier</div>
                      <div className="font-semibold text-slate-800">{doc.namaSupplier}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500">
                      {formatFileSize(doc.sizeBytes)} · Diunggah {formatScheduleDateTime(doc.uploadedAt)}
                    </span>
                    {effectivePermissions.canPreviewSj ? (
                      <ExportPdfSjButton
                        compact
                        variant="primary"
                        targetName={doc.nomorSj}
                        onClick={() => handleOpenPreview(doc)}
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Dibatasi</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Slot Penampil Pratinjau Aktif */}
      {selectedDocument &&
        effectivePermissions.canPreviewSj &&
        (renderViewer ? (
          renderViewer({
            document: selectedDocument,
            canDownload: effectivePermissions.canDownloadSj,
            onClose: closePreview,
          })
        ) : (
          <SuratJalanPdfViewer
            document={selectedDocument}
            mode="modal"
            canPreview={effectivePermissions.canPreviewSj}
            canDownload={effectivePermissions.canDownloadSj}
            currentUserRole={currentUserRole}
            simulateLoadFailure={simulatePreviewFailure}
            simulateSlowNetwork={simulateSlowNetwork}
            onClose={closePreview}
          />
        ))}
    </section>
  );
};
