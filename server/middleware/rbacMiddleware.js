import { query } from '../config/database.js';

const ROLE_CACHE_TTL_MS = 30 * 1000;
const rolePermissionCache = new Map();

/**
 * Satu pemetaan terpusat permission -> route untuk seluruh REST API (/api/*).
 * Setiap entri berisi daftar kolom izin pada tabel `roles` (minimal salah satu bernilai 1).
 */
export const ROUTE_PERMISSION_RULES = [
  { methods: ['POST', 'DELETE'], pattern: /^\/users(?:\/|$)/, permissions: ['can_manage_users'] },
  { methods: ['POST'], pattern: /^\/roles(?:\/|$)/, permissions: ['can_manage_roles'] },
  { methods: ['POST'], pattern: /^\/gate(?:\/|$)/, permissions: ['can_input_inbound', 'can_edit_active_vehicle'] },
  { methods: ['DELETE'], pattern: /^\/gate(?:\/|$)/, permissions: ['can_delete_active_vehicle', 'can_delete_inbound_data'] },
  { methods: ['POST'], pattern: /^\/unloading(?:\/|$)/, permissions: ['can_process_unloading', 'can_input_qc_brand_palet', 'can_input_admin_pcs_koli', 'can_input_sj_do', 'can_input_sla_reason'] },
  { methods: ['DELETE'], pattern: /^\/unloading(?:\/|$)/, permissions: ['can_delete_inbound_data'] },
  { methods: ['POST'], pattern: /^\/photos\/gate(?:\/|$)/, permissions: ['can_input_inbound', 'can_edit_active_vehicle_photo'] },
  { methods: ['DELETE'], pattern: /^\/photos\/gate(?:\/|$)/, permissions: ['can_delete_active_vehicle', 'can_delete_inbound_data'] },
  { methods: ['POST'], pattern: /^\/photos\/unloading(?:\/|$)/, permissions: ['can_input_qc_photos', 'can_process_unloading'] },
  { methods: ['DELETE'], pattern: /^\/photos\/unloading(?:\/|$)/, permissions: ['can_delete_inbound_data'] },
  { methods: ['GET'], pattern: /^\/documents\/surat-jalan(?:\/|$)/, permissions: ['permission_preview_sj', 'can_export_pdf', 'can_download_pdf_po', 'can_upload_pdf_sj_do'] },
  { methods: ['GET'], pattern: /^\/documents\/[^/]+\/(?:preview|download)(?:\/|$)/, permissions: ['permission_preview_sj', 'can_export_pdf', 'can_download_pdf_po', 'can_upload_pdf_sj_do'] },
  { methods: ['GET'], pattern: /^\/documents\/pdf(?:\/|$)/, permissions: ['permission_preview_sj', 'can_export_pdf', 'can_download_pdf_po', 'can_upload_pdf_sj_do'] },
  { methods: ['POST', 'DELETE'], pattern: /^\/documents\/pdf(?:\/|$)/, permissions: ['can_upload_pdf_sj_do', 'can_delete_inbound_data'] },
  { methods: ['GET'], pattern: /^\/po-templates\/[^/]+\/pdf(?:\/|$)/, permissions: ['permission_preview_sj', 'can_download_pdf_po', 'can_export_pdf', 'can_view_create_po'] },
  { methods: ['GET'], pattern: /^\/media\/presign-get(?:\/|$)/, permissions: ['permission_preview_sj', 'can_export_pdf', 'can_download_pdf_po', 'can_view_schedule_inbound', 'can_view_unloading', 'can_view_pending'] },
  { methods: ['POST', 'DELETE'], pattern: /^\/ba-documents(?:\/|$)/, permissions: ['can_manage_ba_inbound', 'can_manage_ba_tolakan', 'can_verify_ba_inbound'] },
  { methods: ['GET'], pattern: /^\/schedules\/asn-status(?:\/|$)/, permissions: ['permission_input_asn', 'can_view_schedule_inbound', 'can_input_schedule_inbound', 'can_edit_schedule_inbound'] },
  { methods: ['GET'], pattern: /^\/schedules\/[^/]+\/asn(?:\/|$)/, permissions: ['permission_input_asn', 'can_view_schedule_inbound', 'can_input_schedule_inbound', 'can_edit_schedule_inbound'] },
  { methods: ['POST', 'PUT', 'PATCH'], pattern: /^\/schedules\/[^/]+\/asn(?:\/|$)/, permissions: ['permission_input_asn', 'can_input_schedule_inbound', 'can_edit_schedule_inbound'] },
  { methods: ['GET'], pattern: /^\/asn\/[^/]+(?:\/|$)/, permissions: ['permission_input_asn', 'can_view_schedule_inbound', 'can_input_schedule_inbound', 'can_edit_schedule_inbound'] },
  { methods: ['PUT', 'PATCH'], pattern: /^\/asn\/[^/]+(?:\/|$)/, permissions: ['permission_input_asn', 'can_input_schedule_inbound', 'can_edit_schedule_inbound'] },
  { methods: ['POST'], pattern: /^\/schedules(?:\/|$)/, permissions: ['can_input_schedule_inbound', 'can_edit_schedule_inbound', 'can_reschedule_inbound', 'can_extended_edit_schedule_inbound'] },
  { methods: ['DELETE'], pattern: /^\/schedules(?:\/|$)/, permissions: ['can_delete_schedule_inbound', 'can_superuser_edit_delete_schedule'] },
  { methods: ['POST', 'PUT'], pattern: /^\/po-templates(?:\/|$)/, permissions: ['can_create_po_manual', 'can_bulk_upload_po', 'can_edit_delete_po'] },
  { methods: ['DELETE'], pattern: /^\/po-templates(?:\/|$)/, permissions: ['can_edit_delete_po'] },
  { methods: ['POST', 'DELETE'], pattern: /^\/master-sku(?:\/|$)/, permissions: ['can_manage_master_sku'] },
  { methods: ['GET'], pattern: /^\/queue\/tickets\/[^/]+(?:\/|$)/, permissions: ['can_view_feedback_inbound', 'can_reply_feedback_chat', 'can_action_fu_seller', 'can_create_fu_ticket', 'can_close_fu_ticket'] },
  { methods: ['GET'], pattern: /^\/tickets\/[^/]+\/(?:discussion|status|history|attachments)(?:\/|$)/, permissions: ['can_view_feedback_inbound', 'can_reply_feedback_chat', 'can_action_fu_seller', 'can_create_fu_ticket', 'can_close_fu_ticket'] },
  { methods: ['POST'], pattern: /^\/tickets\/[^/]+\/messages(?:\/|$)/, permissions: ['can_reply_feedback_chat', 'can_action_fu_seller'] },
  { methods: ['POST', 'PATCH'], pattern: /^\/tickets\/[^/]+\/(?:close|status)(?:\/|$)/, permissions: ['can_close_fu_ticket'] },
  { methods: ['POST', 'PATCH'], pattern: /^\/followups\/[^/]+\/tickets\/[^/]+\/(?:close|status)(?:\/|$)/, permissions: ['can_close_fu_ticket'] },
  { methods: ['GET'], pattern: /^\/queue(?:\/|$)/, permissions: ['can_view_pending', 'can_view_monitoring', 'can_view_feedback_inbound', 'can_action_fu_seller', 'can_reply_feedback_chat'] },
  { methods: ['GET'], pattern: /^\/followups\/[^/]+\/(?:tickets|messages)(?:\/|$)/, permissions: ['can_view_feedback_inbound', 'can_reply_feedback_chat', 'can_action_fu_seller', 'can_create_fu_ticket', 'can_close_fu_ticket'] },
  { methods: ['POST', 'PUT'], pattern: /^\/followups\/[^/]+\/messages(?:\/|$)/, permissions: ['can_reply_feedback_chat', 'can_action_fu_seller'] },
  { methods: ['POST', 'PUT'], pattern: /^\/followups\/[^/]+\/tickets(?:\/|$)/, permissions: ['can_create_fu_ticket', 'can_close_fu_ticket', 'can_action_fu_seller'] },
  { methods: ['POST', 'DELETE'], pattern: /^\/followups(?:\/|$)/, permissions: ['can_action_fu_seller', 'can_delete_fu_ticket'] },
  { methods: ['POST'], pattern: /^\/sync\/firebase-to-mysql(?:\/|$)/, permissions: ['can_force_db_2ways', 'can_manage_cloud_db'] },
  { methods: ['GET'], pattern: /^\/database(?:\/|$)/, permissions: ['can_manage_cloud_db'] },
  { methods: ['GET'], pattern: /^\/audit-logs(?:\/|$)/, permissions: ['can_manage_users', 'can_manage_roles'] },
  { methods: ['POST'], pattern: /^\/test\/cleanup(?:\/|$)/, permissions: ['can_delete_inbound_data', 'can_manage_cloud_db'] }
];

