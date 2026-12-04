export type QueueTicketStatus =
  | 'open'
  | 'follow_up'
  | 'done_feedback'
  | 'ticket_closed';

export type QueueGateStatus =
  | 'menunggu_bongkar'
  | 'sedang_bongkar'
  | 'follow_up'
  | 'selesai';

export interface QueueTicketInfo {
  id: string;
  ticketNumber: string;
  status: QueueTicketStatus;
  category?: string;
  lastMessagePreview?: string;
  messageCount?: number;
  closedAt?: string | null;
  closedByName?: string | null;
  updatedAt: string;
}

export interface QueueRowItem {
  id: string;
  nomorAntrian: string;
  dockLabel?: string;
  scheduleId: string;
  nomorPo: string;
  nomorIn: string;
  namaSupplier: string;
  noPolisi: string;
  tanggalKedatangan: string;
  jamMasuk: string;
  gateStatus: QueueGateStatus;
  ticket: QueueTicketInfo | null;
}

export interface QueueFilterState {
  query: string;
  gateStatus: 'all' | QueueGateStatus;
  ticketFilter: 'all' | 'follow_up' | 'closed' | 'no_ticket';
}

export interface QueuePermissions {
  canViewQueue: boolean;
  canOpenDiscussionRoom: boolean;
}

export interface MockDiscussionMessage {
  id: string;
  ticketId: string;
  senderName: string;
  senderRole: string;
  message: string;
  createdAt: string;
}
