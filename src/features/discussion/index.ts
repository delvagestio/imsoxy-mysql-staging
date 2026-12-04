export {
  TicketClosedRejectionError,
  isTicketClosedRejectionError,
  simulateSendDiscussionReply,
} from './discussionService';
export type {
  SimulateSendReplyContext,
  TicketClosedRejectionDetails,
} from './discussionService';
export { resolveDiscussionPermissions } from './permissions';
export type { DiscussionRolePermissionFlags } from './permissions';
export { DiscussionGuidanceBanner } from './DiscussionGuidanceBanner';
export type { DiscussionGuidanceBannerProps } from './DiscussionGuidanceBanner';
export { DiscussionWorkspace } from './DiscussionWorkspace';
export type { DiscussionWorkspaceProps } from './DiscussionWorkspace';
export { DiscussionAttachmentModal } from './DiscussionAttachmentModal';
export type { DiscussionAttachmentModalProps } from './DiscussionAttachmentModal';
export { ClosedTicketNoticeBanner } from './ClosedTicketNoticeBanner';
export type { ClosedTicketNoticeBannerProps } from './ClosedTicketNoticeBanner';
export {
  DiscussionReplyComposer,
  resolveReplyBoxState,
} from './DiscussionReplyComposer';
export type {
  DiscussionReplyComposerProps,
  DiscussionReplySubmitPayload,
  ReplyBoxState,
} from './DiscussionReplyComposer';
export { DiscussionRoomPage } from './DiscussionRoomPage';
export type { DiscussionRoomPageProps } from './DiscussionRoomPage';
export {
  MOCK_DISCUSSION_TICKETS,
  isDiscussionTicketClosed,
} from './mockDiscussions';
export type {
  DiscussionAttachment,
  DiscussionMessage,
  DiscussionPermissions,
  DiscussionTicket,
  DiscussionTicketFilter,
  DiscussionTicketStatus,
} from './types';
