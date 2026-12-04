import React from 'react';
import { Clock, History, User } from 'lucide-react';
import { formatScheduleDateTime } from './dateFormat';
import type { InboundAsn } from './types';

export interface AsnAuditTrailProps {
  asn: Pick<InboundAsn, 'filledByName' | 'filledAt' | 'updatedAt'>;
  variant?: 'compact' | 'detailed';
}

export const AsnAuditTrail: React.FC<AsnAuditTrailProps> = ({
  asn,
  variant = 'compact',
}) => {
  const wasUpdated = Boolean(asn.updatedAt && asn.updatedAt !== asn.filledAt);
  const latestTimestamp = wasUpdated ? asn.updatedAt : asn.filledAt;

  if (variant === 'detailed') {
    return (
      <div
        data-asn-audit="detailed"
        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
      >
        <div className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
          <User aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" />
          <span>Jejak Pengisi Terakhir</span>
        </div>

        <div className="font-semibold text-slate-800">{asn.filledByName}</div>

        <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
          <Clock aria-hidden="true" className="w-3 h-3 text-slate-400 shrink-0" />
          <span>Diisi pertama: {formatScheduleDateTime(asn.filledAt)}</span>
        </div>

        {wasUpdated && (
          <div className="text-[11px] text-emerald-700 font-medium inline-flex items-center gap-1">
            <History aria-hidden="true" className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>Diperbarui terakhir: {formatScheduleDateTime(asn.updatedAt)}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-asn-audit="compact"
      className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500"
    >
      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
        <User aria-hidden="true" className="w-3 h-3 text-slate-400 shrink-0" />
        <span>{asn.filledByName}</span>
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {wasUpdated ? 'Diperbarui ' : 'Diisi '}
        {formatScheduleDateTime(latestTimestamp)}
      </span>
    </div>
  );
};
