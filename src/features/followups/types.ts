export interface FollowupMessage {
  id: string;
  ticketId?: string;
  senderName: string;
  senderRole: string;
  text: string;
  messageText?: string;
  attachmentDataUrl?: string | null;
  createdAt?: string;
  createdAtMs: number;
}

export interface FollowupTicket {
  id: string;
  ticketCode?: string;
  kategori: string;
  catatan?: string;
  skuKode?: string;
  skuDeskripsi?: string;
  status: 'OPEN' | 'CLOSED' | string;
  createdBy?: string;
  createdByRole?: string;
  closedBy?: string;
  closedByRole?: string;
  waktuBuat?: string;
  waktuSelesai?: string;
  messages: FollowupMessage[];
}

export interface FollowupCase {
  id: string;
  inboundId: string;
  noPolisi?: string;
  namaSupplier?: string;
  tanggal?: string;
  status?: string;
  submissions: FollowupTicket[];
}

export interface SseMetaPayload {
  fuUpdatedAt?: number;
  lastRecordId?: string;
  lastAction?: string;
}
