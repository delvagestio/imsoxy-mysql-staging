import type { SignedPreviewLink, SuratJalanDocument } from './types';

export const MOCK_SURAT_JALAN_DOCUMENTS: SuratJalanDocument[] = [
  {
    id: 'doc-sj-001',
    mediaObjectId: 'media-sj-001',
    scheduleId: 'sch-2026-001',
    documentKind: 'surat_jalan',
    nomorSj: 'SJ-SMJ-20261129-001',
    nomorPo: 'PO-OXY-20261129-001',
    nomorIn: 'IN-BKS-20261129-014',
    namaSupplier: 'PT Sumber Makmur Jaya',
    noPolisi: 'B 9241 KXU',
    tanggalTerbit: '2026-11-29',
    fileName: 'SJ-SMJ-20261129-001.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 342180,
    pageCount: 2,
    uploadedByName: 'Rina Kusuma',
    uploadedAt: '2026-11-28T07:20:00Z',
    catatan: 'Pengiriman reguler shift pagi, segel kontainer utuh.',
    pages: [
      {
        pageNumber: 1,
        sectionTitle: 'Rincian Pengiriman — Koli 1 s.d. 30',
        items: [
          {
            sku: 'SKU-OXY-1001',
            namaBarang: 'Kabel Fiber Optik 24 Core Outdoor',
            qtyKirim: 15,
            satuan: 'Roll',
            keterangan: 'Lot #26A',
          },
          {
            sku: 'SKU-OXY-1008',
            namaBarang: 'ONT Dual Band Wi-Fi 6',
            qtyKirim: 120,
            satuan: 'Unit',
            keterangan: 'Serial terlampir',
          },
          {
            sku: 'SKU-OXY-1022',
            namaBarang: 'Optical Distribution Box 16 Port',
            qtyKirim: 40,
            satuan: 'Box',
            keterangan: 'Kondisi baik',
          },
        ],
        footerNote: 'Halaman 1 dari 2 · Diterbitkan oleh PT Sumber Makmur Jaya',
      },
      {
        pageNumber: 2,
        sectionTitle: 'Rincian Pengiriman — Aksesoris & Lembar Tanda Tangan',
        items: [
          {
            sku: 'SKU-OXY-1045',
            namaBarang: 'Patchcord SC/APC 3 Meter',
            qtyKirim: 300,
            satuan: 'Pcs',
            keterangan: 'Pack @50 pcs',
          },
          {
            sku: 'SKU-OXY-1051',
            namaBarang: 'Splitter Passive 1:8 PLC',
            qtyKirim: 80,
            satuan: 'Pcs',
            keterangan: 'QC pabrik lolos',
          },
        ],
        footerNote: 'Halaman 2 dari 2 · Verifikasi penerima Gudang Oxygen Bekasi',
      },
    ],
  },
  {
    id: 'doc-sj-002',
    mediaObjectId: 'media-sj-002',
    scheduleId: 'sch-2026-002',
    documentKind: 'surat_jalan',
    nomorSj: 'SJ-KML-20261129-002',
    nomorPo: 'PO-OXY-20261129-002',
    nomorIn: 'IN-BKS-20261129-015',
    namaSupplier: 'CV Karya Mandiri Logistik',
    noPolisi: 'B 9812 UYT',
    tanggalTerbit: '2026-11-29',
    fileName: 'SJ-KML-20261129-002.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 518420,
    pageCount: 3,
    uploadedByName: 'Rina Kusuma',
    uploadedAt: '2026-11-28T09:45:00Z',
    catatan: '12 palet standar, sudah dilengkapi ASN-KML-2026-8841.',
    pages: [
      {
        pageNumber: 1,
        sectionTitle: 'Palet 1–4 · Perangkat Aktif Jaringan',
        items: [
          {
            sku: 'SKU-OXY-2010',
            namaBarang: 'Switch Manageable 24 Port SFP+',
            qtyKirim: 24,
            satuan: 'Unit',
            keterangan: 'Garansi resmi 3 tahun',
          },
          {
            sku: 'SKU-OXY-2014',
            namaBarang: 'SFP+ Transceiver 10G LR 10km',
            qtyKirim: 96,
            satuan: 'Pcs',
            keterangan: 'Box anti-statis',
          },
        ],
        footerNote: 'Halaman 1 dari 3 · CV Karya Mandiri Logistik',
      },
      {
        pageNumber: 2,
        sectionTitle: 'Palet 5–8 · Rak & Enclosure',
        items: [
          {
            sku: 'SKU-OXY-2030',
            namaBarang: 'Wallmount Rack 12U Depth 600mm',
            qtyKirim: 12,
            satuan: 'Unit',
            keterangan: 'Knock-down',
          },
          {
            sku: 'SKU-OXY-2035',
            namaBarang: 'PDU 8 Outlet Surge Protector',
            qtyKirim: 36,
            satuan: 'Unit',
          },
        ],
        footerNote: 'Halaman 2 dari 3 · CV Karya Mandiri Logistik',
      },
      {
        pageNumber: 3,
        sectionTitle: 'Palet 9–12 · Material Pendukung & Otorisasi',
        items: [
          {
            sku: 'SKU-OXY-2090',
            namaBarang: 'Cage Nut & Bolt M6 Set',
            qtyKirim: 50,
            satuan: 'Pack',
            keterangan: '100 pcs/pack',
          },
        ],
        footerNote: 'Halaman 3 dari 3 · Tanda tangan pengirim & penerima',
      },
    ],
  },
  {
    id: 'doc-sj-003',
    mediaObjectId: 'media-sj-003',
    scheduleId: 'sch-2026-003',
    documentKind: 'surat_jalan',
    nomorSj: 'SJ-NE-20261129-003',
    nomorPo: 'PO-OXY-20261129-003',
    nomorIn: 'IN-BKS-20261129-016',
    namaSupplier: 'PT Nusantara Elektronika',
    noPolisi: 'D 8120 ABZ',
    tanggalTerbit: '2026-11-29',
    fileName: 'SJ-NE-20261129-003.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 229110,
    pageCount: 1,
    uploadedByName: 'Dimas Pratama',
    uploadedAt: '2026-11-29T02:15:00Z',
    catatan: 'Kedatangan mendadak non-schedule, dokumen SJ fisik telah dipindai.',
    pages: [
      {
        pageNumber: 1,
        sectionTitle: 'Pengiriman Langsung — Perangkat Daya',
        items: [
          {
            sku: 'SKU-OXY-3101',
            namaBarang: 'Rectifier Module 48V 50A',
            qtyKirim: 10,
            satuan: 'Unit',
            keterangan: 'Batch Nov-2026',
          },
          {
            sku: 'SKU-OXY-3109',
            namaBarang: 'Baterai Lithium LiFePO4 48V 100Ah',
            qtyKirim: 6,
            satuan: 'Unit',
            keterangan: 'Penanganan khusus',
          },
        ],
        footerNote: 'Halaman 1 dari 1 · PT Nusantara Elektronika',
      },
    ],
  },
  {
    id: 'doc-sj-004',
    mediaObjectId: 'media-sj-004',
    scheduleId: 'sch-2026-004',
    documentKind: 'surat_jalan',
    nomorSj: 'SJ-PDU-20261129-004',
    nomorPo: 'PO-OXY-20261129-004',
    nomorIn: 'IN-BKS-20261129-017',
    namaSupplier: 'PT Prima Distribusi Utama',
    noPolisi: 'B 9034 TCD',
    tanggalTerbit: '2026-11-29',
    fileName: 'SJ-PDU-20261129-004.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 405890,
    pageCount: 2,
    uploadedByName: 'Dimas Pratama',
    uploadedAt: '2026-11-29T04:20:00Z',
    catatan: 'Pengiriman susulan dari gudang Cikarang.',
    pages: [
      {
        pageNumber: 1,
        sectionTitle: 'Daftar Material Dropcore',
        items: [
          {
            sku: 'SKU-OXY-4012',
            namaBarang: 'Kabel Dropcore 1 Core 1000m',
            qtyKirim: 40,
            satuan: 'Hasbel',
          },
          {
            sku: 'SKU-OXY-4018',
            namaBarang: 'Clamp S-Type Stainless',
            qtyKirim: 1500,
            satuan: 'Pcs',
          },
        ],
        footerNote: 'Halaman 1 dari 2 · PT Prima Distribusi Utama',
      },
      {
        pageNumber: 2,
        sectionTitle: 'Daftar Pelengkap Instalasi & Verifikasi',
        items: [
          {
            sku: 'SKU-OXY-4025',
            namaBarang: 'Roset Optik 2 Port + Sleeve',
            qtyKirim: 500,
            satuan: 'Pcs',
          },
        ],
        footerNote: 'Halaman 2 dari 2 · PT Prima Distribusi Utama',
      },
    ],
  },
  {
    id: 'doc-sj-006',
    mediaObjectId: 'media-sj-006',
    scheduleId: 'sch-2026-006',
    documentKind: 'surat_jalan',
    nomorSj: 'SJ-UBM-20261130-002',
    nomorPo: 'PO-OXY-20261130-002',
    nomorIn: 'IN-BKS-20261130-002',
    namaSupplier: 'UD Berkah Mandiri',
    noPolisi: 'F 8821 KLM',
    tanggalTerbit: '2026-11-30',
    fileName: 'SJ-UBM-20261130-002.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 287300,
    pageCount: 2,
    uploadedByName: 'Rina Kusuma',
    uploadedAt: '2026-11-29T06:20:00Z',
    catatan: 'Terverifikasi oleh admin shift pagi.',
    pages: [
      {
        pageNumber: 1,
        sectionTitle: 'Material Tiang & Bracket',
        items: [
          {
            sku: 'SKU-OXY-5001',
            namaBarang: 'Bracket Tiang Galvanis Heavy Duty',
            qtyKirim: 200,
            satuan: 'Set',
          },
          {
            sku: 'SKU-OXY-5004',
            namaBarang: 'Stainless Strapping Band 20mm',
            qtyKirim: 60,
            satuan: 'Roll',
          },
        ],
        footerNote: 'Halaman 1 dari 2 · UD Berkah Mandiri',
      },
      {
        pageNumber: 2,
        sectionTitle: 'Lembar Konfirmasi Penerimaan',
        items: [
          {
            sku: 'SKU-OXY-5008',
            namaBarang: 'Stopping Buckle 20mm',
            qtyKirim: 2000,
            satuan: 'Pcs',
          },
        ],
        footerNote: 'Halaman 2 dari 2 · UD Berkah Mandiri',
      },
    ],
  },
];

