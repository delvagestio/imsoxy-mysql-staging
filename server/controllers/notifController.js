import { query, execute } from '../config/database.js';
import { formatDateTimeSql } from '../utils/sqlDate.js';

export async function getAllNotifications(req, res) {
  try {
    const limit = parseInt(req.query.limit || '100', 10);
    const rows = await query('SELECT * FROM activity_notifications ORDER BY created_at DESC LIMIT ?', [limit]);
    const formatted = rows.map(n => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      actor: n.actor,
      recordId: n.record_id || '',
      icon: n.icon || 'fa-bell',
      badgeClass: n.badge_class || 'bg-sky-100 text-sky-800',
      time: n.created_at,
      createdAt: n.created_at
    }));
    res.json({ success: true, data: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveNotification(req, res) {
  try {
    const n = req.body;
    const id = n.id || `LOG-${Date.now()}`;
    await execute(
      `INSERT INTO activity_notifications (id, type, title, message, actor, record_id, icon, badge_class, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         message = VALUES(message),
         actor = VALUES(actor)`,
      [
        id,
        n.type || 'ACTIVITY',
        n.title || 'Aktivitas',
        n.message || '-',
        n.actor || 'Sistem',
        n.recordId || null,
        n.icon || 'fa-bell',
        n.badgeClass || 'bg-sky-100 text-sky-800',
        formatDateTimeSql(n.time || n.createdAt || n.created_at) || new Date().toISOString().slice(0, 19).replace('T', ' ')
      ]
    );
    res.json({ success: true, id, message: 'Notifikasi berhasil disimpan' });
  } catch (err) {
    console.error('Error saveNotification:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteNotification(req, res) {
  try {
    const { id } = req.params;
    await execute('DELETE FROM activity_notifications WHERE id = ?', [id]);
    res.json({ success: true, message: 'Notifikasi berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function clearNotifications(req, res) {
  try {
    await execute('DELETE FROM activity_notifications');
    res.json({ success: true, message: 'Seluruh notifikasi telah dibersihkan' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
