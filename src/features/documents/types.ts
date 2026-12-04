export type DocumentKind = 'surat_jalan' | 'asn' | 'ba_document';

export type DocumentPreviewLoadState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'error'
  | 'expired';

export interface SuratJalanItemLine {
  sku: string;
  namaBarang: string;
  qtyKirim: number;
  satuan: string;
  keterangan?: string;
}

export interface SuratJalanPageData {
  pageNumber: number;
  sectionTitle: string;
  items: SuratJalanItemLine[];
  footerNote?: string;
}

export interface SuratJalanDocument {
  id: string;
  mediaObjectId: string;
  scheduleId: string | null;
  documentKind: DocumentKind;
  nomorSj: string;
  nomorPo: string;
  nomorIn: string;
  namaSupplier: string;
  noPolisi?: string;
  tanggalTerbit: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  uploadedByName: string;
  uploadedAt: string;
  catatan?: string;
  pages: SuratJalanPageData[];
}

export interface SignedPreviewLink {
  mediaObjectId: string;
  previewUrl: string;
  downloadUrl: string;
  fileName: string;
  mimeType: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface DocumentPreviewPermissions {
  canPreviewSj: boolean;
  canDownloadSj: boolean;
}

export interface SuratJalanFilterState {
  query: string;
  documentKind: 'all' | DocumentKind;
  tanggal: string;
}
