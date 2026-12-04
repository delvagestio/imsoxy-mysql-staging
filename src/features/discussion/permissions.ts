import type { DiscussionPermissions } from './types';

export interface DiscussionRolePermissionFlags {
  can_view_feedback_inbound?: boolean;
  permission_reply_chat?: boolean;
  can_reply_feedback_chat?: boolean;
  can_action_fu_seller?: boolean;
  permission_close_ticket?: boolean;
  can_close_fu_ticket?: boolean;
  [key: string]: boolean | undefined;
}

const DISCUSSION_CLOSER_ROLES = new Set([
  'superuser',
  'super admin',
  'admin',
  'admin inbound',
  'leader inbound',
  'koordinator',
  'koordinator inbound',
  'supervisor',
  'manager',
]);

const DISCUSSION_REPLIER_ROLES = new Set([
  ...DISCUSSION_CLOSER_ROLES,
  'operator dokumen',
  'qc inbound',
  'bd partnership',
]);

const DISCUSSION_VIEWER_ROLES = new Set([
  ...DISCUSSION_REPLIER_ROLES,
  'viewer',
  'auditor',
]);

function normalizeRole(role?: string | null): string {
  return String(role ?? '')
    .trim()
    .toLowerCase();
}

export function resolveDiscussionPermissions(options: {
  role?: string | null;
  rolePermissions?: DiscussionRolePermissionFlags | null;
  overrides?: Partial<DiscussionPermissions>;
}): DiscussionPermissions {
  const { role, rolePermissions, overrides } = options;
  const normalizedRole = normalizeRole(role);

  const hasExplicitFlags = Boolean(
    rolePermissions &&
      (rolePermissions.can_view_feedback_inbound !== undefined ||
        rolePermissions.permission_reply_chat !== undefined ||
        rolePermissions.can_reply_feedback_chat !== undefined ||
        rolePermissions.can_action_fu_seller !== undefined ||
        rolePermissions.permission_close_ticket !== undefined ||
        rolePermissions.can_close_fu_ticket !== undefined)
  );

  let base: DiscussionPermissions;

  if (hasExplicitFlags && rolePermissions) {
    const canCloseTicket = Boolean(
      rolePermissions.permission_close_ticket ??
        rolePermissions.can_close_fu_ticket
    );
    const canReplyChat = Boolean(
      rolePermissions.permission_reply_chat ??
        rolePermissions.can_reply_feedback_chat ??
        rolePermissions.can_action_fu_seller
    );
    const canViewDiscussion = Boolean(
      rolePermissions.can_view_feedback_inbound ??
        (canReplyChat || canCloseTicket)
    );
    base = { canViewDiscussion, canReplyChat, canCloseTicket };
  } else if (normalizedRole) {
    base = {
      canViewDiscussion: DISCUSSION_VIEWER_ROLES.has(normalizedRole),
      canReplyChat: DISCUSSION_REPLIER_ROLES.has(normalizedRole),
      canCloseTicket: DISCUSSION_CLOSER_ROLES.has(normalizedRole),
    };
  } else {
    base = {
      canViewDiscussion: true,
      canReplyChat: true,
      canCloseTicket: true,
    };
  }

  return {
    ...base,
    ...overrides,
  };
}
