export type ScheduleStatus = 'ada_di_schedule' | 'tidak_ada_di_schedule';

export type AsnStatus = 'belum_ada' | 'sudah_dilampirkan';

export interface InboundAsn {
  id: string;
  scheduleId: string;
  nomorAsn: string;
  tanggalAsn: string;
  mediaObjectId: string;
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
  catatan?: string;
  filledBy: string;
  filledByName: string;
  filledAt: string;
  updatedAt?: string;
}

export interface InboundScheduleRow {
  id: string;
  nomorPo: string;
  nomorIn: string;
  namaSupplier: string;
  noPolisi?: string;
  tanggalKedatangan: string;
  jamEstimasi?: string;
  statusJadwal: ScheduleStatus;
  asnStatus: AsnStatus;
  asn: InboundAsn | null;
  sjMediaObjectId?: string | null;
  sjFileName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SchedulePermissions {
  canInputAsn: boolean;
  canViewAsn: boolean;
  canEditAsn: boolean;
  canPreviewSj: boolean;
}

export interface ScheduleFilterState {
  query: string;
  statusJadwal: 'all' | ScheduleStatus;
  asnStatus: 'all' | AsnStatus;
  tanggal: string;
}
