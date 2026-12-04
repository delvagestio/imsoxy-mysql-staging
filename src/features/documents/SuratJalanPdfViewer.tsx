import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatFileSize } from '../schedules/asnValidation';
import { formatScheduleDate, formatScheduleDateTime } from '../schedules/dateFormat';
import { downloadSuratJalanDocument } from './documentDownload';
import { getPreviewAccessDeniedMessage } from './permissions';
import {
  formatRemainingTtl,
  useSignedDocumentLoader,
} from './useSignedDocumentLoader';
import type {
  DocumentPreviewLoadState,
  SignedPreviewLink,
  SuratJalanDocument,
} from './types';

export const PDF_ZOOM_MIN = 50;
export const PDF_ZOOM_MAX = 200;
export const PDF_ZOOM_STEP = 25;
export const PDF_ZOOM_PRESETS = [50, 75, 100, 125, 150, 200] as const;

export function clampZoomPercent(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.min(PDF_ZOOM_MAX, Math.max(PDF_ZOOM_MIN, Math.round(value)));
}

export function clampPageNumber(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, totalPages);
  if (!Number.isFinite(page)) return 1;
  return Math.min(safeTotal, Math.max(1, Math.round(page)));
}

export interface SuratJalanPdfViewerProps {
  document: SuratJalanDocument;
  signedLink?: SignedPreviewLink | null;
  loadState?: DocumentPreviewLoadState;
  loadError?: string | null;
  isSlowNetwork?: boolean;
  simulateLoadFailure?: boolean;
  simulateSlowNetwork?: boolean;
  fetchSignedLink?: (document: SuratJalanDocument) => Promise<SignedPreviewLink>;
  mode?: 'modal' | 'inline';
  renderMode?: 'structured' | 'native';
  initialZoomPercent?: number;
  canPreview?: boolean;
  canDownload?: boolean;
  currentUserRole?: string;
  isDownloadDisabled?: boolean;
  toolbarExtra?: React.ReactNode;
  banner?: React.ReactNode;
  onRetryLoad?: () => void;
  onDownload?: (
    document: SuratJalanDocument,
    signedLink: SignedPreviewLink | null
  ) => Promise<void> | void;
  onClose?: () => void;
  onZoomChange?: (zoomPercent: number) => void;
  onPageChange?: (pageNumber: number) => void;
}

