import type { QueuePermissions } from './types';

export interface QueueRolePermissionFlags {
  permission_open_discussion?: boolean;
  permission_reply_chat?: boolean;
  can_view_followup?: boolean;
  can_access_followup?: boolean;
  can_view_queue?: boolean;
  [key: string]: boolean | undefined;
}

const DISCUSSION_ALLOWED_ROLES = new Set([
  'superuser',
  'super admin',
  'admin',
  'admin inbound',
  'operator dokumen',
  'leader inbound',
  'koordinator',
  'koordinator inbound',
  'qc inbound',
  'bd partnership',
  'supervisor',
  'manager',
]);

function normalizeRole(role?: string | null): string {
  return String(role ?? '')
    .trim()
    .toLowerCase();
}

export function resolveQueuePermissions(options: {
  role?: string | null;
  rolePermissions?: QueueRolePermissionFlags | null;
  overrides?: Partial<QueuePermissions>;
}): QueuePermissions {
  const { role, rolePermissions, overrides } = options;
  const normalizedRole = normalizeRole(role);

  const hasExplicitDiscussionFlag = Boolean(
    rolePermissions &&
      (rolePermissions.permission_open_discussion !== undefined ||
        rolePermissions.permission_reply_chat !== undefined ||
        rolePermissions.can_view_followup !== undefined ||
        rolePermissions.can_access_followup !== undefined)
  );

  let canOpenDiscussionRoom: boolean;
  if (hasExplicitDiscussionFlag && rolePermissions) {
    canOpenDiscussionRoom = Boolean(
      rolePermissions.permission_open_discussion ??
        rolePermissions.permission_reply_chat ??
        rolePermissions.can_view_followup ??
        rolePermissions.can_access_followup
    );
  } else if (normalizedRole) {
    canOpenDiscussionRoom = DISCUSSION_ALLOWED_ROLES.has(normalizedRole);
  } else {
    canOpenDiscussionRoom = true;
  }

  const canViewQueue =
    rolePermissions?.can_view_queue !== undefined
      ? Boolean(rolePermissions.can_view_queue)
      : true;

  return {
    canViewQueue: overrides?.canViewQueue ?? canViewQueue,
    canOpenDiscussionRoom:
      overrides?.canOpenDiscussionRoom ?? canOpenDiscussionRoom,
  };
}

export function getDiscussionAccessDeniedMessage(role?: string | null): string {
  const trimmedRole = String(role ?? '').trim();
  if (trimmedRole) {
    return `Peran ${trimmedRole} tidak memiliki izin membuka Ruang Diskusi tindak lanjut. Tombol Buka Ruang Diskusi disembunyikan.`;
  }
  return 'Peran aktif tidak memiliki izin membuka Ruang Diskusi tindak lanjut. Tombol Buka Ruang Diskusi disembunyikan.';
}
