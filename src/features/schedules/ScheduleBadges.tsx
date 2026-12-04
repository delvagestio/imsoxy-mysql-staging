import React from 'react';
import { CalendarCheck2, CalendarOff, CheckCircle2, Clock } from 'lucide-react';
import {
  UI_ASN_STATUS_LABELS,
  UI_SCHEDULE_STATUS_LABELS,
} from '../office-workspace/uiLabels';
import type { AsnStatus, ScheduleStatus } from './types';

export const SCHEDULE_STATUS_META: Record<
  ScheduleStatus,
  { label: string; description: string }
> = {
  ada_di_schedule: {
    label: UI_SCHEDULE_STATUS_LABELS.ada_di_schedule,
    description: 'Kedatangan armada terdaftar pada jadwal inbound resmi.',
  },
  tidak_ada_di_schedule: {
    label: UI_SCHEDULE_STATUS_LABELS.tidak_ada_di_schedule,
    description: 'Kedatangan armada di luar jadwal resmi, tetap dapat melampirkan ASN.',
  },
};

export const ASN_STATUS_META: Record<AsnStatus, { label: string; description: string }> = {
  belum_ada: {
    label: UI_ASN_STATUS_LABELS.belum_ada,
    description: 'Dokumen ASN belum dilampirkan pada jadwal ini.',
  },
  sudah_dilampirkan: {
    label: UI_ASN_STATUS_LABELS.sudah_dilampirkan,
    description: 'Dokumen ASN sudah tersimpan dan dapat dibuka atau diperbaiki.',
  },
};

export function getScheduleStatusLabel(status: ScheduleStatus): string {
  return SCHEDULE_STATUS_META[status]?.label ?? status;
}

export function getAsnStatusLabel(status: AsnStatus): string {
  return ASN_STATUS_META[status]?.label ?? status;
}

export interface ScheduleStatusBadgeProps {
  status: ScheduleStatus;
}

export const ScheduleStatusBadge: React.FC<ScheduleStatusBadgeProps> = ({ status }) => {
  const isScheduled = status === 'ada_di_schedule';
  const meta = SCHEDULE_STATUS_META[status];

  return (
    <span
      data-schedule-status={status}
      title={meta.description}
      aria-label={`Status jadwal: ${meta.label}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
        isScheduled
          ? 'bg-sky-50 text-[#005fa8] border-sky-200'
          : 'bg-amber-50 text-amber-800 border-amber-200'
      }`}
    >
      {isScheduled ? (
        <CalendarCheck2 aria-hidden="true" className="w-3.5 h-3.5 text-[#0077d8] shrink-0" />
      ) : (
        <CalendarOff aria-hidden="true" className="w-3.5 h-3.5 text-amber-600 shrink-0" />
      )}
      {meta.label}
    </span>
  );
};

export interface AsnStatusBadgeProps {
  status: AsnStatus;
}

export const AsnStatusBadge: React.FC<AsnStatusBadgeProps> = ({ status }) => {
  const isAttached = status === 'sudah_dilampirkan';
  const meta = ASN_STATUS_META[status];

  return (
    <span
      data-asn-status={status}
      title={meta.description}
      aria-label={`Status ASN: ${meta.label}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
        isAttached
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {isAttached ? (
        <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      ) : (
        <Clock aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      )}
      {meta.label}
    </span>
  );
};
