/**
 * Shared MariaDB / MySQL DATE & DATETIME formatting utilities.
 * Strips trailing Indonesian timezone tokens (WIB/WITA/WIT) and normalizes
 * strings to strict 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS' for STRICT_TRANS_TABLES.
 */

export function formatDateSql(val) {
  if (!val) return null;
  let s = String(val).trim();
  if (!s || s === '-') return null;
  s = s.replace(/\s*(?:WIB|WITA|WIT)\s*$/i, '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export const formatDateOnly = formatDateSql;

export function formatDateTimeSql(val) {
  if (!val) return null;
  let s = String(val).trim();
  if (!s || s === '-') return null;
  s = s.replace(/\s*(?:WIB|WITA|WIT)\s*$/i, '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    const clean = s.replace('T', ' ');
    return clean.length === 16 ? `${clean}:00` : clean;
  }
  const match = s.match(/^(\d{4}-\d{2}-\d{2})[T ,]+(\d{2})[:.](\d{2})(?:[:.](\d{2}))?/);
  if (match) {
    return `${match[1]} ${match[2]}:${match[3]}:${match[4] || '00'}`;
  }
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}
