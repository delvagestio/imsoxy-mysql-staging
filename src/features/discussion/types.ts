export type DiscussionTicketStatus =
  | 'open'
  | 'follow_up'
  | 'done_feedback'
  | 'ticket_closed';

export interface DiscussionAttachment {
  id: string;
  mediaObjectId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
}

export interface DiscussionMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  message: string;
  attachments: DiscussionAttachment[];
  createdAt: string;
  isSystemEvent?: boolean;
}

export interface DiscussionTicket {
  id: string;
  ticketNumber: string;
  scheduleId: string;
  nomorPo: string;
  nomorIn: string;
  namaSupplier: string;
  noPolisi: string;
  category: string;
  status: DiscussionTicketStatus;
  createdByName: string;
  createdAt: string;
  closedByName: string | null;
  closedAt: string | null;
  closedNote?: string | null;
  messages: DiscussionMessage[];
}

export interface DiscussionPermissions {
  canViewDiscussion: boolean;
  canReplyChat: boolean;
  canCloseTicket: boolean;
}

export type DiscussionTicketFilter = 'all' | 'active' | 'closed';
