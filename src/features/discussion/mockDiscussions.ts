import type { DiscussionTicket, DiscussionTicketStatus } from './types';

export function isDiscussionTicketClosed(status: DiscussionTicketStatus): boolean {
  return status === 'done_feedback' || status === 'ticket_closed';
}

export const MOCK_DISCUSSION_TICKETS: DiscussionTicket[] = [
  {
    id: 'tkt-fu-101',
    ticketNumber: 'FU-20261129-001',
    scheduleId: 'sch-2026-001',
    nomorPo: 'PO-OXY-20261129-001',
    nomorIn: 'IN-BKS-20261129-014',
    namaSupplier: 'PT Sumber Makmur Jaya',
    noPolisi: 'B 9241 KXU',
    category: 'Selisih Qty SKU',
    status: 'follow_up',
    createdByName: 'Budi Santoso',
    createdAt: '2026-11-29T08:45:00Z',
    closedByName: null,
    closedAt: null,
    closedNote: null,
    messages: [
      {
        id: 'dmsg-101-1',
        ticketId: 'tkt-fu-101',
        senderId: 'usr-qc-01',
        senderName: 'Budi Santoso',
        senderRole: 'QC Inbound',
        message:
          'Ditemukan selisih 2 unit ONT Dual Band saat bongkar di Dock 2. Karton ke-14 segelnya sudah terbuka saat armada dibuka.',
        attachments: [
          {
            id: 'att-101-1',
            mediaObjectId: 'media-fu-101-1',
            fileName: 'foto-karton-14-segel-terbuka.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 318400,
          },
        ],
        createdAt: '2026-11-29T08:45:00Z',
      },
      {
        id: 'dmsg-101-2',
        ticketId: 'tkt-fu-101',
        senderId: 'usr-admin-01',
        senderName: 'Rina Kusuma',
        senderRole: 'Admin Inbound',
        message:
          'Terima kasih infonya Pak Budi. Kami sudah hubungi PIC PT Sumber Makmur Jaya dan melampirkan salinan surat jalan pembanding.',
        attachments: [
          {
            id: 'att-101-2',
            mediaObjectId: 'media-sj-001',
            fileName: 'SJ-SMJ-20261129-001.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 342180,
          },
        ],
        createdAt: '2026-11-29T08:58:00Z',
      },
      {
        id: 'dmsg-101-3',
        ticketId: 'tkt-fu-101',
        senderId: 'usr-qc-01',
        senderName: 'Budi Santoso',
        senderRole: 'QC Inbound',
        message:
          'Siap, kami tunggu konfirmasi berita acara selisih sebelum unit masuk ke rak penyimpanan utama.',
        attachments: [],
        createdAt: '2026-11-29T09:10:00Z',
      },
    ],
  },
  {
    id: 'tkt-fu-103',
    ticketNumber: 'FU-20261129-003',
    scheduleId: 'sch-2026-004',
    nomorPo: 'PO-OXY-20261129-004',
    nomorIn: 'IN-BKS-20261129-017',
    namaSupplier: 'PT Prima Distribusi Utama',
    noPolisi: 'B 9034 TCD',
    category: 'Verifikasi Serial Number',
    status: 'done_feedback',
    createdByName: 'Dimas Pratama',
    createdAt: '2026-11-29T10:15:00Z',
    closedByName: 'Rina Kusuma',
    closedAt: '2026-11-29T12:20:00Z',
    closedNote: 'Daftar serial sudah sesuai dan diverifikasi QC.',
    messages: [
      {
        id: 'dmsg-103-1',
        ticketId: 'tkt-fu-103',
        senderId: 'usr-admin-02',
        senderName: 'Dimas Pratama',
        senderRole: 'Admin Inbound',
        message:
          'Daftar serial number pada lampiran awal kurang 5 baris terakhir untuk SKU-OXY-4025. Mohon kirim revisinya.',
        attachments: [],
        createdAt: '2026-11-29T10:15:00Z',
      },
      {
        id: 'dmsg-103-2',
        ticketId: 'tkt-fu-103',
        senderId: 'usr-bd-01',
        senderName: 'Siti Rahma',
        senderRole: 'BD Partnership',
        message:
          'Berikut lampiran revisi lengkap serial number dari pemasok PT Prima Distribusi Utama.',
        attachments: [
          {
            id: 'att-103-1',
            mediaObjectId: 'media-fu-103-1',
            fileName: 'Revisi-Serial-PDU-20261129.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 214500,
          },
        ],
        createdAt: '2026-11-29T11:25:00Z',
      },
      {
        id: 'dmsg-103-3',
        ticketId: 'tkt-fu-103',
        senderId: 'usr-admin-01',
        senderName: 'Rina Kusuma',
        senderRole: 'Admin Inbound',
        message:
          'Revisi daftar serial sudah diverifikasi QC dan disetujui. Tiket ditutup dengan status Done Feedback.',
        attachments: [
          {
            id: 'att-103-2',
            mediaObjectId: 'media-fu-103-2',
            fileName: 'bukti-verifikasi-qc-serial.png',
            mimeType: 'image/png',
            sizeBytes: 428100,
          },
        ],
        createdAt: '2026-11-29T12:20:00Z',
        isSystemEvent: true,
      },
    ],
  },
  {
    id: 'tkt-fu-104',
    ticketNumber: 'FU-20261130-001',
    scheduleId: 'sch-2026-005',
    nomorPo: 'PO-OXY-20261130-001',
    nomorIn: 'IN-BKS-20261130-001',
    namaSupplier: 'PT Sentosa Pangan Abadi',
    noPolisi: 'B 9455 FGH',
    category: 'Konfirmasi Slot Dock',
    status: 'open',
    createdByName: 'Rina Kusuma',
    createdAt: '2026-11-30T08:55:00Z',
    closedByName: null,
    closedAt: null,
    closedNote: null,
    messages: [
      {
        id: 'dmsg-104-1',
        ticketId: 'tkt-fu-104',
        senderId: 'usr-admin-01',
        senderName: 'Rina Kusuma',
        senderRole: 'Admin Inbound',
        message:
          'Armada sudah tiba lebih awal 20 menit. Mohon info dari koordinator apakah Dock 3 sudah kosong.',
        attachments: [],
        createdAt: '2026-11-30T08:55:00Z',
      },
    ],
  },
  {
    id: 'tkt-fu-105',
    ticketNumber: 'FU-20261130-002',
    scheduleId: 'sch-2026-006',
    nomorPo: 'PO-OXY-20261130-002',
    nomorIn: 'IN-BKS-20261130-002',
    namaSupplier: 'UD Berkah Mandiri',
    noPolisi: 'F 8821 KLM',
    category: 'Kerusakan Kemasan',
    status: 'ticket_closed',
    createdByName: 'Budi Santoso',
    createdAt: '2026-11-30T13:55:00Z',
    closedByName: 'Dimas Pratama',
    closedAt: '2026-11-30T15:10:00Z',
    closedNote: 'Berita acara kerusakan kemasan sudah ditandatangani kedua pihak.',
    messages: [
      {
        id: 'dmsg-105-1',
        ticketId: 'tkt-fu-105',
        senderId: 'usr-qc-01',
        senderName: 'Budi Santoso',
        senderRole: 'QC Inbound',
        message:
          'Terdapat 2 kardus bracket tiang yang penyok di bagian sudut, namun isi unit galvanis utuh setelah dicek fisik.',
        attachments: [
          {
            id: 'att-105-1',
            mediaObjectId: 'media-fu-105-1',
            fileName: 'foto-kardus-penyok-ubm.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 276500,
          },
        ],
        createdAt: '2026-11-30T13:55:00Z',
      },
      {
        id: 'dmsg-105-2',
        ticketId: 'tkt-fu-105',
        senderId: 'usr-admin-02',
        senderName: 'Dimas Pratama',
        senderRole: 'Admin Inbound',
        message:
          'Berita acara kerusakan kemasan sudah ditandatangani pengirim dan penerima. Tiket ditutup.',
        attachments: [
          {
            id: 'att-105-2',
            mediaObjectId: 'media-fu-105-2',
            fileName: 'BA-Kerusakan-Kemasan-UBM.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 198200,
          },
        ],
        createdAt: '2026-11-30T15:10:00Z',
        isSystemEvent: true,
      },
    ],
  },
];
