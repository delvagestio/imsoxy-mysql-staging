import type { InlineAsnFormSubmitPayload } from './InlineAsnForm';
import type { InboundAsn } from './types';

export interface SimulateSaveAsnContext {
  existingAsn?: InboundAsn | null;
  currentUserId: string;
  currentUserName: string;
  delayMs?: number;
  simulateUploadFailure?: boolean;
}

export class AsnUploadError extends Error {
  readonly code = 'ASN_UPLOAD_FAILED';

  constructor(message: string) {
    super(message);
    this.name = 'AsnUploadError';
  }
}

export async function simulateSaveAsn(
  payload: InlineAsnFormSubmitPayload,
  context: SimulateSaveAsnContext
): Promise<InboundAsn> {
  const delayMs = context.delayMs ?? 250;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  const fileNameIndicatesFailure = Boolean(
    payload.file && /\b(gagal|error|fail)\b/i.test(payload.file.name)
  );
  if (context.simulateUploadFailure || fileNameIndicatesFailure) {
    throw new AsnUploadError(
      'Gagal mengunggah berkas ASN ke penyimpanan objek. Data formulir tetap tersimpan di layar — silakan coba simpan ulang.'
    );
  }

  const nowIso = new Date().toISOString();
  const isUpdating = Boolean(context.existingAsn);

  const mediaObjectId = payload.file
    ? `media-asn-mock-${Date.now()}`
    : (payload.existingMediaObjectId ??
      context.existingAsn?.mediaObjectId ??
      `media-asn-mock-${Date.now()}`);

  return {
    id: context.existingAsn?.id ?? `asn-mock-${Date.now()}`,
    scheduleId: payload.scheduleId,
    nomorAsn: payload.nomorAsn.trim(),
    tanggalAsn: payload.tanggalAsn.trim(),
    mediaObjectId,
    fileName:
      payload.file?.name ??
      payload.existingFileName ??
      context.existingAsn?.fileName ??
      'dokumen-asn.pdf',
    mimeType:
      payload.file?.type ??
      payload.existingMimeType ??
      context.existingAsn?.mimeType ??
      'application/pdf',
    sizeBytes:
      payload.file?.size ?? payload.existingSizeBytes ?? context.existingAsn?.sizeBytes,
    catatan: payload.catatan.trim() || undefined,
    filledBy: context.currentUserId,
    filledByName: context.currentUserName,
    filledAt: isUpdating ? (context.existingAsn?.filledAt ?? nowIso) : nowIso,
    updatedAt: nowIso,
  };
}