export function resolveRequiredPermissions(method, reqPath) {
  const m = String(method || 'GET').toUpperCase();
  const p = String(reqPath || '/');
  for (const rule of ROUTE_PERMISSION_RULES) {
    if (rule.methods.includes(m) && rule.pattern.test(p)) {
      return rule.permissions;
    }
  }
  return null;
}

export function invalidateRolePermissionCache(roleName) {
  if (roleName) {
    rolePermissionCache.delete(String(roleName));
  } else {
    rolePermissionCache.clear();
  }
}

async function loadRolePermissions(roleName) {
  const key = String(roleName || '').trim();
  if (!key) return null;

  const cached = rolePermissionCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.row;
  }

  const rows = await query('SELECT * FROM roles WHERE role_name = ? LIMIT 1', [key]);
  const row = rows[0] || null;
  rolePermissionCache.set(key, { row, expiresAt: Date.now() + ROLE_CACHE_TTL_MS });
  return row;
}

export async function requirePermissionForRoute(req, res, next) {
  try {
    const requiredPerms = resolveRequiredPermissions(req.method, req.path);
    if (!requiredPerms || requiredPerms.length === 0) {
      return next();
    }

    if (!req.authUser) {
      if (process.env.STRICT_RBAC === 'true') {
        return res.status(401).json({
          success: false,
          message: 'Autentikasi diperlukan untuk mengakses endpoint ini'
        });
      }
      return next();
    }

    const roleName = String(req.authUser.role || '').trim();
    if (roleName.toLowerCase() === 'superuser') {
      return next();
    }

    const roleRow = await loadRolePermissions(roleName);
    if (!roleRow) {
      return res.status(403).json({
        success: false,
        message: `Role "${roleName}" tidak ditemukan untuk verifikasi RBAC`,
        requiredPermissions: requiredPerms
      });
    }

    const allowed = requiredPerms.some((col) => Boolean(roleRow[col]));
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak: role "${roleName}" tidak memiliki izin untuk ${req.method} ${req.path}`,
        requiredPermissions: requiredPerms
      });
    }

    next();
  } catch (err) {
    console.error('RBAC Middleware Error:', err);
    res.status(500).json({ success: false, message: 'Gagal memverifikasi izin RBAC' });
  }
}

export function listRbacRouteMappings(req, res) {
  res.json({
    success: true,
    data: ROUTE_PERMISSION_RULES.map((r) => ({
      methods: r.methods,
      pattern: r.pattern.source,
      permissions: r.permissions
    }))
  });
}
