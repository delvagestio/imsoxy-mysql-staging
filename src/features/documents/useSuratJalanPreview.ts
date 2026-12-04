import { useCallback, useState } from 'react';
import type { InboundScheduleRow } from '../schedules/types';
import {
  MOCK_SURAT_JALAN_DOCUMENTS,
  findSuratJalanByMediaId,
  findSuratJalanByScheduleId,
} from './mockDocuments';
import type { SuratJalanDocument } from './types';

export function resolveSuratJalanForSchedule(
  schedule: InboundScheduleRow,
  documents: SuratJalanDocument[] = MOCK_SURAT_JALAN_DOCUMENTS
): SuratJalanDocument | null {
  const byMedia = findSuratJalanByMediaId(schedule.sjMediaObjectId, documents);
  if (byMedia) return byMedia;

  const bySchedule = findSuratJalanByScheduleId(schedule.id, documents);
  if (bySchedule) return bySchedule;

  if (!schedule.sjMediaObjectId) {
    return null;
  }

  const fileName = schedule.sjFileName || `SJ-${schedule.nomorPo}.pdf`;
  const nomorSj = fileName.replace(/\.pdf$/i, '');

  return {
    id: `doc-${schedule.id}`,
    mediaObjectId: schedule.sjMediaObjectId,
    scheduleId: schedule.id,
    documentKind: 'surat_jalan',
    nomorSj,
    nomorPo: schedule.nomorPo,
    nomorIn: schedule.nomorIn,
    namaSupplier: schedule.namaSupplier,
    noPolisi: schedule.noPolisi,
    tanggalTerbit: schedule.tanggalKedatangan,
    fileName,
    mimeType: 'application/pdf',
    sizeBytes: 245760,
    pageCount: 1,
    uploadedByName: schedule.asn?.filledByName || 'Admin Inbound',
    uploadedAt: schedule.updatedAt,
    catatan: schedule.asn?.catatan,
    pages: [
      {
        pageNumber: 1,
        sectionTitle: 'Ringkasan Pengiriman Surat Jalan',
        items: [],
        footerNote: `Halaman 1 dari 1 · ${schedule.namaSupplier}`,
      },
    ],
  };
}

export interface UseSuratJalanPreviewOptions {
  documents?: SuratJalanDocument[];
  initialDocument?: SuratJalanDocument | null;
  onOpen?: (document: SuratJalanDocument) => void;
  onClose?: () => void;
}

export interface UseSuratJalanPreviewResult {
  activeDocument: SuratJalanDocument | null;
  isOpen: boolean;
  openDocument: (document: SuratJalanDocument) => void;
  openForSchedule: (schedule: InboundScheduleRow) => SuratJalanDocument | null;
  closePreview: () => void;
}

export function useSuratJalanPreview(
  options: UseSuratJalanPreviewOptions = {}
): UseSuratJalanPreviewResult {
  const {
    documents = MOCK_SURAT_JALAN_DOCUMENTS,
    initialDocument = null,
    onOpen,
    onClose,
  } = options;

  const [activeDocument, setActiveDocument] = useState<SuratJalanDocument | null>(
    initialDocument
  );

  const openDocument = useCallback(
    (document: SuratJalanDocument) => {
      setActiveDocument(document);
      onOpen?.(document);
    },
    [onOpen]
  );

  const openForSchedule = useCallback(
    (schedule: InboundScheduleRow): SuratJalanDocument | null => {
      const resolved = resolveSuratJalanForSchedule(schedule, documents);
      if (!resolved) return null;
      setActiveDocument(resolved);
      onOpen?.(resolved);
      return resolved;
    },
    [documents, onOpen]
  );

  const closePreview = useCallback(() => {
    setActiveDocument(null);
    onClose?.();
  }, [onClose]);

  return {
    activeDocument,
    isOpen: activeDocument !== null,
    openDocument,
    openForSchedule,
    closePreview,
  };
}