export function findSuratJalanByMediaId(
  mediaObjectId: string | null | undefined,
  documents: SuratJalanDocument[] = MOCK_SURAT_JALAN_DOCUMENTS
): SuratJalanDocument | null {
  if (!mediaObjectId) return null;
  return documents.find((doc) => doc.mediaObjectId === mediaObjectId) ?? null;
}

export function findSuratJalanByScheduleId(
  scheduleId: string | null | undefined,
  documents: SuratJalanDocument[] = MOCK_SURAT_JALAN_DOCUMENTS
): SuratJalanDocument | null {
  if (!scheduleId) return null;
  return documents.find((doc) => doc.scheduleId === scheduleId) ?? null;
}

export interface SimulateSignedLinkOptions {
  delayMs?: number;
  ttlSeconds?: number;
  shouldFail?: boolean;
  failureMessage?: string;
}

export async function simulateFetchSignedPreviewLink(
  document: SuratJalanDocument,
  options: SimulateSignedLinkOptions = {}
): Promise<SignedPreviewLink> {
  const {
    delayMs = 240,
    ttlSeconds = 300,
    shouldFail = false,
    failureMessage = 'Gagal memuat tautan sementara Surat Jalan. Periksa koneksi jaringan lalu coba lagi.',
  } = options;

  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  if (shouldFail) {
    throw new Error(failureMessage);
  }

  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  const token = `sig_${document.mediaObjectId}_${Date.now().toString(36)}`;

  return {
    mediaObjectId: document.mediaObjectId,
    previewUrl: `/api/documents/${encodeURIComponent(document.mediaObjectId)}/preview?token=${token}`,
    downloadUrl: `/api/documents/${encodeURIComponent(document.mediaObjectId)}/download?token=${token}`,
    fileName: document.fileName,
    mimeType: document.mimeType,
    expiresAt,
    ttlSeconds,
  };
}
