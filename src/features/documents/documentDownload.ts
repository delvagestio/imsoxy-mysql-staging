import type { SignedPreviewLink, SuratJalanDocument } from './types';

export interface DocumentDownloadResult {
  fileName: string;
  mode: 'signed_url' | 'mock_blob';
  message: string;
}

export function buildMockSuratJalanTextContent(doc: SuratJalanDocument): string {
  const lines: string[] = [
    `SURAT JALAN PENGIRIMAN INBOUND`,
    `Nomor SJ   : ${doc.nomorSj}`,
    `Nomor PO   : ${doc.nomorPo}`,
    `Nomor IN   : ${doc.nomorIn}`,
    `Supplier   : ${doc.namaSupplier}`,
    `Armada     : ${doc.noPolisi || '-'}`,
    `Tanggal    : ${doc.tanggalTerbit}`,
    `Berkas     : ${doc.fileName}`,
    '',
  ];

  for (const page of doc.pages) {
    lines.push(`--- Halaman ${page.pageNumber}: ${page.sectionTitle} ---`);
    for (const item of page.items) {
      lines.push(
        `- ${item.sku} | ${item.namaBarang} | ${item.qtyKirim} ${item.satuan}${
          item.keterangan ? ` (${item.keterangan})` : ''
        }`
      );
    }
    lines.push('');
  }

  if (doc.catatan) {
    lines.push(`Catatan: ${doc.catatan}`);
  }

  return lines.join('\n');
}

export async function downloadSuratJalanDocument(
  doc: SuratJalanDocument,
  signedLink?: SignedPreviewLink | null
): Promise<DocumentDownloadResult> {
  const fileName = signedLink?.fileName || doc.fileName;

  if (
    signedLink?.downloadUrl &&
    typeof window !== 'undefined' &&
    typeof window.document !== 'undefined' &&
    !signedLink.downloadUrl.includes('sig_media-')
  ) {
    const anchor = window.document.createElement('a');
    anchor.href = signedLink.downloadUrl;
    anchor.download = fileName;
    anchor.rel = 'noopener noreferrer';
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    return {
      fileName,
      mode: 'signed_url',
      message: `Unduhan ${fileName} dimulai melalui tautan sementara.`,
    };
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.document !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    const blob = new Blob([buildMockSuratJalanTextContent(doc)], {
      type: 'application/pdf',
    });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  return {
    fileName,
    mode: 'mock_blob',
    message: `Salinan ${fileName} siap diunduh.`,
  };
}
