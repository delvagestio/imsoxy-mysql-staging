import React, { useEffect, useRef, useState } from 'react';
import { FileText, FileUp, Image as ImageIcon, Paperclip, Trash2 } from 'lucide-react';
import { ASN_ACCEPT_ATTR, formatFileSize, validateAsnFile } from './asnValidation';

export interface AsnFileUploadFieldProps {
  id?: string;
  selectedFile: File | null;
  existingFileName?: string | null;
  existingMimeType?: string | null;
  existingSizeBytes?: number;
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  error?: string;
  onFileSelect: (file: File | null, validationError?: string) => void;
}

export const AsnFileUploadField: React.FC<AsnFileUploadFieldProps> = ({
  id = 'asn-file-input',
  selectedFile,
  existingFileName = null,
  existingMimeType = null,
  existingSizeBytes,
  required = false,
  readOnly = false,
  disabled = false,
  error,
  onFileSelect,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setImagePreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setImagePreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const handleCandidateFile = (file: File | null) => {
    if (!file) {
      onFileSelect(null, undefined);
      return;
    }
    const validationError = validateAsnFile(file);
    if (validationError) {
      onFileSelect(null, validationError);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      return;
    }
    onFileSelect(file, undefined);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    handleCandidateFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (readOnly || disabled) return;
    const file = e.dataTransfer.files?.[0] ?? null;
    handleCandidateFile(file);
  };

  const handleClearSelected = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onFileSelect(null, undefined);
  };

  const isExistingPdf = existingMimeType === 'application/pdf';
  const isSelectedPdf = selectedFile?.type === 'application/pdf';

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
        Berkas Lampiran ASN (PDF / Gambar){' '}
        {required && <span className="text-rose-600">*</span>}
      </label>

      {existingFileName && !selectedFile && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
          <div className="inline-flex items-center gap-2 min-w-0">
            {isExistingPdf ? (
              <FileText aria-hidden="true" className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <ImageIcon aria-hidden="true" className="w-4 h-4 text-[#0077d8] shrink-0" />
            )}
            <span className="truncate font-medium">{existingFileName}</span>
            {existingSizeBytes ? (
              <span className="text-[11px] text-slate-500 shrink-0">
                ({formatFileSize(existingSizeBytes)})
              </span>
            ) : null}
          </div>
          <span className="text-[11px] text-emerald-700 font-semibold shrink-0">
            Berkas tersimpan
          </span>
        </div>
      )}

      {selectedFile && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 space-y-2">
          {existingFileName && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              <span className="truncate">
                Menggantikan berkas lama:{' '}
                <span className="line-through font-medium">{existingFileName}</span>
              </span>
              <span className="font-semibold shrink-0">Penggantian berkas</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {imagePreviewUrl ? (
                <img
                  src={imagePreviewUrl}
                  alt={`Pratinjau ${selectedFile.name}`}
                  className="w-12 h-12 rounded-lg object-cover border border-sky-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-white border border-sky-200 flex items-center justify-center shrink-0">
                  {isSelectedPdf ? (
                    <FileText aria-hidden="true" className="w-6 h-6 text-rose-600" />
                  ) : (
                    <Paperclip aria-hidden="true" className="w-5 h-5 text-[#0077d8]" />
                  )}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 truncate">
                  {selectedFile.name}
                </div>
                <div className="text-[11px] text-slate-500">
                  {isSelectedPdf ? 'Dokumen PDF' : 'Gambar'} · {formatFileSize(selectedFile.size)}
                </div>
              </div>
            </div>

            {!readOnly && !disabled && (
              <button
                type="button"
                onClick={handleClearSelected}
                aria-label={
                  existingFileName
                    ? 'Batalkan ganti berkas dan pertahankan berkas lama'
                    : 'Hapus berkas yang baru dipilih'
                }
                title={
                  existingFileName
                    ? 'Batalkan ganti berkas'
                    : 'Hapus berkas yang baru dipilih'
                }
                className="min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-[11px] font-semibold cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{existingFileName ? 'Batalkan ganti' : 'Hapus'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {!readOnly && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
            error
              ? 'border-rose-400 bg-rose-50/40'
              : isDragging
                ? 'border-[#0077d8] bg-[#f0f7ff]'
                : 'border-slate-300 bg-slate-50/60 hover:border-[#0077d8]/70 hover:bg-[#f0f7ff]/40'
          } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
        >
          <input
            ref={inputRef}
            id={id}
            name="file"
            type="file"
            accept={ASN_ACCEPT_ATTR}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            onChange={handleInputChange}
            className="sr-only"
          />

          <div className="flex flex-col items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#0077d8]">
              <FileUp aria-hidden="true" className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <label
                htmlFor={id}
                className="text-xs font-semibold text-[#0077d8] hover:text-[#005fa8] cursor-pointer underline-offset-2 hover:underline"
              >
                {selectedFile
                  ? 'Pilih berkas lain'
                  : existingFileName
                    ? 'Ganti berkas ASN'
                    : 'Klik untuk memilih berkas'}
              </label>
              <span className="text-xs text-slate-600"> atau tarik dan lepas di sini</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Format didukung: PDF, JPG, PNG, WEBP · Maksimal 10 MB
            </p>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-rose-600 font-medium">
          {error}
        </p>
      )}
    </div>
  );
};
