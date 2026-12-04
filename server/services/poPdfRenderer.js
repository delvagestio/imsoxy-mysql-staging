import crypto from 'crypto';

function escapePdfText(str) {
  return String(str || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(str, maxLen) {
  const s = String(str || '').trim();
  if (s.length <= maxLen) return s;
  return s.slice(0, Math.max(0, maxLen - 3)) + '...';
}

function buildPdfFromStreams(pageStreams) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length; // 1-based object number
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesId = addObj(''); // placeholder
  const pageIds = [];

  for (const streamContent of pageStreams) {
    const streamBytes = Buffer.byteLength(streamContent, 'utf8');
    const contentId = addObj(`<< /Length ${streamBytes} >>\nstream\n${streamContent}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

function drawLine(cmds, x1, y1, x2, y2) {
  cmds.push(`0.5 w ${x1} ${y1} m ${x2} ${y2} l S`);
}

function drawText(cmds, font, size, x, y, text) {
  cmds.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
}

/**
 * Render PDF Template PO / Surat Jalan di server beserta SHA-256 hash dokumen.
 */
export function renderPoTemplatePdf(poRecord) {
  const items = Array.isArray(poRecord?.items) ? poRecord.items : [];
  const canonicalMeta = {
    id: poRecord?.id || '',
    nomorPoAsn: poRecord?.nomorPoAsn || poRecord?.nomorPo || '',
    nomorIn: poRecord?.nomorIn || poRecord?.nomorAsn || '',
    tanggalKedatangan: poRecord?.tanggalKedatangan || poRecord?.tanggalPo || '',
    namaPtSupplier: poRecord?.namaPtSupplier || '',
    namaBrand: poRecord?.namaBrand || '',
    warehouse: poRecord?.warehouse || 'WH BEKASI',
    totalSkuLines: Number(poRecord?.totalSkuLines) || items.length,
    totalQty: Number(poRecord?.totalQty) || items.reduce((s, it) => s + (Number(it.qty) || 0), 0),
    items: items.map((it, idx) => ({
      row: idx + 1,
      skuProduk: it.skuProduk || '',
      skuDeskripsi: it.skuDeskripsi || '',
      skuVarian: it.skuVarian || '',
      qty: Number(it.qty) || 0,
      tanggalKadaluarsa: it.tanggalKadaluarsa || ''
    }))
  };

  const contentHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(canonicalMeta))
    .digest('hex');

  const rowsPerPage = 24;
  const totalPages = Math.max(1, Math.ceil(items.length / rowsPerPage));
  const pageStreams = [];

  for (let p = 0; p < totalPages; p++) {
    const cmds = [];
    // Header Banner
    drawText(cmds, 'F2', 14, 40, 800, 'OXYGEN COMMERCE - SURAT JALAN / TEMPLATE PO (RECEIVING ASN)');
    drawText(cmds, 'F1', 9, 40, 785, `ID Dokumen: ${canonicalMeta.id}   |   Warehouse: ${canonicalMeta.warehouse}`);
    drawLine(cmds, 40, 777, 555, 777);

    // Metadata Box
    drawText(cmds, 'F2', 9, 40, 760, `No. PO / ASN : ${truncateText(canonicalMeta.nomorPoAsn, 34)}`);
    drawText(cmds, 'F1', 9, 310, 760, `Tanggal Kedatangan : ${canonicalMeta.tanggalKedatangan || '-'}`);
    drawText(cmds, 'F2', 9, 40, 745, `Supplier     : ${truncateText(canonicalMeta.namaPtSupplier, 34)}`);
    drawText(cmds, 'F1', 9, 310, 745, `Brand / No. IN     : ${truncateText(canonicalMeta.namaBrand || '-', 18)} / ${truncateText(canonicalMeta.nomorIn || '-', 14)}`);
    drawText(cmds, 'F1', 9, 40, 730, `Total SKU    : ${canonicalMeta.totalSkuLines} baris`);
    drawText(cmds, 'F1', 9, 310, 730, `Total Qty          : ${canonicalMeta.totalQty} pcs`);
    drawLine(cmds, 40, 720, 555, 720);

    // Table Header
    let y = 702;
    drawText(cmds, 'F2', 8.5, 42, y, 'NO');
    drawText(cmds, 'F2', 8.5, 68, y, 'KODE SKU');
    drawText(cmds, 'F2', 8.5, 165, y, 'DESKRIPSI BARANG');
    drawText(cmds, 'F2', 8.5, 360, y, 'VARIAN');
    drawText(cmds, 'F2', 8.5, 435, y, 'QTY');
    drawText(cmds, 'F2', 8.5, 480, y, 'CHECK');
    drawLine(cmds, 40, y - 5, 555, y - 5);

    const slice = canonicalMeta.items.slice(p * rowsPerPage, (p + 1) * rowsPerPage);
    y -= 20;
    for (const row of slice) {
      drawText(cmds, 'F1', 8.5, 42, y, String(row.row));
      drawText(cmds, 'F1', 8.5, 68, y, truncateText(row.skuProduk, 18));
      drawText(cmds, 'F1', 8.5, 165, y, truncateText(row.skuDeskripsi, 36));
      drawText(cmds, 'F1', 8.5, 360, y, truncateText(row.skuVarian || '-', 12));
      drawText(cmds, 'F1', 8.5, 435, y, String(row.qty));
      drawText(cmds, 'F1', 8.5, 480, y, '[   ]');
      drawLine(cmds, 40, y - 5, 555, y - 5);
      y -= 22;
    }

    // Footer with SHA-256 Content Hash
    drawLine(cmds, 40, 58, 555, 58);
    drawText(cmds, 'F1', 8, 40, 44, `Content SHA-256: ${contentHash}`);
    drawText(cmds, 'F1', 8, 40, 32, `Halaman ${p + 1} dari ${totalPages}  |  Dicetak oleh Server IMS Oxygen Commerce`);

    pageStreams.push(cmds.join('\n'));
  }

  const pdfBuffer = buildPdfFromStreams(pageStreams);
  const documentHash = crypto.createHash('sha256').update(pdfBuffer).digest('hex');

  return {
    pdfBuffer,
    bytes: pdfBuffer.length,
    contentHash,
    documentHash,
    fileName: `Surat_Jalan_${String(canonicalMeta.nomorPoAsn || canonicalMeta.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
  };
}
