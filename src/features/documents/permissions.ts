import { resolveSchedulePermissions } from '../schedules/permissions';
import type { RolePermissionFlags } from '../schedules/permissions';
import type { DocumentPreviewPermissions } from './types';

export interface DocumentRolePermissionFlags extends RolePermissionFlags {
  permission_download_sj?: boolean;
  can_export_pdf?: boolean;
}

export function resolveDocumentPreviewPermissions(options: {
  role?: string | null;
  rolePermissions?: DocumentRolePermissionFlags | null;
  overrides?: Partial<DocumentPreviewPermissions>;
}): DocumentPreviewPermissions {
  const { role, rolePermissions, overrides } = options;

  const schedulePermissions = resolveSchedulePermissions({
    role,
    rolePermissions,
  });

  const canPreviewSj =
    overrides?.canPreviewSj !== undefined
      ? Boolean(overrides.canPreviewSj)
      : rolePermissions?.permission_preview_sj !== undefined
        ? Boolean(rolePermissions.permission_preview_sj)
        : schedulePermissions.canPreviewSj;

  const explicitDownloadFlag =
    rolePermissions?.permission_download_sj !== undefined
      ? Boolean(rolePermissions.permission_download_sj)
      : rolePermissions?.can_export_pdf !== undefined
        ? Boolean(rolePermissions.can_export_pdf)
        : undefined;

  const canDownloadSj =
    overrides?.canDownloadSj !== undefined
      ? Boolean(overrides.canDownloadSj) && canPreviewSj
      : explicitDownloadFlag !== undefined
        ? explicitDownloadFlag && canPreviewSj
        : canPreviewSj;

  return {
    canPreviewSj,
    canDownloadSj,
  };
}

export function getPreviewAccessDeniedMessage(role?: string | null): string {
  const trimmedRole = String(role ?? '').trim();
  if (trimmedRole) {
    return `Peran ${trimmedRole} tidak memiliki izin pratinjau Surat Jalan (permission_preview_sj). Hubungi admin untuk meminta akses.`;
  }
  return 'Akun Anda tidak memiliki izin pratinjau Surat Jalan (permission_preview_sj). Hubungi admin untuk meminta akses.';
}
