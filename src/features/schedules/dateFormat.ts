const JAKARTA_TIMEZONE = 'Asia/Jakarta';

export function formatScheduleDate(dateStr?: string | null): string {
  if (!dateStr || !dateStr.trim()) return '-';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())
    ? `${dateStr.trim()}T00:00:00+07:00`
    : dateStr.trim();
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: JAKARTA_TIMEZONE,
  }).format(parsed);
}

export function formatScheduleDateTime(isoStr?: string | null): string {
  if (!isoStr || !isoStr.trim()) return '-';
  const parsed = new Date(isoStr.trim());
  if (Number.isNaN(parsed.getTime())) return isoStr;

  const formatted = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: JAKARTA_TIMEZONE,
  }).format(parsed);

  return `${formatted} WIB`;
}

export function formatEstimatedTime(timeStr?: string | null): string {
  if (!timeStr || !timeStr.trim()) return '-';
  return `${timeStr.trim()} WIB`;
}
