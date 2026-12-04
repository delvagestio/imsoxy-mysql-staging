export const ASN_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ASN_ACCEPT_ATTR = '.pdf,.jpg,.jpeg,.png,.webp';

export const ASN_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface AsnFormValues {
  nomorAsn: string;
  tanggalAsn: string;
  catatan: string;
  file: File | null;
  existingFileName?: string | null;
}

export interface AsnFormErrors {
  nomorAsn?: string;
  tanggalAsn?: string;
  file?: string;
  catatan?: string;
}

export function validateAsnFile(file: File): string | undefined {
  if (!ASN_ALLOWED_MIME_TYPES.includes(file.type as (typeof ASN_ALLOWED_MIME_TYPES)[number])) {
    return 'Format berkas harus PDF, JPG, PNG, atau WEBP.';
  }
  if (file.size <= 0) {
    return 'Berkas lampiran tidak boleh kosong.';
  }
  if (file.size > ASN_MAX_FILE_SIZE_BYTES) {
    return 'Ukuran berkas maksimal 10 MB.';
  }
  return undefined;
}

export function isValidIsoCalendarDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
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

export function validateAsnForm(values: AsnFormValues): AsnFormErrors {
  const errors: AsnFormErrors = {};

  const nomor = values.nomorAsn.trim();
  if (!nomor) {
    errors.nomorAsn = 'Nomor ASN wajib diisi.';
  } else if (nomor.length < 3) {
    errors.nomorAsn = 'Nomor ASN minimal 3 karakter.';
  } else if (nomor.length > 64) {
    errors.nomorAsn = 'Nomor ASN maksimal 64 karakter.';
  } else if (!/^[A-Za-z0-9._/\-\s]+$/.test(nomor)) {
    errors.nomorAsn = 'Nomor ASN hanya boleh berisi huruf, angka, spasi, titik, garis miring, garis bawah, atau tanda hubung.';
  }

  const tanggal = values.tanggalAsn.trim();
  if (!tanggal) {
    errors.tanggalAsn = 'Tanggal ASN wajib diisi.';
  } else if (!isValidIsoCalendarDate(tanggal)) {
    errors.tanggalAsn = 'Tanggal ASN harus berupa tanggal kalender yang valid.';
  }

  if (!values.file && !values.existingFileName) {
    errors.file = 'Berkas lampiran ASN wajib diunggah.';
  } else if (values.file) {
    const fileError = validateAsnFile(values.file);
    if (fileError) {
      errors.file = fileError;
    }
  }

  if (values.catatan.trim().length > 500) {
    errors.catatan = 'Catatan maksimal 500 karakter.';
  }

  return errors;
}

export function hasAsnFormErrors(errors: AsnFormErrors): boolean {
  return Boolean(errors.nomorAsn || errors.tanggalAsn || errors.file || errors.catatan);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
