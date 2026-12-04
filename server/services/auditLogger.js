import { execute, query } from '../config/database.js';

const SENSITIVE_KEYS = new Set(['password', 'pwd', 'token', 'refreshToken', 'accessToken', 'secret']);

function sanitizeDetails(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeDetails);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object') {
      out[k] = sanitizeDetails(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function recordAuditLog({ req, actorUsername, actorRole, action, targetType, targetId = null, details = null }) {
  try {
    const username = String(actorUsername || req?.authUser?.username || req?.body?.actorUsername || 'system').slice(0, 100);
    const role = String(actorRole || req?.authUser?.role || '').slice(0, 100) || null;
    const ip = req ? (String(req.ip || req.socket?.remoteAddress || '').slice(0, 64) || null) : null;
    const ua = req ? (String(req.headers?.['user-agent'] || '').slice(0, 255) || null) : null;
    const detailsStr = details ? JSON.stringify(sanitizeDetails(details)) : null;

    await execute(
      `INSERT INTO audit_logs (actor_username, actor_role, action, target_type, target_id, details_json, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [username, role, String(action).slice(0, 64), String(targetType).slice(0, 64), targetId ? String(targetId).slice(0, 100) : null, detailsStr, ip, ua]
    );
  } catch (err) {
    console.warn('Audit log write warning:', err.message);
  }
}

export async function getAuditLogs(req, res) {
  try {
    const action = req.query?.action ? String(req.query.action).trim() : '';
    const actor = req.query?.actor ? String(req.query.actor).trim() : '';
    const limit = Math.min(200, Math.max(1, parseInt(req.query?.limit || '50', 10) || 50));

    const where = [];
    const params = [];
    if (action) {
      where.push('action = ?');
      params.push(action);
    }
    if (actor) {
      where.push('actor_username = ?');
      params.push(actor);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await query(
      `SELECT id, actor_username, actor_role, action, target_type, target_id, details_json, ip_address, created_at
       FROM audit_logs ${whereSql}
       ORDER BY id DESC
       LIMIT ?`,
      [...params, limit]
    );

    res.json({
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        actorUsername: r.actor_username,
        actorRole: r.actor_role || '',
        action: r.action,
        targetType: r.target_type,
        targetId: r.target_id || '',
        details: r.details_json ? JSON.parse(r.details_json) : null,
        ipAddress: r.ip_address || '',
        createdAt: r.created_at
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
