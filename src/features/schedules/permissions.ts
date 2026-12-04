import type { SchedulePermissions } from './types';

export interface RolePermissionFlags {
  permission_input_asn?: boolean;
  permission_view_asn?: boolean;
  permission_edit_asn?: boolean;
  permission_preview_sj?: boolean;
  [key: string]: boolean | undefined;
}

const ASN_WRITER_ROLES = new Set([
  'superuser',
  'super admin',
  'admin',
  'admin inbound',
  'operator dokumen',
  'leader inbound',
  'koordinator',
  'koordinator inbound',
]);

const SJ_PREVIEW_ROLES = new Set([
  ...ASN_WRITER_ROLES,
  'qc inbound',
  'bd partnership',
  'supervisor',
  'manager',
]);

const ASN_VIEWER_ROLES = new Set([
  ...SJ_PREVIEW_ROLES,
  'viewer',
  'auditor',
]);

function normalizeRole(role?: string | null): string {
  return String(role ?? '')
    .trim()
    .toLowerCase();
}

export function resolveSchedulePermissions(options: {
  role?: string | null;
  rolePermissions?: RolePermissionFlags | null;
  overrides?: Partial<SchedulePermissions>;
}): SchedulePermissions {
  const { role, rolePermissions, overrides } = options;
  const normalizedRole = normalizeRole(role);

  const hasExplicitFlags = Boolean(
    rolePermissions &&
      (rolePermissions.permission_input_asn !== undefined ||
        rolePermissions.permission_view_asn !== undefined ||
        rolePermissions.permission_edit_asn !== undefined ||
        rolePermissions.permission_preview_sj !== undefined)
  );

  let base: SchedulePermissions;

  if (hasExplicitFlags && rolePermissions) {
    const canInputAsn = Boolean(rolePermissions.permission_input_asn);
    const canEditAsn =
      rolePermissions.permission_edit_asn !== undefined
        ? Boolean(rolePermissions.permission_edit_asn)
        : canInputAsn;
    const canViewAsn =
      rolePermissions.permission_view_asn !== undefined
        ? Boolean(rolePermissions.permission_view_asn)
        : canInputAsn || canEditAsn;
    const canPreviewSj = Boolean(rolePermissions.permission_preview_sj);

    base = { canInputAsn, canViewAsn, canEditAsn, canPreviewSj };
  } else if (normalizedRole) {
    const canInputAsn = ASN_WRITER_ROLES.has(normalizedRole);
    base = {
      canInputAsn,
      canEditAsn: canInputAsn,
      canViewAsn: ASN_VIEWER_ROLES.has(normalizedRole),
      canPreviewSj: SJ_PREVIEW_ROLES.has(normalizedRole),
    };
  } else {
    base = {
      canInputAsn: true,
      canViewAsn: true,
      canEditAsn: true,
      canPreviewSj: true,
    };
  }

  return {
    ...base,
    ...overrides,
  };
}