export const SuratJalanPdfViewer: React.FC<SuratJalanPdfViewerProps> = ({
  document,
  signedLink: controlledSignedLink,
  loadState: controlledLoadState,
  loadError: controlledLoadError,
  isSlowNetwork: controlledIsSlowNetwork,
  simulateLoadFailure = false,
  simulateSlowNetwork = false,
  fetchSignedLink,
  mode = 'modal',
  renderMode = 'structured',
  initialZoomPercent = 100,
  canPreview = true,
  canDownload = true,
  currentUserRole,
  isDownloadDisabled = false,
  toolbarExtra,
  banner,
  onRetryLoad,
  onDownload,
  onClose,
  onZoomChange,
  onPageChange,
}) => {
  const isControlledLoad = controlledLoadState !== undefined;
  const loader = useSignedDocumentLoader({
    document,
    enabled: !isControlledLoad && canPreview,
    simulateFailure: simulateLoadFailure,
    simulateSlowNetwork,
    fetchSignedLink,
  });

  const effectiveLoadState: DocumentPreviewLoadState = isControlledLoad
    ? controlledLoadState
    : loader.loadState;
  const effectiveSignedLink =
    controlledSignedLink !== undefined ? controlledSignedLink : loader.signedLink;
  const effectiveLoadError =
    controlledLoadError !== undefined ? controlledLoadError : loader.errorMessage;
  const effectiveIsSlowNetwork =
    controlledIsSlowNetwork !== undefined ? controlledIsSlowNetwork : loader.isSlowNetwork;
  const remainingSeconds = isControlledLoad ? null : loader.remainingSeconds;

  const handleRetryLoad = useCallback(() => {
    if (onRetryLoad) {
      onRetryLoad();
      return;
    }
    loader.reload();
  }, [onRetryLoad, loader]);
  const pages = useMemo(() => {
    if (document.pages.length > 0) return document.pages;
    return [
      {
        pageNumber: 1,
        sectionTitle: 'Ringkasan Surat Jalan',
        items: [],
        footerNote: `Halaman 1 dari ${Math.max(1, document.pageCount)}`,
      },
    ];
  }, [document.pages, document.pageCount]);

  const totalPages = Math.max(document.pageCount, pages.length, 1);
  const [zoomPercent, setZoomPercent] = useState(() => clampZoomPercent(initialZoomPercent));
  const [currentPage, setCurrentPage] = useState(1);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<number, HTMLElement | null>>({});

  useEffect(() => {
    setCurrentPage(1);
    setDownloadStatus(null);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [document.id]);

  const effectiveCanDownload = canPreview && canDownload;

  const handleDownloadClick = useCallback(async () => {
    if (!effectiveCanDownload || isDownloadDisabled || isDownloading) return;
    setIsDownloading(true);
    setDownloadStatus(null);
    try {
      if (onDownload) {
        await onDownload(document, effectiveSignedLink);
        setDownloadStatus({
          kind: 'success',
          message: `Salinan ${document.fileName} berhasil disiapkan untuk diunduh.`,
        });
      } else {
        const result = await downloadSuratJalanDocument(document, effectiveSignedLink);
        setDownloadStatus({
          kind: 'success',
          message: result.message,
        });
      }
    } catch (err) {
      setDownloadStatus({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengunduh berkas Surat Jalan. Silakan coba lagi.',
      });
    } finally {
      setIsDownloading(false);
    }
  }, [
    effectiveCanDownload,
    isDownloadDisabled,
    isDownloading,
    onDownload,
    document,
    effectiveSignedLink,
  ]);

  const updateZoom = useCallback(
    (nextZoom: number) => {
      const clamped = clampZoomPercent(nextZoom);
      setZoomPercent(clamped);
      onZoomChange?.(clamped);
    },
    [onZoomChange]
  );

  const handleZoomOut = useCallback(() => {
    updateZoom(zoomPercent - PDF_ZOOM_STEP);
  }, [zoomPercent, updateZoom]);

  const handleZoomIn = useCallback(() => {
    updateZoom(zoomPercent + PDF_ZOOM_STEP);
  }, [zoomPercent, updateZoom]);

  const handleZoomReset = useCallback(() => {
    updateZoom(100);
  }, [updateZoom]);

  const goToPage = useCallback(
    (targetPage: number) => {
      const clamped = clampPageNumber(targetPage, totalPages);
      setCurrentPage(clamped);
      onPageChange?.(clamped);
      const node = pageRefs.current[clamped];
      if (node && typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [totalPages, onPageChange]
  );

  const handleCanvasScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const anchorY = containerRect.top + containerRect.height * 0.28;
    let closestPage = currentPage;
    let closestDistance = Number.POSITIVE_INFINITY;

    for (const page of pages) {
      const el = pageRefs.current[page.pageNumber];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const distance = Math.abs(rect.top - anchorY);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestPage = page.pageNumber;
      }
    }

    if (closestPage !== currentPage) {
      setCurrentPage(closestPage);
      onPageChange?.(closestPage);
    }
  }, [currentPage, pages, onPageChange]);

  useEffect(() => {
    if (mode !== 'modal') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isInputFocused) return;

      if (event.key === 'Escape' && onClose) {
        event.preventDefault();
        onClose();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        updateZoom(zoomPercent + PDF_ZOOM_STEP);
      } else if (event.key === '-') {
        event.preventDefault();
        updateZoom(zoomPercent - PDF_ZOOM_STEP);
      } else if (event.key === '0') {
        event.preventDefault();
        updateZoom(100);
      } else if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        if (currentPage < totalPages) {
          event.preventDefault();
          goToPage(currentPage + 1);
        }
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        if (currentPage > 1) {
          event.preventDefault();
          goToPage(currentPage - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose, zoomPercent, updateZoom, currentPage, totalPages, goToPage]);

  const useNativeIframe =
    renderMode === 'native' &&
    Boolean(effectiveSignedLink?.previewUrl) &&
    document.mimeType === 'application/pdf';

  const isViewerReady = effectiveLoadState === 'ready' || effectiveLoadState === 'idle';
  const scaledWidthPx = Math.round((680 * zoomPercent) / 100);

  const viewerCard = (
    <div
      data-testid="sj-pdf-viewer"
      className={
        mode === 'modal'
          ? 'w-full max-w-5xl h-[90vh] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden'
          : 'w-full rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col overflow-hidden'
      }
    >
      {/* Toolbar Pratinjau ala Google Drive */}
      <header className="px-4 py-3 border-b border-slate-200 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
            <FileText aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">{document.fileName}</h2>
            <p className="text-[11px] text-slate-300 truncate">
              {document.nomorSj} · PO {document.nomorPo} · {formatFileSize(document.sizeBytes)}
            </p>
          </div>
        </div>

        {/* Kontrol Navigasi Halaman & Zoom */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Navigasi Halaman */}
          <div
            role="group"
            aria-label="Navigasi halaman dokumen"
            className="inline-flex items-center rounded-lg bg-slate-800 border border-slate-700 p-0.5"
          >
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="Halaman sebelumnya"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span
              data-testid="sj-page-indicator"
              className="px-2.5 text-xs font-mono font-semibold text-slate-100 select-none"
            >
              Hal {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              aria-label="Halaman berikutnya"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Kontrol Zoom */}
          <div
            role="group"
            aria-label="Kontrol perbesaran dokumen"
            className="inline-flex items-center rounded-lg bg-slate-800 border border-slate-700 p-0.5"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomPercent <= PDF_ZOOM_MIN}
              aria-label="Perkecil dokumen"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <select
              aria-label="Pilih tingkat perbesaran"
              value={
                PDF_ZOOM_PRESETS.includes(zoomPercent as (typeof PDF_ZOOM_PRESETS)[number])
                  ? zoomPercent
                  : ''
              }
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed) && parsed > 0) {
                  updateZoom(parsed);
                }
              }}
              className="min-h-[32px] bg-transparent px-1.5 text-xs font-mono font-semibold text-slate-100 focus:outline-none cursor-pointer"
            >
              {!PDF_ZOOM_PRESETS.includes(zoomPercent as (typeof PDF_ZOOM_PRESETS)[number]) && (
                <option value="" className="text-slate-900">
                  {zoomPercent}%
                </option>
              )}
              {PDF_ZOOM_PRESETS.map((preset) => (
                <option key={preset} value={preset} className="text-slate-900">
                  {preset}%
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomPercent >= PDF_ZOOM_MAX}
              aria-label="Perbesar dokumen"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleZoomReset}
              disabled={zoomPercent === 100}
              aria-label="Atur ulang perbesaran ke 100%"
              title="Reset zoom 100%"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-slate-300 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {toolbarExtra}

          {effectiveCanDownload && (
            <button
              type="button"
              data-action="download-sj"
              onClick={handleDownloadClick}
              disabled={isDownloadDisabled || isDownloading}
              aria-label={`Unduh berkas ${document.fileName}`}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 aria-hidden="true" className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download aria-hidden="true" className="w-3.5 h-3.5" />
              )}
              <span>{isDownloading ? 'Menyiapkan...' : 'Unduh'}</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau Surat Jalan"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {downloadStatus && (
        <div
          role={downloadStatus.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`px-4 py-2 border-b flex items-center justify-between gap-2 text-xs ${
            downloadStatus.kind === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {downloadStatus.kind === 'error' ? (
              <AlertCircle aria-hidden="true" className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span className="truncate">{downloadStatus.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setDownloadStatus(null)}
            aria-label="Tutup notifikasi unduhan"
            className="min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-md hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {banner}

      {/* Kanvas Dokumen Dapat Digulir */}
      <div
        ref={scrollContainerRef}
        onScroll={handleCanvasScroll}
        data-testid="sj-scroll-canvas"
        className={
          mode === 'modal'
            ? 'flex-1 overflow-auto bg-slate-200/80 p-4 sm:p-6'
            : 'max-h-[72vh] overflow-auto bg-slate-200/80 p-4 sm:p-6'
        }
      >
        {!canPreview ? (
          <div
            role="alert"
            data-testid="sj-preview-forbidden"
            className="min-h-[360px] h-full flex flex-col items-center justify-center gap-4 text-center px-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <ShieldAlert aria-hidden="true" className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <p className="text-sm font-bold text-slate-900">
                Akses Pratinjau Surat Jalan Dibatasi
              </p>
              <p className="text-xs text-slate-600">
                {getPreviewAccessDeniedMessage(currentUserRole)}
              </p>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Kembali ke Daftar
              </button>
            )}
          </div>
        ) : effectiveLoadState === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            data-testid="sj-preview-loading"
            className="min-h-[360px] h-full flex flex-col items-center justify-center gap-4 text-center px-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
              <Loader2 aria-hidden="true" className="w-6 h-6 text-[#0077d8] animate-spin" />
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-bold text-[#1d236e]">
                Memuat pratinjau Surat Jalan...
              </p>
              <p className="text-xs text-slate-600">
                Menyiapkan tautan sementara untuk{' '}
                <span className="font-mono font-semibold text-slate-800">{document.fileName}</span>.
              </p>
              {effectiveIsSlowNetwork && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
                  Koneksi jaringan tampak lambat. Anda dapat menunggu sejenak atau mengunduh salinan langsung.
                </p>
              )}
            </div>
            {effectiveIsSlowNetwork && canDownload && (
              <button
                type="button"
                onClick={handleDownloadClick}
                disabled={isDownloadDisabled || isDownloading}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
              >
                <Download aria-hidden="true" className="w-3.5 h-3.5" />
                Unduh Langsung ({formatFileSize(document.sizeBytes)})
              </button>
            )}
          </div>
        ) : effectiveLoadState === 'error' ? (
          <div
            role="alert"
            data-testid="sj-preview-error"
            className="min-h-[360px] h-full flex flex-col items-center justify-center gap-4 text-center px-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <WifiOff aria-hidden="true" className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <p className="text-sm font-bold text-rose-900">
                Berkas Surat Jalan gagal dimuat
              </p>
              <p className="text-xs text-rose-800">
                {effectiveLoadError ||
                  'Terjadi kendala saat membuka pratinjau dokumen. Coba muat ulang atau unduh salinan PDF.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                data-action="retry-preview-sj"
                onClick={handleRetryLoad}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
                Coba Lagi
              </button>
              {canDownload && (
                <button
                  type="button"
                  data-action="fallback-download-sj"
                  onClick={handleDownloadClick}
                  disabled={isDownloadDisabled || isDownloading}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  <Download aria-hidden="true" className="w-3.5 h-3.5 text-[#0077d8]" />
                  Unduh Berkas
                </button>
              )}
            </div>
          </div>
        ) : effectiveLoadState === 'expired' ? (
          <div
            role="alert"
            data-testid="sj-preview-expired"
            className="min-h-[360px] h-full flex flex-col items-center justify-center gap-4 text-center px-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <AlertTriangle aria-hidden="true" className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <p className="text-sm font-bold text-amber-950">
                Tautan sementara pratinjau telah kedaluwarsa
              </p>
              <p className="text-xs text-amber-900">
                Demi keamanan dokumen, tautan pratinjau berlaku terbatas. Muat ulang tautan untuk melanjutkan membaca.
              </p>
            </div>
            <button
              type="button"
              data-action="refresh-signed-link"
              onClick={handleRetryLoad}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
              Muat Ulang Tautan
            </button>
          </div>
        ) : useNativeIframe && effectiveSignedLink ? (
          <div className="mx-auto w-full max-w-4xl h-full min-h-[540px] rounded-xl overflow-hidden border border-slate-300 bg-white shadow-md">
            <iframe
              src={effectiveSignedLink.previewUrl}
              title={`Pratinjau ${document.fileName}`}
              className="w-full h-full min-h-[540px]"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 pb-4">
            {pages.map((page) => (
              <article
                key={page.pageNumber}
                ref={(node) => {
                  pageRefs.current[page.pageNumber] = node;
                }}
                data-page-number={page.pageNumber}
                aria-label={`Halaman ${page.pageNumber} dari ${totalPages}`}
                style={{ width: `${scaledWidthPx}px` }}
                className="max-w-none rounded-xl border border-slate-300 bg-white shadow-md p-6 sm:p-8 text-slate-800 space-y-5 transition-[width] duration-150"
              >
                {/* Kop Surat Jalan */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#1d236e] pb-4">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#0077d8]">
                      Surat Jalan Pengiriman Inbound
                    </div>
                    <h3 className="text-base sm:text-lg font-bold font-mono text-[#1d236e]">
                      {document.nomorSj}
                    </h3>
                    <div className="text-xs text-slate-600">
                      Pemasok: <span className="font-semibold text-slate-900">{document.namaSupplier}</span>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f0f7ff] border border-sky-200 text-[#1d236e] font-mono text-[11px] font-bold">
                      <Maximize2 aria-hidden="true" className="w-3 h-3 text-[#0077d8]" />
                      Hal {page.pageNumber} / {totalPages}
                    </span>
                    <div className="text-[11px] text-slate-500">
                      Terbit: {formatScheduleDate(document.tanggalTerbit)}
                    </div>
                  </div>
                </div>

                {/* Metadata Pengiriman (Ringkas di semua halaman, lengkap di halaman 1) */}
                {page.pageNumber === 1 && (
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-slate-500">Nomor PO</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                        {document.nomorPo}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-slate-500">Nomor IN</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                        {document.nomorIn}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-slate-500">Armada</dt>
                      <dd className="font-semibold text-slate-900 mt-0.5">
                        {document.noPolisi || 'Belum tercatat'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-slate-500">Diunggah</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {document.uploadedByName}
                      </dd>
                    </div>
                  </dl>
                )}

                {/* Tabel Rincian Barang */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#1d236e]">{page.sectionTitle}</div>
                  {page.items.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100 text-[11px] font-bold text-slate-600 border-b border-slate-200">
                            <th className="py-2 px-3">SKU</th>
                            <th className="py-2 px-3">Nama Barang</th>
                            <th className="py-2 px-3 text-right">Qty</th>
                            <th className="py-2 px-3">Satuan</th>
                            <th className="py-2 px-3">Keterangan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {page.items.map((item) => (
                            <tr key={`${page.pageNumber}-${item.sku}`}>
                              <td className="py-2 px-3 font-mono font-semibold text-[#1d236e] whitespace-nowrap">
                                {item.sku}
                              </td>
                              <td className="py-2 px-3 text-slate-800">{item.namaBarang}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                                {item.qtyKirim}
                              </td>
                              <td className="py-2 px-3 text-slate-600">{item.satuan}</td>
                              <td className="py-2 px-3 text-slate-500">
                                {item.keterangan || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      Tidak ada rincian item pada halaman ini.
                    </p>
                  )}
                </div>

                {/* Catatan Dokumen pada Halaman Terakhir */}
                {page.pageNumber === totalPages && document.catatan && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">Catatan Pengiriman</div>
                    <p className="text-slate-700">{document.catatan}</p>
                  </div>
                )}

                {/* Footer Halaman */}
                <footer className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>{page.footerNote || `Halaman ${page.pageNumber} dari ${totalPages}`}</span>
                  <span>Diunggah {formatScheduleDateTime(document.uploadedAt)}</span>
                </footer>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Bilah Status Bawah */}
      <footer className="px-4 py-2 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span>
          Zoom <span className="font-mono font-semibold text-slate-800">{zoomPercent}%</span> ·
          Halaman <span className="font-mono font-semibold text-slate-800">{currentPage}</span> dari{' '}
          <span className="font-mono font-semibold text-slate-800">{totalPages}</span>
        </span>
        {isViewerReady && remainingSeconds !== null ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
            <Clock aria-hidden="true" className="w-3 h-3" />
            Tautan sementara aktif ({formatRemainingTtl(remainingSeconds)})
          </span>
        ) : (
          <span>
            Gulir ke bawah untuk membaca halaman berikutnya atau gunakan tombol +/- untuk zoom.
          </span>
        )}
      </footer>
    </div>
  );

  if (mode === 'inline') {
    return viewerCard;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau Surat Jalan ${document.fileName}`}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
    >
      {viewerCard}
    </div>
  );
};
