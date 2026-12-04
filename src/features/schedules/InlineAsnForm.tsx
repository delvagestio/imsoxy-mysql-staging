import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Save,
  User,
  X,
} from 'lucide-react';
import { AsnFileUploadField } from './AsnFileUploadField';
import {
  hasAsnFormErrors,
  validateAsnForm,
} from './asnValidation';
import type { AsnFormErrors } from './asnValidation';
import { formatScheduleDateTime } from './dateFormat';
import { ScheduleStatusBadge } from './ScheduleBadges';
import type { InboundAsn, InboundScheduleRow } from './types';

export interface InlineAsnFormSubmitPayload {
  scheduleId: string;
  nomorAsn: string;
  tanggalAsn: string;
  catatan: string;
  file: File | null;
  replacedFile: boolean;
  existingMediaObjectId?: string;
  existingFileName?: string;
  existingMimeType?: string;
  existingSizeBytes?: number;
}

export interface InlineAsnFormProps {
  schedule: InboundScheduleRow;
  readOnly?: boolean;
  isSubmitting?: boolean;
  submitError?: string | null;
  currentUserName?: string;
  onSubmit: (payload: InlineAsnFormSubmitPayload) => void | Promise<void>;
  onCancel: () => void;
}

export const InlineAsnForm: React.FC<InlineAsnFormProps> = ({
  schedule,
  readOnly = false,
  isSubmitting = false,
  submitError = null,
  currentUserName = 'Admin Inbound',
  onSubmit,
  onCancel,
}) => {
  const existingAsn: InboundAsn | null = schedule.asn;
  const isEditMode = Boolean(existingAsn);

  const [nomorAsn, setNomorAsn] = useState(existingAsn?.nomorAsn ?? '');
  const [tanggalAsn, setTanggalAsn] = useState(
    existingAsn?.tanggalAsn ?? schedule.tanggalKedatangan ?? ''
  );
  const [catatan, setCatatan] = useState(existingAsn?.catatan ?? '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<AsnFormErrors>({});

  useEffect(() => {
    setNomorAsn(existingAsn?.nomorAsn ?? '');
    setTanggalAsn(existingAsn?.tanggalAsn ?? schedule.tanggalKedatangan ?? '');
    setCatatan(existingAsn?.catatan ?? '');
    setSelectedFile(null);
    setErrors({});
  }, [schedule.id, existingAsn, schedule.tanggalKedatangan]);

  const hasChanges = useMemo(() => {
    if (!isEditMode || !existingAsn) return true;
    return (
      nomorAsn.trim() !== existingAsn.nomorAsn.trim() ||
      tanggalAsn.trim() !== existingAsn.tanggalAsn.trim() ||
      catatan.trim() !== (existingAsn.catatan ?? '').trim() ||
      selectedFile !== null
    );
  }, [isEditMode, existingAsn, nomorAsn, tanggalAsn, catatan, selectedFile]);

  const handleResetToSaved = () => {
    if (!existingAsn) return;
    setNomorAsn(existingAsn.nomorAsn);
    setTanggalAsn(existingAsn.tanggalAsn);
    setCatatan(existingAsn.catatan ?? '');
    setSelectedFile(null);
    setErrors({});
  };

  const validateSingleField = (field: keyof AsnFormErrors) => {
    const allErrors = validateAsnForm({
      nomorAsn,
      tanggalAsn,
      catatan,
      file: selectedFile,
      existingFileName: existingAsn?.fileName,
    });
    setErrors((prev) => ({ ...prev, [field]: allErrors[field] }));
  };

  const handleFileSelect = (file: File | null, validationError?: string) => {
    setSelectedFile(file);
    setErrors((prev) => ({ ...prev, file: validationError }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || isSubmitting) return;

    const validationErrors = validateAsnForm({
      nomorAsn,
      tanggalAsn,
      catatan,
      file: selectedFile,
      existingFileName: existingAsn?.fileName,
    });

    if (hasAsnFormErrors(validationErrors)) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    await onSubmit({
      scheduleId: schedule.id,
      nomorAsn: nomorAsn.trim(),
      tanggalAsn: tanggalAsn.trim(),
      catatan: catatan.trim(),
      file: selectedFile,
      replacedFile: Boolean(selectedFile && existingAsn),
      existingMediaObjectId: existingAsn?.mediaObjectId,
      existingFileName: existingAsn?.fileName,
      existingMimeType: existingAsn?.mimeType,
      existingSizeBytes: existingAsn?.sizeBytes,
    });
  };

  return (
    <section
      aria-label={isEditMode ? 'Formulir Detail & Perbaikan ASN' : 'Formulir Input ASN'}
      className="rounded-2xl border-2 border-[#0077d8]/30 bg-white shadow-md overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-[#f0f7ff] border-b border-sky-200 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-[#1d236e]">
              {readOnly
                ? 'Detail Dokumen ASN'
                : isEditMode
                  ? 'Perbaiki & Ganti Dokumen ASN'
                  : 'Input Dokumen ASN'}
            </h2>
            <ScheduleStatusBadge status={schedule.statusJadwal} />
          </div>
          <p className="text-xs text-slate-600">
            <span className="font-mono font-semibold text-[#1d236e]">{schedule.nomorPo}</span>
            {' · '}
            <span className="font-mono">{schedule.nomorIn}</span>
            {' · '}
            <span>{schedule.namaSupplier}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Tutup formulir ASN"
          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {existingAsn && (
        <div className="px-5 py-2.5 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800">
          <div className="inline-flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              Terakhir diisi oleh <strong>{existingAsn.filledByName}</strong> pada{' '}
              {formatScheduleDateTime(existingAsn.updatedAt || existingAsn.filledAt)}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Sudah dilampirkan
          </span>
        </div>
      )}

      <form onSubmit={handleFormSubmit} noValidate className="p-5 space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
            {!readOnly && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1 min-h-[32px] px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer shrink-0 disabled:opacity-60"
              >
                <RotateCcw className="w-3 h-3" />
                Coba Simpan Ulang
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="asn-nomor-input" className="block text-xs font-semibold text-slate-700">
              Nomor ASN <span className="text-rose-600">*</span>
            </label>
            <input
              id="asn-nomor-input"
              name="nomorAsn"
              type="text"
              required
              disabled={readOnly || isSubmitting}
              value={nomorAsn}
              onChange={(e) => {
                setNomorAsn(e.target.value);
                if (errors.nomorAsn) {
                  setErrors((prev) => ({ ...prev, nomorAsn: undefined }));
                }
              }}
              onBlur={() => validateSingleField('nomorAsn')}
              placeholder="Contoh: ASN-SMJ-2026-0091"
              aria-invalid={Boolean(errors.nomorAsn)}
              className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:ring-2 ${
                errors.nomorAsn
                  ? 'border-rose-400 focus:ring-rose-200'
                  : 'border-slate-200 focus:ring-[#0077d8]/25 focus:border-[#0077d8]'
              } disabled:bg-slate-100 disabled:text-slate-500`}
            />
            {errors.nomorAsn && (
              <p role="alert" className="text-[11px] text-rose-600 font-medium">
                {errors.nomorAsn}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="asn-tanggal-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Tanggal ASN <span className="text-rose-600">*</span>
            </label>
            <input
              id="asn-tanggal-input"
              name="tanggalAsn"
              type="date"
              required
              disabled={readOnly || isSubmitting}
              value={tanggalAsn}
              onChange={(e) => {
                setTanggalAsn(e.target.value);
                if (errors.tanggalAsn) {
                  setErrors((prev) => ({ ...prev, tanggalAsn: undefined }));
                }
              }}
              onBlur={() => validateSingleField('tanggalAsn')}
              aria-invalid={Boolean(errors.tanggalAsn)}
              className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 ${
                errors.tanggalAsn
                  ? 'border-rose-400 focus:ring-rose-200'
                  : 'border-slate-200 focus:ring-[#0077d8]/25 focus:border-[#0077d8]'
              } disabled:bg-slate-100 disabled:text-slate-500`}
            />
            {errors.tanggalAsn && (
              <p role="alert" className="text-[11px] text-rose-600 font-medium">
                {errors.tanggalAsn}
              </p>
            )}
          </div>
        </div>

        <AsnFileUploadField
          id="asn-file-input"
          selectedFile={selectedFile}
          existingFileName={existingAsn?.fileName ?? null}
          existingMimeType={existingAsn?.mimeType ?? null}
          existingSizeBytes={existingAsn?.sizeBytes}
          required={!isEditMode}
          readOnly={readOnly}
          disabled={isSubmitting}
          error={errors.file}
          onFileSelect={handleFileSelect}
        />

        <div className="space-y-1.5">
          <label htmlFor="asn-catatan-input" className="block text-xs font-semibold text-slate-700">
            Catatan Singkat (Opsional)
          </label>
          <textarea
            id="asn-catatan-input"
            name="catatan"
            rows={2}
            disabled={readOnly || isSubmitting}
            value={catatan}
            onChange={(e) => {
              setCatatan(e.target.value);
              if (errors.catatan) {
                setErrors((prev) => ({ ...prev, catatan: undefined }));
              }
            }}
            onBlur={() => validateSingleField('catatan')}
            placeholder="Tambahkan catatan singkat mengenai jumlah palet, kondisi dokumen, atau revisi..."
            className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 ${
              errors.catatan
                ? 'border-rose-400 focus:ring-rose-200'
                : 'border-slate-200 focus:ring-[#0077d8]/25 focus:border-[#0077d8]'
            } disabled:bg-slate-100 disabled:text-slate-500`}
          />
          {errors.catatan && (
            <p role="alert" className="text-[11px] text-rose-600 font-medium">
              {errors.catatan}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            {readOnly
              ? 'Mode baca saja sesuai izin peran Anda.'
              : isEditMode && !hasChanges
                ? 'Belum ada perubahan pada data ASN.'
                : `Akan tercatat atas nama ${currentUserName}.`}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEditMode && !readOnly && hasChanges && (
              <button
                type="button"
                onClick={handleResetToSaved}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}

            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer disabled:opacity-60"
            >
              {readOnly ? 'Tutup' : 'Batal'}
            </button>

            {!readOnly && (
              <button
                type="submit"
                disabled={isSubmitting || (isEditMode && !hasChanges)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-3.5 h-3.5" />
                {isSubmitting
                  ? 'Menyimpan...'
                  : isEditMode
                    ? 'Simpan Perubahan ASN'
                    : 'Simpan ASN'}
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
};
