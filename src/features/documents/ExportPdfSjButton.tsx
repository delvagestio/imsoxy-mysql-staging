import React from 'react';
import { FileText } from 'lucide-react';
import { UI_ACTION_LABELS } from '../office-workspace/uiLabels';

export interface ExportPdfSjButtonProps {
  label?: string;
  targetName: string;
  disabled?: boolean;
  compact?: boolean;
  variant?: 'outline' | 'primary';
  onClick: () => void;
}

export const ExportPdfSjButton: React.FC<ExportPdfSjButtonProps> = ({
  label = UI_ACTION_LABELS.exportPdfSj,
  targetName,
  disabled = false,
  compact = false,
  variant = 'outline',
  onClick,
}) => {
  const minHeightClass = compact ? 'min-h-[36px]' : 'min-h-[40px]';
  const variantClass =
    variant === 'primary'
      ? 'bg-[#0077d8] text-white border border-transparent hover:bg-[#005fa8]'
      : 'border border-slate-200 bg-white text-slate-700 hover:bg-[#f0f7ff] hover:border-[#0077d8]/40 hover:text-[#1d236e]';

  return (
    <button
      type="button"
      data-action="preview-sj"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Buka pratinjau Surat Jalan untuk ${targetName}`}
      title="Buka pratinjau PDF Surat Jalan di dalam aplikasi"
      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${minHeightClass} px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${variantClass}`}
    >
      <FileText
        aria-hidden="true"
        className={`w-3.5 h-3.5 ${variant === 'primary' ? 'text-white' : 'text-rose-600'}`}
      />
      <span>{label}</span>
    </button>
  );
};
