import crypto from 'crypto';
import { query, execute } from '../config/database.js';
import { hashPasswordArgon2id, verifyPasswordArgon2id, signSessionToken } from '../utils/authSecurity.js';
import { invalidateRolePermissionCache } from '../middleware/rbacMiddleware.js';
import { recordAuditLog } from '../services/auditLogger.js';
import { formatDateSql } from '../utils/sqlDate.js';

const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 menit
const REFRESH_TOKEN_TTL_DAYS = 7;

function hashRefreshToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function getCookie(req, name) {
  const header = req.headers?.cookie || '';
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return '';
}

function setSessionCookies(res, req, accessToken, refreshToken) {
  const isSecure = Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.COOKIE_SECURE === 'true');
  res.cookie('oxy_access_token', accessToken, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_MS
  });
  res.cookie('oxy_refresh_token', refreshToken, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  });
}

function clearSessionCookies(res, req) {
  const isSecure = Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.COOKIE_SECURE === 'true');
  res.clearCookie('oxy_access_token', { httpOnly: true, secure: isSecure, sameSite: 'lax', path: '/' });
  res.clearCookie('oxy_refresh_token', { httpOnly: true, secure: isSecure, sameSite: 'lax', path: '/api/auth' });
}

async function issueRefreshToken({ username, role, req }) {
  const rawRefresh = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashRefreshToken(rawRefresh);
  const ua = String(req.headers['user-agent'] || '').slice(0, 255) || null;
  const ip = String(req.ip || req.socket?.remoteAddress || '').slice(0, 64) || null;

  await execute(
    `INSERT INTO auth_refresh_tokens (token_hash, username, role, expires_at, user_agent, ip_address)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY), ?, ?)`,
    [tokenHash, username, role, REFRESH_TOKEN_TTL_DAYS, ua, ip]
  );
  return rawRefresh;
}

