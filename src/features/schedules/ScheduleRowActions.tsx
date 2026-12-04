import React from 'react';
import { FileCheck2, FilePenLine, FilePlus2 } from 'lucide-react';
import { ExportPdfSjButton } from '../documents/ExportPdfSjButton';
import {
  UI_ACTION_LABELS,
  UI_STATUS_MESSAGES,
} from '../office-workspace/uiLabels';
import type { InboundScheduleRow, SchedulePermissions } from './types';

export interface ScheduleRowActionVisibility {
  showInputAsn: boolean;
  showViewAsn: boolean;
  showEditAsn: boolean;
  showPreviewSj: boolean;
}

export function resolveScheduleRowActionVisibility(
  row: InboundScheduleRow,
  permissions: SchedulePermissions
): ScheduleRowActionVisibility {
  const hasAsn = row.asnStatus === 'sudah_dilampirkan' && Boolean(row.asn);
  const canInspectAsn = hasAsn && (permissions.canViewAsn || permissions.canEditAsn);

  return {
    // Berlaku untuk status jadwal "Ada di Schedule" maupun "Tidak ada di Schedule"
    showInputAsn: row.asnStatus === 'belum_ada' && permissions.canInputAsn,
    showViewAsn: canInspectAsn && !permissions.canEditAsn,
    showEditAsn: hasAsn && permissions.canEditAsn,
    showPreviewSj: Boolean(row.sjMediaObjectId) && permissions.canPreviewSj,
  };
}

export interface ScheduleRowActionsProps {
  row: InboundScheduleRow;
  permissions: SchedulePermissions;
  compact?: boolean;
  onOpenInputAsn?: (schedule: InboundScheduleRow) => void;
  onOpenAsnDetail?: (schedule: InboundScheduleRow) => void;
  onPreviewSj?: (schedule: InboundScheduleRow) => void;
}

export const ScheduleRowActions: React.FC<ScheduleRowActionsProps> = ({
  row,
  permissions,
  compact = false,
  onOpenInputAsn,
  onOpenAsnDetail,
  onPreviewSj,
}) => {
  const visibility = resolveScheduleRowActionVisibility(row, permissions);
  const hasAnyAction =
    visibility.showInputAsn ||
    visibility.showViewAsn ||
    visibility.showEditAsn ||
    visibility.showPreviewSj;

  const minHeightClass = compact ? 'min-h-[36px]' : 'min-h-[40px]';

  if (!hasAnyAction) {
    return (
      <span className="text-[11px] text-slate-400 italic" data-no-actions="true">
        {UI_STATUS_MESSAGES.noActionsAvailable}
      </span>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${compact ? 'justify-end' : 'justify-start'}`}
    >
      {visibility.showInputAsn && (
        <button
          type="button"
          data-action="input-asn"
          onClick={() => onOpenInputAsn?.(row)}
          aria-label={`Input ASN untuk ${row.nomorPo}`}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap ${minHeightClass} px-3 py-1.5 rounded-lg bg-[#0077d8] text-white text-xs font-semibold hover:bg-[#005fa8] transition-colors cursor-pointer`}
        >
          <FilePlus2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
          {UI_ACTION_LABELS.inputAsn}
        </button>
      )}

      {visibility.showEditAsn && (
        <button
          type="button"
          data-action="edit-asn"
          onClick={() => onOpenAsnDetail?.(row)}
          aria-label={`Lihat atau perbaiki ASN untuk ${row.nomorPo}`}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap ${minHeightClass} px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer`}
        >
          <FilePenLine aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
          {UI_ACTION_LABELS.editAsn}
        </button>
      )}

      {visibility.showViewAsn && (
        <button
          type="button"
          data-action="view-asn"
          onClick={() => onOpenAsnDetail?.(row)}
          aria-label={`Lihat ASN untuk ${row.nomorPo}`}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap ${minHeightClass} px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer`}
        >
          <FileCheck2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
          {UI_ACTION_LABELS.viewAsn}
        </button>
      )}

      {visibility.showPreviewSj && (
        <ExportPdfSjButton
          compact={compact}
          targetName={row.nomorPo}
          onClick={() => onPreviewSj?.(row)}
        />
      )}
    </div>
  );
};
