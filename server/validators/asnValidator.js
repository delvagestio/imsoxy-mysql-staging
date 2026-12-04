export const ASN_ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ASN_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function detectAllowedFileMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // PDF: %PDF-
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function validateAsnFileBuffer(buffer, declaredMime) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, statusCode: 400, message: 'Berkas lampiran ASN tidak boleh kosong.' };
  }
  if (buffer.length > ASN_MAX_FILE_SIZE_BYTES) {
    return { ok: false, statusCode: 413, message: 'Ukuran berkas lampiran ASN maksimal 10 MB.' };
  }
  const detectedMime = detectAllowedFileMime(buffer);
  if (!detectedMime) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Isi berkas tidak dikenali sebagai PDF, JPG, PNG, atau WEBP yang valid.',
    };
  }
  const normalizedDeclared = String(declaredMime || '').trim().toLowerCase();
  if (
    normalizedDeclared &&
    ASN_ALLOWED_MIME_TYPES.has(normalizedDeclared) &&
    normalizedDeclared !== detectedMime
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: `Tipe berkas tidak sesuai dengan isi file (terdeteksi ${detectedMime}).`,
    };
  }
  return { ok: true, mimeType: detectedMime };
}

export function isValidIsoCalendarDate(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateAsnPayload(body = {}, { isUpdate = false } = {}) {
  const errors = [];

  const nomorAsn = String(body.nomorAsn || '').trim();
  if (!nomorAsn) {
    errors.push({ field: 'nomorAsn', message: 'Nomor ASN wajib diisi.' });
  } else if (nomorAsn.length < 3 || nomorAsn.length > 64) {
    errors.push({ field: 'nomorAsn', message: 'Nomor ASN harus antara 3 hingga 64 karakter.' });
  } else if (!/^[A-Za-z0-9._/\-\s]+$/.test(nomorAsn)) {
    errors.push({
      field: 'nomorAsn',
      message: 'Nomor ASN mengandung karakter yang tidak diizinkan.',
    });
  }

  const tanggalAsn = String(body.tanggalAsn || '').trim();
  if (!tanggalAsn) {
    errors.push({ field: 'tanggalAsn', message: 'Tanggal ASN wajib diisi.' });
  } else if (!isValidIsoCalendarDate(tanggalAsn)) {
    errors.push({
      field: 'tanggalAsn',
      message: 'Tanggal ASN harus berupa tanggal kalender YYYY-MM-DD yang valid.',
    });
  }

  const catatan = body.catatan === undefined || body.catatan === null
    ? ''
    : String(body.catatan).trim();
  if (catatan.length > 500) {
    errors.push({ field: 'catatan', message: 'Catatan maksimal 500 karakter.' });
  }

  const fileDataUrl = body.fileDataUrl ? String(body.fileDataUrl).trim() : '';
  const mediaObjectId = body.mediaObjectId ? String(body.mediaObjectId).trim() : '';
  const fileName = body.fileName ? String(body.fileName).trim() : '';
  const mimeType = body.mimeType ? String(body.mimeType).trim().toLowerCase() : '';

  if (!isUpdate && !fileDataUrl && !mediaObjectId) {
    errors.push({
      field: 'file',
      message: 'Berkas lampiran ASN (PDF atau gambar) wajib diunggah.',
    });
  }

  if (fileDataUrl && !fileName) {
    errors.push({ field: 'fileName', message: 'Nama berkas lampiran wajib disertakan.' });
  }

  if (mimeType && !ASN_ALLOWED_MIME_TYPES.has(mimeType)) {
    errors.push({
      field: 'mimeType',
      message: 'Format berkas harus PDF, JPG, PNG, atau WEBP.',
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    data: {
      nomorAsn,
      tanggalAsn,
      catatan: catatan || null,
      fileDataUrl,
      mediaObjectId,
      fileName,
      mimeType,
    },
  };
}