export async function login(req, res) {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username dan password wajib diisi' });
    }

    const users = await query('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
    if (users.length === 0) {
      req.recordLoginFailure?.();
      return res.status(401).json({ success: false, message: 'Username tidak ditemukan' });
    }

    const user = users[0];
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Akun ini telah dinonaktifkan' });
    }

    // Verifikasi password secara ketat menggunakan argon2id (tanpa jalur plaintext legacy)
    const { valid, needsUpgrade } = await verifyPasswordArgon2id(password, user.password);
    if (!valid) {
      req.recordLoginFailure?.();
      await recordAuditLog({
        req,
        actorUsername: username,
        actorRole: user.role,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'user',
        targetId: username
      });
      return res.status(401).json({ success: false, message: 'Password salah' });
    }

    req.clearLoginFailures?.();

    if (needsUpgrade) {
      const upgradedHash = await hashPasswordArgon2id(password);
      await execute('UPDATE users SET password = ? WHERE username = ?', [upgradedHash, user.username]);
    }

    // Ambil data permissions role terkait
    const roleRows = await query('SELECT * FROM roles WHERE role_name = ? LIMIT 1', [user.role]);
    const roleData = roleRows.length > 0 ? formatRoleRow(roleRows[0]) : null;
    const token = signSessionToken({ username: user.username, role: user.role }, ACCESS_TOKEN_TTL_MS);
    const refreshToken = await issueRefreshToken({ username: user.username, role: user.role, req });

    setSessionCookies(res, req, token, refreshToken);
    await recordAuditLog({
      req,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'AUTH_LOGIN',
      targetType: 'user',
      targetId: user.username
    });

    res.json({
      success: true,
      token,
      data: {
        username: user.username,
        fullName: user.full_name,
        role: user.role,
        email: user.email,
        phone: user.phone,
        department: user.department,
        birthDate: user.birth_date,
        gender: user.gender,
        isActive: Boolean(user.is_active),
        permissions: roleData
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function refreshSession(req, res) {
  try {
    const rawRefresh = getCookie(req, 'oxy_refresh_token') || String(req.body?.refreshToken || '').trim();
    if (!rawRefresh) {
      return res.status(401).json({ success: false, message: 'Refresh token tidak ditemukan' });
    }

    const tokenHash = hashRefreshToken(rawRefresh);
    const rows = await query(
      'SELECT id, username, role, revoked_at, expires_at FROM auth_refresh_tokens WHERE token_hash = ? LIMIT 1',
      [tokenHash]
    );
    if (rows.length === 0) {
      clearSessionCookies(res, req);
      return res.status(401).json({ success: false, message: 'Refresh token tidak valid' });
    }

    const row = rows[0];
    if (row.revoked_at !== null || new Date(row.expires_at).getTime() <= Date.now()) {
      clearSessionCookies(res, req);
      return res.status(401).json({ success: false, message: 'Refresh token telah dicabut atau kedaluwarsa' });
    }

    // Rotasi refresh token: cabut token lama lalu terbitkan yang baru
    await execute('UPDATE auth_refresh_tokens SET revoked_at = NOW() WHERE id = ?', [row.id]);
    const newAccessToken = signSessionToken({ username: row.username, role: row.role }, ACCESS_TOKEN_TTL_MS);
    const newRefreshToken = await issueRefreshToken({ username: row.username, role: row.role, req });
    setSessionCookies(res, req, newAccessToken, newRefreshToken);

    res.json({
      success: true,
      token: newAccessToken,
      data: { username: row.username, role: row.role }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function logout(req, res) {
  try {
    const rawRefresh = getCookie(req, 'oxy_refresh_token') || String(req.body?.refreshToken || '').trim();
    if (rawRefresh) {
      await execute('UPDATE auth_refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL', [
        hashRefreshToken(rawRefresh)
      ]);
    }
    clearSessionCookies(res, req);
    await recordAuditLog({
      req,
      action: 'AUTH_LOGOUT',
      targetType: 'session',
      targetId: req.authUser?.username || 'cookie'
    });
    res.json({ success: true, message: 'Logout berhasil dan sesi dicabut' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function revokeUserTokens(req, res) {
  try {
    const targetUsername = String(req.body?.username || req.authUser?.username || '').trim();
    if (!targetUsername) {
      return res.status(400).json({ success: false, message: 'Username wajib diisi' });
    }
    const result = await execute(
      'UPDATE auth_refresh_tokens SET revoked_at = NOW() WHERE username = ? AND revoked_at IS NULL',
      [targetUsername]
    );
    if (req.authUser?.username === targetUsername) {
      clearSessionCookies(res, req);
    }
    res.json({
      success: true,
      revokedCount: result.affectedRows || 0,
      message: `Seluruh refresh token untuk ${targetUsername} berhasil dicabut`
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getCurrentSession(req, res) {
  if (!req.authUser) {
    return res.status(401).json({ success: false, message: 'Tidak ada sesi aktif' });
  }
  const users = await query(
    'SELECT username, full_name, role, email, phone, department, birth_date, gender, is_active FROM users WHERE username = ? LIMIT 1',
    [req.authUser.username]
  );
  if (users.length === 0 || !users[0].is_active) {
    return res.status(401).json({ success: false, message: 'Akun tidak aktif atau tidak ditemukan' });
  }
  const u = users[0];
  const roleRows = await query('SELECT * FROM roles WHERE role_name = ? LIMIT 1', [u.role]);
  const roleData = roleRows.length > 0 ? formatRoleRow(roleRows[0]) : null;
  res.json({
    success: true,
    data: {
      username: u.username,
      fullName: u.full_name,
      role: u.role,
      email: u.email || '',
      phone: u.phone || '',
      department: u.department || '',
      birthDate: u.birth_date || '',
      gender: u.gender || '',
      isActive: Boolean(u.is_active),
      permissions: roleData
    }
  });
}

export async function getUsers(req, res) {
  try {
    const rows = await query('SELECT id, username, password, full_name, role, email, phone, birth_date, gender, department, is_active FROM users ORDER BY username ASC');
    const formatted = rows.map(u => ({
      username: u.username,
      password: '********',
      hasPassword: Boolean(u.password),
      fullName: u.full_name,
      role: u.role,
      email: u.email || '',
      phone: u.phone || '',
      birthDate: u.birth_date || '',
      gender: u.gender || '',
      department: u.department || '',
      isActive: Boolean(u.is_active)
    }));
    res.json({ success: true, data: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveUser(req, res) {
  try {
    const u = req.body || {};
    if (!u.username) {
      return res.status(400).json({ success: false, message: 'Username wajib diisi' });
    }

    const rawPwd = u.password !== undefined && u.password !== null ? String(u.password).trim() : '';
    const isMaskedOrEmpty = !rawPwd || rawPwd === '********' || rawPwd.startsWith('scrypt$');
    const insertPwd = await hashPasswordArgon2id(isMaskedOrEmpty ? '123456' : rawPwd);
    const updatePwd = isMaskedOrEmpty ? null : await hashPasswordArgon2id(rawPwd);

    await execute(
      `INSERT INTO users (username, password, full_name, role, email, phone, birth_date, gender, department, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         password = COALESCE(?, password),
         full_name = VALUES(full_name),
         role = VALUES(role),
         email = VALUES(email),
         phone = VALUES(phone),
         birth_date = VALUES(birth_date),
         gender = VALUES(gender),
         department = VALUES(department),
         is_active = VALUES(is_active)`,
      [
        u.username,
        insertPwd,
        u.fullName || u.username,
        u.role || 'Superuser',
        u.email || null,
        u.phone || null,
        formatDateSql(u.birthDate),
        u.gender || null,
        u.department || null,
        u.isActive !== false ? 1 : 0,
        updatePwd
      ]
    );

    await recordAuditLog({
      req,
      action: 'USER_SAVE',
      targetType: 'user',
      targetId: u.username,
      details: { role: u.role || 'Superuser', isActive: u.isActive !== false }
    });

    res.json({ success: true, message: 'User berhasil disimpan' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteUser(req, res) {
  try {
    const { username } = req.params;
    if (username === 'superuser') {
      return res.status(400).json({ success: false, message: 'Superuser utama tidak dapat dihapus' });
    }
    await execute('DELETE FROM users WHERE username = ?', [username]);
    await recordAuditLog({
      req,
      action: 'USER_DELETE',
      targetType: 'user',
      targetId: username
    });
    res.json({ success: true, message: 'User berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

const ROLE_PERMISSION_COLUMNS = [
  ['is_system', 'isSystem'],
  ['can_verify_ba_inbound', 'canVerifyBaInbound'],
  ['can_receive_gate_in_speaker_alert', 'canReceiveGateInSpeakerAlert'],
  ['can_input_inbound', 'canInputInbound'],
  ['can_view_pending', 'canViewPending'],
  ['can_edit_active_vehicle', 'canEditActiveVehicle'],
  ['can_edit_active_vehicle_photo', 'canEditActiveVehiclePhoto'],
  ['can_delete_active_vehicle', 'canDeleteActiveVehicle'],
  ['can_view_unloading', 'canViewUnloading'],
  ['can_input_qc_photos', 'canInputQcPhotos'],
  ['can_process_unloading', 'canProcessUnloading'],
  ['can_input_qc_brand_palet', 'canInputQcBrandPalet'],
  ['can_input_admin_pcs_koli', 'canInputAdminPcsKoli'],
  ['can_input_sj_do', 'canInputSjDo'],
  ['can_upload_pdf_sj_do', 'canUploadPdfSjDo'],
  ['can_action_fu_seller', 'canActionFuSeller'],
  ['can_input_sla_reason', 'canInputSlaReason'],
  ['can_export_pdf', 'canExportPdf'],
  ['can_export_csv', 'canExportCsv'],
  ['can_view_monitoring', 'canViewMonitoring'],
  ['can_view_monitor_metrics', 'canViewMonitorMetrics'],
  ['can_view_monitor_sla_antrian', 'canViewMonitorSlaAntrian'],
  ['can_view_monitor_sla_bongkar', 'canViewMonitorSlaBongkar'],
  ['can_view_monitor_sla_armada', 'canViewMonitorSlaArmada'],
  ['can_view_monitor_sla_fu_seller', 'canViewMonitorSlaFuSeller'],
  ['can_view_monitor_pie_chart', 'canViewMonitorPieChart'],
  ['can_view_monitor_bar_chart', 'canViewMonitorBarChart'],
  ['can_view_monitor_ticker', 'canViewMonitorTicker'],
  ['can_view_monitor_table', 'canViewMonitorTable'],
  ['can_delete_inbound_data', 'canDeleteInboundData'],
  ['can_manage_ba_inbound', 'canManageBaInbound'],
  ['can_manage_ba_tolakan', 'canManageBaTolakan'],
  ['can_manage_users', 'canManageUsers'],
  ['can_manage_roles', 'canManageRoles'],
  ['can_manage_cloud_db', 'canManageCloudDb'],
  ['can_force_db_2ways', 'canForceDb2Ways'],
  ['can_manage_master_sku', 'canManageMasterSku'],
  ['can_input_schedule_inbound', 'canInputScheduleInbound'],
  ['can_view_schedule_inbound', 'canViewScheduleInbound'],
  ['can_view_schedule_calendar', 'canViewScheduleCalendar'],
  ['can_view_schedule_table', 'canViewScheduleTable'],
  ['can_edit_schedule_inbound', 'canEditScheduleInbound'],
  ['can_delete_schedule_inbound', 'canDeleteScheduleInbound'],
  ['can_reschedule_inbound', 'canRescheduleInbound'],
  ['can_extended_edit_schedule_inbound', 'canExtendedEditScheduleInbound'],
  ['can_superuser_edit_delete_schedule', 'canSuperuserEditDeleteSchedule'],
  ['can_view_create_po', 'canViewCreatePo'],
  ['can_create_po_manual', 'canCreatePoManual'],
  ['can_bulk_upload_po', 'canBulkUploadPo'],
  ['can_edit_delete_po', 'canEditDeletePo'],
  ['can_download_pdf_po', 'canDownloadPdfPo'],
  ['can_view_feedback_inbound', 'canViewFeedbackInbound'],
  ['can_create_fu_ticket', 'canCreateFuTicket'],
  ['can_reply_feedback_chat', 'canReplyFeedbackChat'],
  ['can_close_fu_ticket', 'canCloseFuTicket'],
  ['can_delete_fu_ticket', 'canDeleteFuTicket']
];

function formatRoleRow(r) {
  const out = { roleName: r.role_name };
  for (const [dbCol, jsKey] of ROLE_PERMISSION_COLUMNS) {
    out[jsKey] = Boolean(r[dbCol]);
  }
  if (Object.prototype.hasOwnProperty.call(r, 'permission_input_asn')) {
    out.permissionInputAsn = Boolean(r.permission_input_asn);
  }
  if (Object.prototype.hasOwnProperty.call(r, 'permission_preview_sj')) {
    out.permissionPreviewSj = Boolean(r.permission_preview_sj);
  }
  return out;
}

export async function getRoles(req, res) {
  try {
    const rows = await query('SELECT * FROM roles ORDER BY role_name ASC');
    res.json({ success: true, data: rows.map(formatRoleRow) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveRole(req, res) {
  try {
    const r = req.body || {};
    const roleName = String(r.roleName || r.name || '').trim();
    if (!roleName) {
      return res.status(400).json({ success: false, message: 'Nama Role wajib diisi' });
    }

    const cols = ['role_name', ...ROLE_PERMISSION_COLUMNS.map(([dbCol]) => dbCol)];
    const placeholders = cols.map(() => '?').join(', ');
    const updateCols = ROLE_PERMISSION_COLUMNS
      .filter(([dbCol]) => dbCol !== 'is_system')
      .map(([dbCol]) => `${dbCol} = VALUES(${dbCol})`)
      .join(', ');

    const params = [
      roleName,
      ...ROLE_PERMISSION_COLUMNS.map(([, jsKey]) => (r[jsKey] ? 1 : 0))
    ];

    await execute(
      `INSERT INTO roles (${cols.join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updateCols}`,
      params
    );

    invalidateRolePermissionCache(roleName);
    await recordAuditLog({
      req,
      action: 'ROLE_SAVE',
      targetType: 'role',
      targetId: roleName,
      details: { roleName }
    });

    res.json({ success: true, message: 'Role berhasil disimpan' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
