/**
 * HOLIDAY CONTROLLER (HARI LIBUR NASIONAL INDONESIA)
 * Inbound Management System - Oxygen Commerce Warehouse Bekasi
 * 
 * Melayani data resmi Hari Libur Nasional Indonesia per tahun.
 * Berjalan langsung di Express backend dengan zero CORS issue.
 */

export const INDONESIAN_HOLIDAYS_BY_YEAR = {
  '2025': [
    { tanggal: '2025-01-01', keterangan: 'Tahun Baru 2025 Masehi', is_cuti: false },
    { tanggal: '2025-01-27', keterangan: 'Isra Mikraj Nabi Muhammad SAW', is_cuti: false },
    { tanggal: '2025-01-29', keterangan: 'Tahun Baru Imlek 2576 Kongzili', is_cuti: false },
    { tanggal: '2025-03-29', keterangan: 'Hari Suci Nyepi (Tahun Baru Saka 1947)', is_cuti: false },
    { tanggal: '2025-03-31', keterangan: 'Hari Raya Idul Fitri 1446 H', is_cuti: false },
    { tanggal: '2025-04-01', keterangan: 'Hari Raya Idul Fitri 1446 H', is_cuti: false },
    { tanggal: '2025-04-18', keterangan: 'Wafat Yesus Kristus', is_cuti: false },
    { tanggal: '2025-04-20', keterangan: 'Kebangkitan Yesus Kristus (Paskah)', is_cuti: false },
    { tanggal: '2025-05-01', keterangan: 'Hari Buruh Internasional', is_cuti: false },
    { tanggal: '2025-05-12', keterangan: 'Hari Raya Waisak 2569 BE', is_cuti: false },
    { tanggal: '2025-05-29', keterangan: 'Kenaikan Yesus Kristus', is_cuti: false },
    { tanggal: '2025-06-01', keterangan: 'Hari Lahir Pancasila', is_cuti: false },
    { tanggal: '2025-06-07', keterangan: 'Hari Raya Idul Adha 1446 H', is_cuti: false },
    { tanggal: '2025-06-27', keterangan: 'Tahun Baru Islam 1447 H', is_cuti: false },
    { tanggal: '2025-08-17', keterangan: 'Proklamasi Kemerdekaan RI', is_cuti: false },
    { tanggal: '2025-09-05', keterangan: 'Maulid Nabi Muhammad SAW', is_cuti: false },
    { tanggal: '2025-12-25', keterangan: 'Kelahiran Yesus Kristus (Hari Raya Natal)', is_cuti: false }
  ],
  '2026': [
    { tanggal: '2026-01-01', keterangan: 'Tahun Baru 2026 Masehi', is_cuti: false },
    { tanggal: '2026-01-16', keterangan: 'Isra Mikraj Nabi Muhammad SAW', is_cuti: false },
    { tanggal: '2026-02-17', keterangan: 'Tahun Baru Imlek 2577 Kongzili', is_cuti: false },
    { tanggal: '2026-03-20', keterangan: 'Hari Raya Idul Fitri 1447 H', is_cuti: false },
    { tanggal: '2026-03-21', keterangan: 'Hari Raya Idul Fitri 1447 H', is_cuti: false },
    { tanggal: '2026-03-22', keterangan: 'Hari Suci Nyepi (Tahun Baru Saka 1948)', is_cuti: false },
    { tanggal: '2026-04-03', keterangan: 'Wafat Yesus Kristus', is_cuti: false },
    { tanggal: '2026-04-05', keterangan: 'Hari Kebangkitan Yesus Kristus (Paskah)', is_cuti: false },
    { tanggal: '2026-05-01', keterangan: 'Hari Buruh Internasional', is_cuti: false },
    { tanggal: '2026-05-14', keterangan: 'Kenaikan Yesus Kristus', is_cuti: false },
    { tanggal: '2026-05-27', keterangan: 'Hari Raya Idul Adha 1447 H', is_cuti: false },
    { tanggal: '2026-05-31', keterangan: 'Hari Raya Waisak 2570 BE', is_cuti: false },
    { tanggal: '2026-06-01', keterangan: 'Hari Lahir Pancasila', is_cuti: false },
    { tanggal: '2026-06-16', keterangan: 'Tahun Baru Islam 1448 H', is_cuti: false },
    { tanggal: '2026-08-17', keterangan: 'Hari Kemerdekaan RI Ke-81', is_cuti: false },
    { tanggal: '2026-08-25', keterangan: 'Maulid Nabi Muhammad SAW', is_cuti: false },
    { tanggal: '2026-12-25', keterangan: 'Hari Raya Natal', is_cuti: false }
  ],
  '2027': [
    { tanggal: '2027-01-01', keterangan: 'Tahun Baru 2027 Masehi', is_cuti: false },
    { tanggal: '2027-02-06', keterangan: 'Tahun Baru Imlek 2578 Kongzili', is_cuti: false },
    { tanggal: '2027-03-10', keterangan: 'Hari Raya Idul Fitri 1448 H', is_cuti: false },
    { tanggal: '2027-03-11', keterangan: 'Hari Raya Idul Fitri 1448 H', is_cuti: false },
    { tanggal: '2027-03-26', keterangan: 'Wafat Yesus Kristus', is_cuti: false },
    { tanggal: '2027-05-01', keterangan: 'Hari Buruh Internasional', is_cuti: false },
    { tanggal: '2027-05-17', keterangan: 'Hari Raya Idul Adha 1448 H', is_cuti: false },
    { tanggal: '2027-06-01', keterangan: 'Hari Lahir Pancasila', is_cuti: false },
    { tanggal: '2027-08-17', keterangan: 'Hari Kemerdekaan RI Ke-82', is_cuti: false },
    { tanggal: '2027-12-25', keterangan: 'Hari Raya Natal', is_cuti: false }
  ]
};

export function getHolidays(req, res) {
  const year = String(req.query.year || new Date().getFullYear());
  const list = INDONESIAN_HOLIDAYS_BY_YEAR[year] || [];
  return res.json({ success: true, year, data: list });
}
