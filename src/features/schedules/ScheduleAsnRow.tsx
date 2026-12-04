import React from 'react';
import { Paperclip } from 'lucide-react';
import { AsnAuditTrail } from './AsnAuditTrail';
import { formatEstimatedTime, formatScheduleDate } from './dateFormat';
import { AsnStatusBadge, ScheduleStatusBadge } from './ScheduleBadges';
import { ScheduleRowActions } from './ScheduleRowActions';
import type { InboundScheduleRow, SchedulePermissions } from './types';

export interface ScheduleAsnRowProps {
  row: InboundScheduleRow;
  permissions: SchedulePermissions;
  isHighlighted?: boolean;
  onOpenInputAsn?: (schedule: InboundScheduleRow) => void;
  onOpenAsnDetail?: (schedule: InboundScheduleRow) => void;
  onPreviewSj?: (schedule: InboundScheduleRow) => void;
}

export const ScheduleAsnTableRow: React.FC<ScheduleAsnRowProps> = ({
  row,
  permissions,
  isHighlighted = false,
  onOpenInputAsn,
  onOpenAsnDetail,
  onPreviewSj,
}) => {
  return (
    <tr
      data-schedule-id={row.id}
      data-asn-status={row.asnStatus}
      className={`transition-colors ${
        isHighlighted ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'
      }`}
    >
      <td className="py-3.5 px-4 align-top whitespace-nowrap">
        <span className="font-mono font-bold text-[#1d236e]">{row.nomorPo}</span>
      </td>

      <td className="py-3.5 px-4 align-top whitespace-nowrap">
        <span className="font-mono font-semibold text-slate-700">{row.nomorIn}</span>
      </td>

      <td className="py-3.5 px-4 align-top whitespace-nowrap">
        <div className="font-medium text-slate-800">
          {formatScheduleDate(row.tanggalKedatangan)}
        </div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {formatEstimatedTime(row.jamEstimasi)}
        </div>
      </td>

      <td className="py-3.5 px-4 align-top">
        <div className="font-semibold text-slate-800">{row.namaSupplier}</div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {row.noPolisi || 'Armada belum tercatat'}
        </div>
      </td>

      <td className="py-3.5 px-4 align-top whitespace-nowrap">
        <ScheduleStatusBadge status={row.statusJadwal} />
      </td>

      <td className="py-3.5 px-4 align-top">
        <div className="space-y-1.5">
          <AsnStatusBadge status={row.asnStatus} />
          {row.asn ? (
            <div className="text-[11px] text-slate-500 space-y-0.5">
              <div className="font-mono font-semibold text-slate-700">{row.asn.nomorAsn}</div>
              <div className="inline-flex items-center gap-1 max-w-[220px] truncate">
                <Paperclip aria-hidden="true" className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{row.asn.fileName}</span>
              </div>
              <AsnAuditTrail asn={row.asn} variant="compact" />
            </div>
          ) : (
            <div className="text-[11px] text-slate-400">
              Siap dilengkapi dari baris ini
            </div>
          )}
        </div>
      </td>

      <td className="py-3.5 px-4 align-top text-right min-w-[232px]">
        <ScheduleRowActions
          row={row}
          permissions={permissions}
          compact
          onOpenInputAsn={onOpenInputAsn}
          onOpenAsnDetail={onOpenAsnDetail}
          onPreviewSj={onPreviewSj}
        />
      </td>
    </tr>
  );
};

export const ScheduleAsnCardRow: React.FC<ScheduleAsnRowProps> = ({
  row,
  permissions,
  isHighlighted = false,
  onOpenInputAsn,
  onOpenAsnDetail,
  onPreviewSj,
}) => {
  return (
    <article
      data-schedule-id={row.id}
      data-asn-status={row.asnStatus}
      className={`p-4 space-y-3 transition-colors ${isHighlighted ? 'bg-emerald-50/50' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">
            Nomor PO
          </div>
          <div className="font-mono text-xs font-bold text-[#1d236e]">{row.nomorPo}</div>
        </div>
        <ScheduleStatusBadge status={row.statusJadwal} />
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-100">
        <div>
          <div className="text-[11px] text-slate-400">Nomor IN</div>
          <div className="font-mono font-semibold text-slate-700">{row.nomorIn}</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Tanggal Kedatangan</div>
          <div className="font-medium text-slate-800">
            {formatScheduleDate(row.tanggalKedatangan)}
            {row.jamEstimasi ? ` · ${formatEstimatedTime(row.jamEstimasi)}` : ''}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <div className="font-semibold text-slate-800">{row.namaSupplier}</div>
          <div className="text-[11px] text-slate-500">
            {row.noPolisi || 'Armada belum tercatat'}
          </div>
        </div>
        <AsnStatusBadge status={row.asnStatus} />
      </div>

      {row.asn && (
        <div className="text-[11px] text-slate-600 rounded-lg bg-emerald-50/50 border border-emerald-100 px-3 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-semibold text-slate-800">{row.asn.nomorAsn}</span>
            <span className="inline-flex items-center gap-1 text-slate-500 truncate max-w-[160px]">
              <Paperclip aria-hidden="true" className="w-3 h-3 shrink-0" />
              <span className="truncate">{row.asn.fileName}</span>
            </span>
          </div>
          <AsnAuditTrail asn={row.asn} variant="compact" />
        </div>
      )}

      <div className="pt-1">
        <ScheduleRowActions
          row={row}
          permissions={permissions}
          onOpenInputAsn={onOpenInputAsn}
          onOpenAsnDetail={onOpenAsnDetail}
          onPreviewSj={onPreviewSj}
        />
      </div>
    </article>
  );
};
