import { useCallback, useEffect, useState } from 'react';
import type { InboundAsn, InboundScheduleRow } from './types';

export interface AsnSyncNotice {
  scheduleId: string;
  nomorPo: string;
  nomorAsn: string;
  mode: 'created' | 'updated';
  timestamp: string;
}

export function applyAsnSavedToSchedules(
  schedules: InboundScheduleRow[],
  scheduleId: string,
  savedAsn: InboundAsn
): InboundScheduleRow[] {
  return schedules.map((row) => {
    if (row.id !== scheduleId) return row;
    const syncedAt = savedAsn.updatedAt || savedAsn.filledAt || new Date().toISOString();
    return {
      ...row,
      asnStatus: 'sudah_dilampirkan',
      asn: {
        ...savedAsn,
        scheduleId: row.id,
      },
      updatedAt: syncedAt,
    };
  });
}

export function useScheduleAsnSync(initialSchedules: InboundScheduleRow[]) {
  const [schedules, setSchedules] = useState<InboundScheduleRow[]>(initialSchedules);
  const [lastSyncNotice, setLastSyncNotice] = useState<AsnSyncNotice | null>(null);

  useEffect(() => {
    setSchedules(initialSchedules);
  }, [initialSchedules]);

  const syncSavedAsn = useCallback((scheduleId: string, savedAsn: InboundAsn) => {
    setSchedules((prev) => {
      const target = prev.find((row) => row.id === scheduleId);
      if (target) {
        const mode: 'created' | 'updated' =
          target.asnStatus === 'sudah_dilampirkan' ? 'updated' : 'created';
        setLastSyncNotice({
          scheduleId: target.id,
          nomorPo: target.nomorPo,
          nomorAsn: savedAsn.nomorAsn,
          mode,
          timestamp: savedAsn.updatedAt || savedAsn.filledAt || new Date().toISOString(),
        });
      }
      return applyAsnSavedToSchedules(prev, scheduleId, savedAsn);
    });
  }, []);

  const clearSyncNotice = useCallback(() => {
    setLastSyncNotice(null);
  }, []);

  return {
    schedules,
    setSchedules,
    lastSyncNotice,
    syncSavedAsn,
    clearSyncNotice,
  };
}
