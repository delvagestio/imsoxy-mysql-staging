import type { DiscussionTicketStatus } from '../discussion/types';
import type { QueueGateStatus } from '../queue/types';
import type { AsnStatus, ScheduleStatus } from '../schedules/types';

export const UI_ACTION_LABELS = {
  inputAsn: 'Input ASN',
  editAsn: 'Lihat / Edit ASN',
  viewAsn: 'Lihat ASN',
  exportPdfSj: 'Export PDF (SJ)',
  downloadDocument: 'Unduh',
  retryLoad: 'Coba Lagi',
  openDiscussionRoom: 'Buka Ruang Diskusi',
  viewDiscussionHistory: 'Lihat Riwayat Diskusi',
  sendReply: 'Kirim Balasan',
  lockedReply: 'Terkunci',
  closeTicket: 'Tutup Tiket',
  backToQueue: 'Antrian',
} as const;

export const UI_SCHEDULE_STATUS_LABELS: Record<ScheduleStatus, string> = {
  ada_di_schedule: 'Ada di Schedule',
  tidak_ada_di_schedule: 'Tidak ada di Schedule',
};

export const UI_ASN_STATUS_LABELS: Record<AsnStatus, string> = {
  belum_ada: 'Belum ada',
  sudah_dilampirkan: 'Sudah dilampirkan',
};

export const UI_TICKET_STATUS_LABELS: Record<DiscussionTicketStatus, string> = {
  open: 'Open',
  follow_up: 'Follow Up',
  done_feedback: 'Done Feedback',
  ticket_closed: 'Ticket Closed',
};

export const UI_QUEUE_GATE_STATUS_LABELS: Record<QueueGateStatus, string> = {
  menunggu_bongkar: 'Menunggu Bongkar',
  sedang_bongkar: 'Sedang Bongkar',
  follow_up: 'Follow Up',
  selesai: 'Selesai',
};

export const UI_STATUS_MESSAGES = {
  ticketClosedBanner: 'Tiket sudah ditutup — balasan tidak dapat dikirim',
  ticketClosedInputPlaceholder: 'Tiket sudah ditutup — kolom balasan dinonaktifkan',
  noActionsAvailable: 'Tidak ada aksi tersedia',
} as const;
