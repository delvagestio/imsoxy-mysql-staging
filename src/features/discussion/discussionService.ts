import type { DiscussionReplySubmitPayload } from './DiscussionReplyComposer';
import { isDiscussionTicketClosed } from './mockDiscussions';
import type {
  DiscussionMessage,
  DiscussionTicket,
  DiscussionTicketStatus,
} from './types';

export interface TicketClosedRejectionDetails {
  code: 'TICKET_CLOSED';
  httpStatus: number;
  ticketStatus: Extract<DiscussionTicketStatus, 'done_feedback' | 'ticket_closed'>;
  closedAt: string;
  closedByName: string | null;
}

export class TicketClosedRejectionError extends Error {
  readonly code = 'TICKET_CLOSED' as const;
  readonly httpStatus: number;
  readonly ticketStatus: Extract<DiscussionTicketStatus, 'done_feedback' | 'ticket_closed'>;
  readonly closedAt: string;
  readonly closedByName: string | null;

  constructor(message: string, details: Omit<TicketClosedRejectionDetails, 'code'>) {
    super(message);
    this.name = 'TicketClosedRejectionError';
    this.httpStatus = details.httpStatus;
    this.ticketStatus = details.ticketStatus;
    this.closedAt = details.closedAt;
    this.closedByName = details.closedByName;
  }
}

export function isTicketClosedRejectionError(
  error: unknown
): error is TicketClosedRejectionError {
  if (error instanceof TicketClosedRejectionError) {
    return true;
  }
  if (!error || typeof error !== 'object') {
    return false;
  }
  const candidate = error as Record<string, unknown>;
  return (
    candidate.code === 'TICKET_CLOSED' ||
    candidate.httpStatus === 409 ||
    candidate.httpStatus === 423 ||
    candidate.status === 409 ||
    candidate.status === 423
  );
}

export interface SimulateSendReplyContext {
  ticket: DiscussionTicket;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: string;
  simulateRemoteTicketClosed?: boolean;
  delayMs?: number;
}

export async function simulateSendDiscussionReply(
  payload: DiscussionReplySubmitPayload,
  context: SimulateSendReplyContext
): Promise<DiscussionMessage> {
  const {
    ticket,
    currentUserId,
    currentUserName,
    currentUserRole,
    simulateRemoteTicketClosed = false,
    delayMs = 180,
  } = context;

  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  if (isDiscussionTicketClosed(ticket.status) || simulateRemoteTicketClosed) {
    const lockedStatus: Extract<
      DiscussionTicketStatus,
      'done_feedback' | 'ticket_closed'
    > =
      ticket.status === 'ticket_closed' ? 'ticket_closed' : 'done_feedback';

    throw new TicketClosedRejectionError(
      'Pengiriman ditolak: tiket sudah berstatus Done Feedback / Ticket Closed dan tidak lagi menerima balasan.',
      {
        httpStatus: 409,
        ticketStatus: lockedStatus,
        closedAt: ticket.closedAt || new Date().toISOString(),
        closedByName: ticket.closedByName || 'Leader Inbound',
      }
    );
  }

  return {
    id: `dmsg-local-${Date.now()}`,
    ticketId: payload.ticketId,
    senderId: currentUserId,
    senderName: currentUserName,
    senderRole: currentUserRole,
    message: payload.message,
    attachments: payload.attachments,
    createdAt: new Date().toISOString(),
  };
}
