/**
 * MODUL 6: EXPORT ENGINE (EXCEL .XLSX / CSV), PDF REPORT & KELOLA HAPUS DATA (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

function exportEscapeJsAttr(value) {
  if (typeof oxyEscapeJsAttr === 'function') return oxyEscapeJsAttr(value);
  return String(value == null ? '' : value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// ============================================================================
// 1. MODUL CUSTOM EXPORT DATA (EXCEL .XLSX & CSV) DENGAN REPORT TYPE SELECTION
// ============================================================================

const DEFAULT_EXPORT_COLUMNS = [
  { key: 'noAntrian',           label: 'No. Antrian',           category: 'Gate' },
  { key: 'tanggal',             label: 'Tanggal',               category: 'Gate' },
  { key: 'noPolisi',            label: 'No. Polisi',            category: 'Gate' },
  { key: 'tipeKendaraan',       label: 'Tipe Kendaraan',        category: 'Gate' },
  { key: 'namaSupplier',        label: 'Nama Supplier',         category: 'Gate' },
  { key: 'namaBrand',           label: 'Nama Brand',            category: 'Bongkar' },
  { key: 'namaDriver',          label: 'Nama Driver',           category: 'Gate' },
  { key: 'noHpDriver',          label: 'No. HP Driver',         category: 'Gate' },
  { key: 'status',              label: 'Status Gate',           category: 'Gate' },
  { key: 'waktuMasuk',          label: 'Waktu Gate-In',         category: 'Gate' },
  { key: 'securityMasuk',       label: 'Security Gate-In',      category: 'Gate' },
  { key: 'waktuKeluar',         label: 'Waktu Gate-Out',        category: 'Gate' },
  { key: 'securityKeluar',      label: 'Security Gate-Out',     category: 'Gate' },
  { key: 'catatan',             label: 'Catatan / Alasan Tolak',category: 'Gate' },
  { key: 'unloadingStatus',     label: 'Status Bongkar',        category: 'Bongkar' },
  { key: 'qcOfficer',           label: 'Petugas QC',            category: 'Bongkar' },
  { key: 'adminSjOfficer',      label: 'Petugas Admin',         category: 'Bongkar' },
  { key: 'totalPcs',            label: 'Total Pcs / Qty',       category: 'Bongkar' },
  { key: 'totalKoli',           label: 'Total Koli',            category: 'Bongkar' },
  { key: 'totalPalet',          label: 'Total Palet',           category: 'Bongkar' },
  { key: 'waktuStartUnloading', label: 'Waktu Start Bongkar',   category: 'Bongkar' },
  { key: 'waktuFinishUnloading',label: 'Waktu Finish Bongkar',  category: 'Bongkar' },
  { key: 'waktuUploadPdfSj',    label: 'Waktu Upload PDF SJ/PO/DO', category: 'Bongkar' },
  { key: 'statusPdfSjDo',       label: 'Status PDF SJ/PO/DO',   category: 'Bongkar' },
  { key: 'durasiAntrian',       label: 'Durasi SLA Antrian',    category: 'SLA' },
  { key: 'statusSlaAntrian',    label: 'Status SLA Antrian',    category: 'SLA' },
  { key: 'alasanLateAntrian',   label: 'Alasan Late Antrian',   category: 'SLA' },
  { key: 'durasiBongkar',       label: 'Durasi SLA Bongkar',    category: 'SLA' },
  { key: 'statusSlaBongkar',    label: 'Status SLA Bongkar',    category: 'SLA' },
  { key: 'alasanDelayBongkar',  label: 'Alasan Delay Bongkar',  category: 'SLA' },
  { key: 'durasiTurnaround',    label: 'Durasi Turnaround',     category: 'SLA' },
  { key: 'statusSlaTurnaround', label: 'Status SLA Turnaround', category: 'SLA' },
  { key: 'statusFuSeller',      label: 'Status FU Seller/BD',   category: 'FU' },
  { key: 'kolomFuSeller',       label: 'Kendala FU Seller/BD',  category: 'FU' },
  { key: 'catatanFuSeller',     label: 'Catatan FU Seller/BD',  category: 'FU' },
  { key: 'waktuFuSeller',       label: 'Waktu FU Seller/BD',    category: 'FU' },
  { key: 'waktuDoneFeedback',   label: 'Waktu Done Feedback',   category: 'FU' },
  { key: 'catatanDoneFeedback', label: 'Hasil Done Feedback',   category: 'FU' }
];

const BA_INBOUND_EXPORT_COLUMNS = [
  { key: 'noSj',                label: 'SJ Number',             category: 'Dokumen' },
  { key: 'namaSupplier',        label: 'Nama Supplier',         category: 'Identitas' },
  { key: 'tipeKunjungan',       label: 'Type Kunjungan',        category: 'Identitas' },
  { key: 'tanggal',             label: 'Tanggal Inbound',       category: 'Dokumen' },
  { key: 'namaDriver',          label: 'Nama Driver',           category: 'Armada' },
  { key: 'noPolisi',            label: 'Nopol Kendaraan',       category: 'Armada' },
  { key: 'sku',                 label: 'KODE BARANG (SKU)',     category: 'Barang' },
  { key: 'namaBarang',          label: 'Deskripsi / Nama Barang', category: 'Barang' },
  { key: 'varian',              label: 'Varian',                category: 'Barang' },
  { key: 'qtyPcs',              label: 'Qty [PCS]',             category: 'Barang' },
  { key: 'kondisiBarang',       label: 'Kondisi Barang',        category: 'Tolakan' },
  { key: 'kategoriTolakan',     label: 'Kategori Tolakan',      category: 'Tolakan' },
  { key: 'keterangan',          label: 'Keterangan Tolakan',    category: 'Tolakan' },
  { key: 'jumlahFoto',          label: 'Jumlah Foto',           category: 'Dokumen' },
  { key: 'picInbound',          label: 'PIC Inbound',           category: 'Petugas' },
  { key: 'leaderInbound',       label: 'Leader Inbound',        category: 'Petugas' }
];

const MASTER_SKU_EXPORT_COLUMNS = [
  { key: 'kodeSku',             label: 'Kode SKU',              category: 'Barang' },
  { key: 'skuDeskripsi',        label: 'SKU Deksripsi',         category: 'Barang' },
  { key: 'skuVarian',           label: 'SKU Varian',            category: 'Barang' },
  { key: 'status',              label: 'Status',                category: 'Status' },
  { key: 'grossWeightGr',       label: 'Gross Weight (gr)',     category: 'Dimensi' },
  { key: 'netWeightGr',         label: 'Net Weight (gr)',       category: 'Dimensi' },
  { key: 'lengthCm',            label: 'Length (cm)',           category: 'Dimensi' },
  { key: 'widthCm',             label: 'Width (cm)',            category: 'Dimensi' },
  { key: 'heightCm',            label: 'Height (cm)',           category: 'Dimensi' },
  { key: 'skuRules',            label: 'SKU Rules',             category: 'Rules' },
  { key: 'deskripsiRules',      label: 'Deskripsi Rules',       category: 'Rules' },
  { key: 'cbmM3',               label: 'CBM (m³)',              category: 'Dimensi' }
];

const SCHEDULE_INBOUND_EXPORT_COLUMNS = [
  { key: 'tanggalKedatangan',   label: 'Tanggal Kedatangan',    category: 'Jadwal' },
  { key: 'namaPtSupplier',      label: 'Nama PT Supplier',      category: 'Supplier' },
  { key: 'namaBrand',           label: 'Nama Brand',            category: 'Supplier' },
  { key: 'nomorAsn',            label: 'No. ASN / IN',          category: 'Dokumen' },
  { key: 'nomorPo',             label: 'No. PO',                category: 'Dokumen' },
  { key: 'qtyPcs',              label: 'Qty Pcs',               category: 'Barang' },
  { key: 'keterangan',          label: 'Keterangan',            category: 'Jadwal' },
  { key: 'warehouse',           label: 'Warehouse',             category: 'Identitas' },
  { key: 'createdBy',           label: 'PIC / Seller Penginput',category: 'Identitas' },
  { key: 'status',              label: 'Status',                category: 'Status' }
];

const REPORT_TYPE_CONFIGS = {
  DATA_INBOUND_ALL: {
    label: 'Data Inbound (Semua Kolom)',
    dataSource: 'INBOUND',
    columns: DEFAULT_EXPORT_COLUMNS,
    defaultKeys: DEFAULT_EXPORT_COLUMNS.map(c => c.key)
  },
  REPORT_ANTRIAN: {
    label: 'Report Antrian Kendaraan (Gate)',
    dataSource: 'INBOUND',
    columns: DEFAULT_EXPORT_COLUMNS.filter(c => c.category === 'Gate' || c.key === 'noAntrian'),
    defaultKeys: ['noAntrian', 'tanggal', 'noPolisi', 'tipeKendaraan', 'namaSupplier', 'namaDriver', 'noHpDriver', 'status', 'waktuMasuk', 'securityMasuk', 'waktuKeluar', 'securityKeluar', 'catatan']
  },
  REPORT_BONGKARAN: {
    label: 'Report Proses Bongkaran (QC & Admin)',
    dataSource: 'INBOUND',
    columns: DEFAULT_EXPORT_COLUMNS.filter(c => c.category === 'Bongkar' || ['noAntrian', 'tanggal', 'noPolisi', 'namaSupplier', 'kolomFuSeller', 'catatanFuSeller'].includes(c.key)),
    defaultKeys: ['noAntrian', 'tanggal', 'noPolisi', 'namaSupplier', 'namaBrand', 'totalPcs', 'totalKoli', 'totalPalet', 'unloadingStatus', 'qcOfficer', 'adminSjOfficer', 'waktuStartUnloading', 'waktuFinishUnloading', 'kolomFuSeller', 'catatanFuSeller']
  },
  REPORT_SLA: {
    label: 'Report Kinerja SLA Gudang',
    dataSource: 'INBOUND',
    columns: DEFAULT_EXPORT_COLUMNS.filter(c => c.category === 'SLA' || ['noAntrian', 'tanggal', 'noPolisi', 'namaSupplier', 'waktuMasuk', 'waktuStartUnloading', 'waktuFinishUnloading', 'waktuKeluar', 'statusFuSeller'].includes(c.key)),
    defaultKeys: ['noAntrian', 'tanggal', 'noPolisi', 'namaSupplier', 'waktuMasuk', 'waktuStartUnloading', 'durasiAntrian', 'statusSlaAntrian', 'alasanLateAntrian', 'waktuFinishUnloading', 'durasiBongkar', 'statusSlaBongkar', 'alasanDelayBongkar', 'waktuKeluar', 'durasiTurnaround', 'statusSlaTurnaround', 'statusFuSeller']
  },
  DATA_BA_INBOUND: {
    label: 'Data BA Inbound (Rekap Dokumen & SKU)',
    dataSource: 'BA',
    columns: BA_INBOUND_EXPORT_COLUMNS,
    defaultKeys: BA_INBOUND_EXPORT_COLUMNS.map(c => c.key)
  },
  MASTER_SKU: {
    label: 'Master SKU Gudang (DB 8 - Warehouse Setup)',
    dataSource: 'MASTER_SKU',
    columns: MASTER_SKU_EXPORT_COLUMNS,
    defaultKeys: MASTER_SKU_EXPORT_COLUMNS.map(c => c.key)
  },
  SCHEDULE_INBOUND: {
    label: 'Schedule Inbound (DB 9 - Jadwal Kedatangan)',
    dataSource: 'SCHEDULE',
    columns: SCHEDULE_INBOUND_EXPORT_COLUMNS,
    defaultKeys: SCHEDULE_INBOUND_EXPORT_COLUMNS.map(c => c.key)
  }
};

const BUILTIN_EXPORT_PRESETS = {
  'Lengkap (Semua Kolom)': DEFAULT_EXPORT_COLUMNS.map(c => c.key),
  'Operasional Gate & Security': ['noAntrian', 'tanggal', 'noPolisi', 'tipeKendaraan', 'namaSupplier', 'namaDriver', 'noHpDriver', 'status', 'waktuMasuk', 'securityMasuk', 'waktuKeluar', 'securityKeluar', 'durasiTurnaround', 'catatan'],
  'Proses Bongkar & QC Admin': ['noAntrian', 'tanggal', 'noPolisi', 'namaSupplier', 'namaBrand', 'totalPcs', 'totalKoli', 'totalPalet', 'unloadingStatus', 'qcOfficer', 'adminSjOfficer', 'waktuStartUnloading', 'waktuFinishUnloading', 'kolomFuSeller', 'catatanFuSeller'],
  'Laporan Kinerja SLA Gudang': ['noAntrian', 'tanggal', 'noPolisi', 'namaSupplier', 'waktuMasuk', 'waktuStartUnloading', 'durasiAntrian', 'statusSlaAntrian', 'alasanLateAntrian', 'waktuFinishUnloading', 'durasiBongkar', 'statusSlaBongkar', 'alasanDelayBongkar', 'waktuKeluar', 'durasiTurnaround', 'statusSlaTurnaround', 'statusFuSeller']
};

let customExportPresets = {};

function loadExportPresets() {
  try {
    customExportPresets = JSON.parse(localStorage.getItem(EXPORT_PRESETS_STORAGE_KEY) || '{}');
  } catch (e) {
    customExportPresets = {};
  }
}

function saveExportPresetsToStorage() {
  localStorage.setItem(EXPORT_PRESETS_STORAGE_KEY, JSON.stringify(customExportPresets));
}

function initExportCsvView() {
  loadExportPresets();

  const today = getTodayDateStr();
  const startEl = getEl('exportStartDate');
  const endEl = getEl('exportEndDate');
  if (startEl && !startEl.value) startEl.value = today;
  if (endEl && !endEl.value) endEl.value = today;

  handleExportReportTypeChange();
  handleExportScopeChange();
}

function openExportModal() {
  if (typeof switchTab === 'function') switchTab('exportcsv');
  else initExportCsvView();
}

function closeExportModal() {
  if (typeof switchTab === 'function') switchTab('home');
}

function updateExportButtonLabel() {
  const labelEl = getEl('btnExecuteExportLabel');
  if (!labelEl) return;
  const reportType = getEl('exportReportType') ? getEl('exportReportType').value : 'DATA_INBOUND_ALL';
  const format = getEl('exportFileFormat') ? getEl('exportFileFormat').value : 'XLSX';
  const ext = format === 'XLSX' ? 'Excel .xlsx' : 'CSV UTF-8';

  if (reportType === 'DATA_BA_INBOUND') {
    labelEl.textContent = `Unduh Rekap BA Inbound (${ext})`;
  } else if (reportType === 'MASTER_SKU') {
    labelEl.textContent = `Unduh Data Master SKU (${ext})`;
  } else if (reportType === 'SCHEDULE_INBOUND') {
    labelEl.textContent = `Unduh Data Schedule Inbound (${ext})`;
  } else if (reportType === 'REPORT_ANTRIAN') {
    labelEl.textContent = `Unduh Report Antrian Kendaraan (${ext})`;
  } else if (reportType === 'REPORT_BONGKARAN') {
    labelEl.textContent = `Unduh Report Progress Bongkaran (${ext})`;
  } else if (reportType === 'REPORT_SLA') {
    labelEl.textContent = `Unduh Report Kinerja SLA (${ext})`;
  } else {
    labelEl.textContent = `Unduh Data Inbound (${ext})`;
  }
}

function handleExportReportTypeChange() {
  const reportType = getEl('exportReportType') ? getEl('exportReportType').value : 'DATA_INBOUND_ALL';
  const statusWrap = getEl('wrapExportStatusFilter');
  const hideStatus = ['DATA_BA_INBOUND', 'MASTER_SKU', 'SCHEDULE_INBOUND'].includes(reportType);

  if (statusWrap) {
    statusWrap.classList.toggle('hidden', hideStatus);
  }

  renderExportColumnsChecklist();
  updateExportPreviewCount();
  updateExportButtonLabel();
}

function handleExportScopeChange() {
  const scopeEl = getEl('exportScopeMode');
  const rangeWrap = getEl('exportDateRangeWrap');
  if (!scopeEl) return;
  if (rangeWrap) rangeWrap.classList.toggle('hidden', scopeEl.value !== 'DATE_RANGE');
  updateExportPreviewCount();
}

function getFilteredRecordsForExport() {
  const scope = getEl('exportScopeMode') ? getEl('exportScopeMode').value : 'MONITOR_FILTER';
  const statusFilter = getEl('exportStatusFilter') ? getEl('exportStatusFilter').value : 'ALL';
  const today = getTodayDateStr();
  const startDate = getEl('exportStartDate') ? getEl('exportStartDate').value : '';
  const endDate = getEl('exportEndDate') ? getEl('exportEndDate').value : '';

  let baseList = [];
  if (scope === 'MONITOR_FILTER' && typeof getFilteredRecordsForTable === 'function') {
    baseList = getFilteredRecordsForTable();
  } else if (scope === 'TODAY_ACTIVE') {
    baseList = allRecords.filter(r => r.tanggal === today || r.status === 'Masuk');
  } else if (scope === 'TODAY_ONLY') {
    baseList = allRecords.filter(r => r.tanggal === today);
  } else if (scope === 'DATE_RANGE') {
    baseList = allRecords.filter(r => {
      if (startDate && r.tanggal < startDate) return false;
      if (endDate && r.tanggal > endDate) return false;
      return true;
    });
  } else {
    baseList = allRecords.slice();
  }

  if (statusFilter !== 'ALL') {
    baseList = baseList.filter(r => r.status === statusFilter);
  }
  return baseList;
}

function getFilteredBaLinesForExport() {
  const scope = getEl('exportScopeMode') ? getEl('exportScopeMode').value : 'MONITOR_FILTER';
  const today = getTodayDateStr();
  const startDate = getEl('exportStartDate') ? getEl('exportStartDate').value : '';
  const endDate = getEl('exportEndDate') ? getEl('exportEndDate').value : '';

  const docs = (Array.isArray(baInboundDocuments) ? baInboundDocuments : []).filter(d => {
    if (!d) return false;
    if (scope === 'TODAY_ONLY') {
      return d.tanggal === today;
    } else if (scope === 'DATE_RANGE') {
      if (startDate && d.tanggal < startDate) return false;
      if (endDate && d.tanggal > endDate) return false;
      return true;
    }
    return true;
  });

  const lines = [];
  docs.forEach(d => {
    const driverStr = (d.armada || []).map(v => v.namaDriver).filter(Boolean).join(', ') || '-';
    const plateStr = (d.armada || []).map(v => v.noPolisi).filter(Boolean).join(', ') || '-';
    const picStr = Array.isArray(d.picInbound) ? d.picInbound.join(', ') : (d.picInbound || '-');

    (d.lines || []).forEach(l => {
      lines.push({
        noSj: l.noSj || '-',
        namaSupplier: d.namaSupplier || '-',
        tipeKunjungan: d.tipeKunjungan || '-',
        tanggal: d.tanggal || '-',
        namaDriver: driverStr,
        noPolisi: plateStr,
        sku: l.sku || '-',
        namaBarang: l.namaBarang || '-',
        varian: l.varian || '-',
        qtyPcs: l.qtyPcs || 0,
        kondisiBarang: l.kondisiBarang || '-',
        kategoriTolakan: l.kategoriTolakan || '-',
        keterangan: l.keterangan || '-',
        jumlahFoto: (typeof getBaLinePhotos === 'function' ? getBaLinePhotos(l).length : 0),
        picInbound: picStr,
        leaderInbound: d.leaderInbound || '-'
      });
    });
  });

  return lines;
}

function updateExportPreviewCount() {
  const reportType = getEl('exportReportType') ? getEl('exportReportType').value : 'DATA_INBOUND_ALL';

  if (reportType === 'DATA_BA_INBOUND') {
    getFilteredBaLinesForExport();
  } else {
    getFilteredRecordsForExport();
  }
}

function populateExportPresetDropdown(selectedPresetName = 'Lengkap (Semua Kolom)') {
  const select = getEl('exportPresetSelect');
  if (!select) return;

  const builtinOptions = Object.keys(BUILTIN_EXPORT_PRESETS).map(name =>
    `<option value="BUILTIN:${name}">${name} (Default)</option>`
  ).join('');

  const customOptions = Object.keys(customExportPresets).map(name =>
    `<option value="CUSTOM:${name}">★ ${name} (Kustom)</option>`
  ).join('');

  select.innerHTML = builtinOptions + (customOptions ? `<optgroup label="Preset Tersimpan">${customOptions}</optgroup>` : '');

  const valToSet = selectedPresetName.startsWith('CUSTOM:') || selectedPresetName.startsWith('BUILTIN:')
    ? selectedPresetName
    : (customExportPresets[selectedPresetName] ? `CUSTOM:${selectedPresetName}` : `BUILTIN:${selectedPresetName}`);

  select.value = valToSet;
  const delBtn = getEl('btnDeleteCustomPreset');
  if (delBtn) delBtn.classList.toggle('hidden', !select.value.startsWith('CUSTOM:'));
}

function applySelectedExportPreset(val) {
  if (!val) return;
  const [type, name] = val.split(':');
  let colKeys = [];
  if (type === 'CUSTOM' && customExportPresets[name]) {
    colKeys = customExportPresets[name];
  } else if (BUILTIN_EXPORT_PRESETS[name]) {
    colKeys = BUILTIN_EXPORT_PRESETS[name];
  } else {
    colKeys = DEFAULT_EXPORT_COLUMNS.map(c => c.key);
  }

  const colSet = new Set(colKeys);
  const checkboxes = document.querySelectorAll('#exportColumnsChecklist input[type="checkbox"]');
  checkboxes.forEach(chk => {
    chk.checked = colSet.has(chk.value);
  });

  const delBtn = getEl('btnDeleteCustomPreset');
  if (delBtn) delBtn.classList.toggle('hidden', type !== 'CUSTOM');
}

function saveNewCustomExportPreset() {
  const input = getEl('newExportPresetName');
  if (!input) return;
  const name = input.value.trim();
  if (!name) {
    alert('Masukkan nama Preset kustom Anda terlebih dahulu!');
    return;
  }
  const checkedCols = Array.from(document.querySelectorAll('#exportColumnsChecklist input[type="checkbox"]:checked')).map(c => c.value);
  if (checkedCols.length === 0) {
    alert('Pilih minimal 1 kolom untuk disimpan dalam Preset!');
    return;
  }
  loadExportPresets();
  customExportPresets[name] = checkedCols;
  saveExportPresetsToStorage();
  input.value = '';
  populateExportPresetDropdown(`CUSTOM:${name}`);
  alert(`Preset kustom "${name}" berhasil disimpan!`);
}

async function deleteCurrentCustomExportPreset() {
  const select = getEl('exportPresetSelect');
  if (!select || !select.value.startsWith('CUSTOM:')) return;
  const name = select.value.replace('CUSTOM:', '');
  const ok = await showCustomConfirm({
    title: 'Hapus Preset Export',
    message: `Yakin ingin menghapus preset kustom "${name}"?`,
    confirmText: 'Ya, Hapus Preset',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!ok) return;
  loadExportPresets();
  delete customExportPresets[name];
  saveExportPresetsToStorage();
  populateExportPresetDropdown('Lengkap (Semua Kolom)');
  applySelectedExportPreset('BUILTIN:Lengkap (Semua Kolom)');
}

function toggleAllExportColumns(isChecked) {
  const checkboxes = document.querySelectorAll('#exportColumnsChecklist input[type="checkbox"]');
  checkboxes.forEach(chk => {
    chk.checked = isChecked;
  });
}

function renderExportColumnsChecklist() {
  const container = getEl('exportColumnsChecklist');
  if (!container) return;

  const reportType = getEl('exportReportType') ? getEl('exportReportType').value : 'DATA_INBOUND_ALL';
  const cfg = REPORT_TYPE_CONFIGS[reportType] || REPORT_TYPE_CONFIGS.DATA_INBOUND_ALL;
  const cols = cfg.columns;
  const defaultKeys = new Set(cfg.defaultKeys || cols.map(c => c.key));

  container.innerHTML = cols.map(col => `
    <label class="flex items-center gap-2.5 p-2.5 sm:p-2 rounded-xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-2xs active:bg-slate-50 cursor-pointer text-xs transition select-none">
      <input type="checkbox" value="${col.key}" ${defaultKeys.has(col.key) ? 'checked' : ''} class="w-4 h-4 shrink-0 accent-emerald-600 rounded cursor-pointer">
      <span class="font-medium text-slate-800 truncate leading-tight flex-1" title="${col.label}">${col.label}</span>
      <span class="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
        col.category === 'Gate' ? 'bg-blue-50 text-blue-700' :
        col.category === 'Bongkar' ? 'bg-amber-50 text-amber-700' :
        col.category === 'SLA' ? 'bg-rose-50 text-rose-700' :
        col.category === 'Barang' ? 'bg-teal-50 text-teal-700' :
        col.category === 'Tolakan' ? 'bg-rose-50 text-rose-700' :
        'bg-indigo-50 text-indigo-700'
      }">${col.category}</span>
    </label>
  `).join('');
}

function executeCustomExport() {
  const reportType = getEl('exportReportType') ? getEl('exportReportType').value : 'DATA_INBOUND_ALL';
  const format = getEl('exportFileFormat') ? getEl('exportFileFormat').value : 'XLSX';
  const selectedColKeys = Array.from(document.querySelectorAll('#exportColumnsChecklist input[type="checkbox"]:checked')).map(c => c.value);

  if (selectedColKeys.length === 0) {
    alert('Pilih minimal 1 kolom data yang ingin diekspor!');
    return;
  }

  if (reportType === 'DATA_BA_INBOUND') {
    const lines = getFilteredBaLinesForExport();
    if (lines.length === 0) {
      alert('Tidak ada data Berita Acara (BA) yang sesuai untuk diekspor!');
      return;
    }

    const colDefMap = new Map(BA_INBOUND_EXPORT_COLUMNS.map(c => [c.key, c.label]));
    const dataRows = lines.map(line => {
      const rowObj = {};
      selectedColKeys.forEach(k => {
        const colLabel = colDefMap.get(k) || k;
        rowObj[colLabel] = line[k] != null ? line[k] : '-';
      });
      return rowObj;
    });

    const filenameBase = `Rekap_Data_BA_Inbound_${getTodayDateStr()}`;

    if (format === 'XLSX' && typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.json_to_sheet(dataRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data_BA_Inbound');
      XLSX.writeFile(wb, `${filenameBase}.xlsx`);
    } else {
      const headers = Object.keys(dataRows[0]);
      const csvContent = '\uFEFF' + [
        headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
        ...dataRows.map(row => headers.map(h => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(','))
      ].join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 100);
    }

    closeExportModal();
    return;
  }

  if (reportType === 'MASTER_SKU') {
    const skuList = typeof getFilteredMasterSkuRecords === 'function'
      ? getFilteredMasterSkuRecords()
      : (Array.isArray(masterSkuRecords) ? masterSkuRecords : []);

    if (skuList.length === 0) {
      alert('Tidak ada data Master SKU yang sesuai untuk diekspor!');
      return;
    }

    const colDefMap = new Map(MASTER_SKU_EXPORT_COLUMNS.map(c => [c.key, c.label]));
    const dataRows = skuList.map(item => {
      const rowObj = {};
      selectedColKeys.forEach(k => {
        const colLabel = colDefMap.get(k) || k;
        rowObj[colLabel] = item[k] != null ? item[k] : '';
      });
      return rowObj;
    });

    const filenameBase = `Master_SKU_Oxygen_${getTodayDateStr()}`;
    if (format === 'XLSX' && typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.json_to_sheet(dataRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'SKU LIST');
      XLSX.writeFile(wb, `${filenameBase}.xlsx`);
    } else {
      const headers = Object.keys(dataRows[0]);
      const csvContent = '\uFEFF' + [
        headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
        ...dataRows.map(row => headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','))
      ].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 100);
    }

    if (typeof showCustomToast === 'function') {
      showCustomToast(`Berhasil mengekspor ${dataRows.length.toLocaleString('id-ID')} baris Master SKU!`, true);
    }
    return;
  }

  if (reportType === 'SCHEDULE_INBOUND') {
    const schedList = typeof getFilteredNextDayReportRecords === 'function' && scheduleReportDateMode !== 'TOMORROW'
      ? getFilteredNextDayReportRecords()
      : (Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []);

    if (schedList.length === 0) {
      alert('Tidak ada data Schedule Inbound untuk diekspor!');
      return;
    }

    const colDefMap = new Map(SCHEDULE_INBOUND_EXPORT_COLUMNS.map(c => [c.key, c.label]));
    const dataRows = schedList.map(item => {
      const rowObj = {};
      selectedColKeys.forEach(k => {
        const colLabel = colDefMap.get(k) || k;
        rowObj[colLabel] = item[k] != null ? item[k] : '-';
      });
      return rowObj;
    });

    const filenameBase = `Schedule_Inbound_WH_Bekasi_${getTodayDateStr()}`;
    if (format === 'XLSX' && typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.json_to_sheet(dataRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'JADWAL INBOUND');
      XLSX.writeFile(wb, `${filenameBase}.xlsx`);
    } else {
      const headers = Object.keys(dataRows[0]);
      const csvContent = '\uFEFF' + [
        headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
        ...dataRows.map(row => headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','))
      ].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 100);
    }

    if (typeof showCustomToast === 'function') {
      showCustomToast(`Berhasil mengekspor ${dataRows.length.toLocaleString('id-ID')} baris Schedule Inbound!`, true);
    }
    return;
  }

  // Handle Export Data Inbound
  const records = getFilteredRecordsForExport();
  if (records.length === 0) {
    alert('Tidak ada data yang sesuai untuk diekspor!');
    return;
  }

  const colDefMap = new Map(DEFAULT_EXPORT_COLUMNS.map(c => [c.key, c.label]));

  const dataRows = records.map(r => {
    const slaTurn = typeof calculateSlaStatus === 'function' ? calculateSlaStatus(r) : { durationText: '-', label: '-' };
    const slaAnt = typeof calculateSlaAntrianStatus === 'function' ? calculateSlaAntrianStatus(r) : { durationText: '-', label: '-' };
    const slaBng = typeof calculateSlaBongkarStatus === 'function' ? calculateSlaBongkarStatus(r) : { durationText: '-', label: '-' };
    const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');
    const effUnl = typeof getEffectiveUnloadingStatus === 'function' ? getEffectiveUnloadingStatus(r) : (r.unloadingStatus || '-');

    const rowObj = {};
    selectedColKeys.forEach(k => {
      const colLabel = colDefMap.get(k) || k;
      let val = '';
      switch (k) {
        case 'noAntrian': val = r.noAntrian || '-'; break;
        case 'tanggal': val = r.tanggal || '-'; break;
        case 'noPolisi': val = r.noPolisi || '-'; break;
        case 'tipeKendaraan': val = r.tipeKendaraan || '-'; break;
        case 'namaSupplier': val = suppSeq; break;
        case 'namaBrand': val = r.namaBrand || '-'; break;
        case 'namaDriver': val = r.namaDriver || '-'; break;
        case 'noHpDriver': val = r.noHpDriver || '-'; break;
        case 'status': val = r.status || '-'; break;
        case 'waktuMasuk': val = r.waktuMasuk || '-'; break;
        case 'securityMasuk': val = r.securityMasuk || '-'; break;
        case 'waktuKeluar': val = r.waktuKeluar || '-'; break;
        case 'securityKeluar': val = r.securityKeluar || '-'; break;
        case 'catatan': val = r.catatan || '-'; break;
        case 'unloadingStatus': val = effUnl; break;
        case 'qcOfficer': val = r.qcOfficer || '-'; break;
        case 'adminSjOfficer': val = r.adminSjOfficer || '-'; break;
        case 'totalPcs': val = r.totalPcs || '-'; break;
        case 'totalKoli': val = r.totalKoli || '-'; break;
        case 'totalPalet': val = r.totalPalet || '-'; break;
        case 'waktuStartUnloading': val = r.waktuStartUnloading || '-'; break;
        case 'waktuFinishUnloading': val = r.waktuFinishUnloading || '-'; break;
        case 'waktuUploadPdfSj': val = r.waktuUploadPdfSj || '-'; break;
        case 'statusPdfSjDo': val = (typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.hasPdfSjDo || r.pdfSjDoData || r.waktuUploadPdfSj)) ? 'Done PDF SJ/PO/DO' : 'Belum Upload PDF'; break;
        case 'durasiAntrian': val = slaAnt.durationText || '-'; break;
        case 'statusSlaAntrian': val = slaAnt.label || '-'; break;
        case 'alasanLateAntrian': val = r.alasanLateAntrian || '-'; break;
        case 'durasiBongkar': val = slaBng.durationText || '-'; break;
        case 'statusSlaBongkar': val = slaBng.label || '-'; break;
        case 'alasanDelayBongkar': val = r.alasanDelayBongkar || '-'; break;
        case 'durasiTurnaround': val = slaTurn.durationText || '-'; break;
        case 'statusSlaTurnaround': val = slaTurn.label || '-'; break;
        case 'statusFuSeller': val = r.statusFuSeller || '-'; break;
        case 'kolomFuSeller': val = r.kolomFuSeller || '-'; break;
        case 'catatanFuSeller': val = r.catatanFuSeller || '-'; break;
        case 'waktuFuSeller': val = r.waktuFuSeller || '-'; break;
        case 'waktuDoneFeedback': val = r.waktuDoneFeedback || '-'; break;
        case 'catatanDoneFeedback': val = r.catatanDoneFeedback || '-'; break;
        default: val = r[k] || '-'; break;
      }
      rowObj[colLabel] = val;
    });
    return rowObj;
  });

  const reportLabel = (REPORT_TYPE_CONFIGS[reportType] || {}).label || 'Inbound';
  const cleanLabel = reportLabel.replace(/[^a-zA-Z0-9]/g, '_');
  const filenameBase = `${cleanLabel}_Oxygen_${getTodayDateStr()}`;

  if (format === 'XLSX' && typeof XLSX !== 'undefined') {
    const ws = XLSX.utils.json_to_sheet(dataRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data_Laporan');
    XLSX.writeFile(wb, `${filenameBase}.xlsx`);
  } else {
    // CSV Output dengan UTF-8 BOM
    const headers = Object.keys(dataRows[0]);
    const csvContent = '\uFEFF' + [
      headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...dataRows.map(row => headers.map(h => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(','))
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenameBase}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }

  closeExportModal();
}

// ============================================================================
// 2. MODUL EXPORT PDF REPORT (PROSES BONGKAR & BA INBOUND DB 6 - v1.5.1)
// ============================================================================
let activePdfModalTabMode = 'UNLOADING'; // 'UNLOADING' | 'PDF_SJ_DO' | 'BA_INBOUND'

function switchPdfModalTabMode(mode = 'UNLOADING') {
  if (mode === 'BA_INBOUND') {
    activePdfModalTabMode = 'BA_INBOUND';
  } else if (mode === 'PDF_SJ_DO') {
    activePdfModalTabMode = 'PDF_SJ_DO';
  } else {
    activePdfModalTabMode = 'UNLOADING';
  }
  const isBa = activePdfModalTabMode === 'BA_INBOUND';
  const isPdfSj = activePdfModalTabMode === 'PDF_SJ_DO';
  const tabUnl = getEl('btnPdfTabUnloading');
  const tabBa = getEl('btnPdfTabBaInbound');
  const wrapUnl = getEl('pdfModalUnloadingSection');
  const wrapBa = getEl('pdfModalBaInboundSection');
  const ctrlUnl = getEl('pdfFilterUnloadingControls');
  const ctrlBa = getEl('pdfFilterBaControls');
  const catEl = getEl('pdfModalDocumentCategory');

  if (catEl) catEl.value = activePdfModalTabMode;
  if (ctrlUnl) ctrlUnl.classList.toggle('hidden', isBa);
  if (ctrlBa) ctrlBa.classList.toggle('hidden', !isBa);

  const readyFilterEl = getEl('pdfModalReadyFilter');
  if (readyFilterEl && !isBa) {
    const prevReadyVal = readyFilterEl.value || 'ALL';
    if (isPdfSj) {
      readyFilterEl.innerHTML = `
        <option value="ALL">Semua Armada</option>
        <option value="READY_ONLY">Sudah Upload PDF SJ/PO/DO</option>
        <option value="NOT_READY">Belum Upload PDF SJ/PO/DO</option>
      `;
    } else {
      readyFilterEl.innerHTML = `
        <option value="ALL">Semua Progres</option>
        <option value="READY_ONLY">Siap Export (Finish QC)</option>
        <option value="NOT_READY">Belum Selesai</option>
      `;
    }
    readyFilterEl.value = ['ALL', 'READY_ONLY', 'NOT_READY'].includes(prevReadyVal) ? prevReadyVal : 'ALL';
  }

  // Sync date range visibility
  const modeUnl = getEl('pdfModalDateMode') ? getEl('pdfModalDateMode').value : '';
  const rangeUnl = getEl('pdfModalDateRangeWrap');
  if (rangeUnl) rangeUnl.classList.toggle('hidden', isBa || modeUnl !== 'DATE_RANGE');

  const modeBa = getEl('pdfBaDateMode') ? getEl('pdfBaDateMode').value : '';
  const rangeBa = getEl('pdfBaDateRangeWrap');
  if (rangeBa) rangeBa.classList.toggle('hidden', !isBa || modeBa !== 'DATE_RANGE');

  if (tabUnl) {
    tabUnl.className = !isBa
      ? 'px-4 py-2 rounded-xl text-xs font-extrabold bg-[#1d236e] text-white shadow-xs transition flex items-center gap-2 cursor-pointer'
      : 'px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition flex items-center gap-2 cursor-pointer';
  }
  if (tabBa) {
    tabBa.className = isBa
      ? 'px-4 py-2 rounded-xl text-xs font-extrabold bg-teal-700 text-white shadow-xs transition flex items-center gap-2 cursor-pointer'
      : 'px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition flex items-center gap-2 cursor-pointer';
  }
  if (wrapUnl) wrapUnl.classList.toggle('hidden', isBa);
  if (wrapBa) wrapBa.classList.toggle('hidden', !isBa);

  const selEl = getEl('pdfReportTypeSelect');
  if (selEl) selEl.value = activePdfModalTabMode;

  if (isBa) {
    populatePdfModalBaFilters();
    renderExportPdfBaInboundTable();
  } else {
    renderExportPdfReportTable();
  }
}

function initExportPdfView(defaultTab = 'UNLOADING') {
  const today = getTodayDateStr();

  // Unloading Date Mode & Custom Date
  const modeEl = getEl('pdfModalDateMode');
  if (modeEl && !modeEl.value) modeEl.value = 'ALL_DATES';
  const customEl = getEl('pdfModalCustomDate');
  if (customEl) {
    if (!customEl.value) customEl.value = today;
    if (modeEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  }
  const rangeWrap = getEl('pdfModalDateRangeWrap');
  if (rangeWrap && modeEl) {
    rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  }

  // BA Inbound Date Mode & Custom Date
  const baModeEl = getEl('pdfBaDateMode');
  if (baModeEl && !baModeEl.value) baModeEl.value = 'ALL_DATES';
  const baCustomEl = getEl('pdfBaCustomDate');
  if (baCustomEl) {
    if (!baCustomEl.value) baCustomEl.value = today;
    if (baModeEl) baCustomEl.classList.toggle('hidden', baModeEl.value !== 'CUSTOM_DATE');
  }
  const baRangeWrap = getEl('pdfBaDateRangeWrap');
  if (baRangeWrap && baModeEl) {
    baRangeWrap.classList.toggle('hidden', baModeEl.value !== 'DATE_RANGE');
  }

  switchPdfModalTabMode(defaultTab);
}

function openExportPdfReportModal(defaultTab = 'UNLOADING') {
  if (typeof switchTab === 'function') {
    switchTab('exportpdf');
    if (defaultTab && typeof switchPdfModalTabMode === 'function') switchPdfModalTabMode(defaultTab);
  } else {
    initExportPdfView(defaultTab);
  }
}

function closeExportPdfReportModal() {
  if (typeof switchTab === 'function') switchTab('home');
}

function handlePdfModalDateModeChange() {
  const modeEl = getEl('pdfModalDateMode');
  const customEl = getEl('pdfModalCustomDate');
  const rangeWrap = getEl('pdfModalDateRangeWrap');
  if (!modeEl) return;
  if (customEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  if (rangeWrap) rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  renderExportPdfReportTable();
}

function handlePdfBaDateModeChange() {
  const modeEl = getEl('pdfBaDateMode');
  const customEl = getEl('pdfBaCustomDate');
  const rangeWrap = getEl('pdfBaDateRangeWrap');
  if (!modeEl) return;
  if (customEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  if (rangeWrap) rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  renderExportPdfBaInboundTable();
}

function renderExportPdfReportTable() {
  const tbody = getEl('exportPdfReportTableBody');
  if (!tbody) return;

  const isPdfSjMode = activePdfModalTabMode === 'PDF_SJ_DO';
  const mode = getEl('pdfModalDateMode') ? getEl('pdfModalDateMode').value : 'ALL_DATES';
  const customDate = getEl('pdfModalCustomDate') ? getEl('pdfModalCustomDate').value : getTodayDateStr();
  const startDate = getEl('pdfModalStartDate') ? getEl('pdfModalStartDate').value : '';
  const endDate = getEl('pdfModalEndDate') ? getEl('pdfModalEndDate').value : '';
  const readyFilter = getEl('pdfModalReadyFilter') ? getEl('pdfModalReadyFilter').value : 'ALL';
  const q = (getEl('pdfModalSearchInput') ? getEl('pdfModalSearchInput').value : '').trim().toLowerCase();
  const today = getTodayDateStr();

  const list = allRecords.filter(r => {
    if (!r || r.status === 'Tolak') return false;
    if (mode === 'TODAY_AND_ACTIVE') {
      if (r.tanggal !== today && r.status !== 'Masuk') return false;
    } else if (mode === 'CUSTOM_DATE') {
      if (customDate && r.tanggal !== customDate) return false;
    } else if (mode === 'DATE_RANGE') {
      if (startDate && r.tanggal < startDate) return false;
      if (endDate && r.tanggal > endDate) return false;
    }

    if (isPdfSjMode) {
      const hasPdf = typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.hasPdfSjDo || r.pdfSjDoData || r.waktuUploadPdfSj);
      if (readyFilter === 'READY_ONLY' && !hasPdf) return false;
      if (readyFilter === 'NOT_READY' && hasPdf) return false;
    } else {
      const isFinishQc = typeof isRecordFinishUnloadingComplete === 'function' ? isRecordFinishUnloadingComplete(r) : false;
      if (readyFilter === 'READY_ONLY' && !isFinishQc) return false;
      if (readyFilter === 'NOT_READY' && isFinishQc) return false;
    }

    if (q) {
      const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : '';
      const haystack = [
        r.noAntrian, r.tanggal, r.noPolisi, r.tipeKendaraan,
        r.namaSupplier, suppSeq, r.namaBrand, r.namaDriver, r.qcOfficer, r.adminSjOfficer, r.pdfSjDoFileName
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    const dateA = String(a.tanggalInbound || a.tanggal || '');
    const dateB = String(b.tanggalInbound || b.tanggal || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });

  const exportPdfBadge = getEl('exportPdfBadge');
  if (exportPdfBadge) exportPdfBadge.textContent = `${list.length} Armada`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center py-10 text-slate-400 text-xs">
          <i class="fa-solid fa-file-pdf text-2xl mb-1.5 block text-slate-300"></i>
          ${isPdfSjMode ? 'Tidak ada data armada untuk kategori File PDF SJ / PO / DO sesuai filter.' : 'Tidak ada data armada yang memenuhi kriteria pencarian PDF.'}
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list.map(r => {
    const isFinishQc = typeof isRecordFinishUnloadingComplete === 'function' ? isRecordFinishUnloadingComplete(r) : false;
    const hasPdfSj = typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.hasPdfSjDo || r.pdfSjDoData || r.waktuUploadPdfSj);
    const effUnl = typeof getEffectiveUnloadingStatus === 'function' ? getEffectiveUnloadingStatus(r) : (r.unloadingStatus || '-');
    const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');
    const safeId = exportEscapeJsAttr(r.id || '');

    const statusColHtml = isPdfSjMode
      ? `
        <div class="space-y-1">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
            hasPdfSj ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
          }">
            <i class="fa-solid ${hasPdfSj ? 'fa-file-circle-check text-emerald-600' : 'fa-hourglass-half text-amber-600'}"></i>
            ${hasPdfSj ? 'Done SJ/PO/DO (PDF Tersedia)' : 'Belum Upload PDF SJ/PO/DO'}
          </span>
          ${hasPdfSj && r.pdfSjDoFileName ? `<div class="text-[9.5px] font-mono text-slate-500 truncate max-w-[180px]" title="${escapeHtml(r.pdfSjDoFileName)}">${escapeHtml(r.pdfSjDoFileName)}</div>` : ''}
        </div>
      `
      : `
        <div class="space-y-1">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold inline-block ${
            isFinishQc ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
          }">
            ${effUnl}
          </span>
          ${hasPdfSj ? `<div class="text-[9.5px] font-extrabold text-emerald-700 flex items-center gap-1"><i class="fa-solid fa-file-pdf text-rose-600"></i> PDF SJ/PO/DO Tersedia</div>` : ''}
        </div>
      `;

    const actionColHtml = isPdfSjMode
      ? (hasPdfSj
          ? `
            <button type="button" onclick="downloadRecordPdfSjDo('${safeId}')"
              class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1.5 rounded-xl text-xs transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer">
              <i class="fa-solid fa-file-pdf"></i> Export PDF SJ/PO/DO
            </button>
          `
          : `
            <span class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 font-bold text-[10.5px] inline-flex items-center gap-1 cursor-not-allowed">
              <i class="fa-solid fa-ban"></i> Belum Ada PDF
            </span>
          `)
      : `
        <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
          <button type="button" onclick="generateInboundPdfReport('${safeId}', '${exportEscapeJsAttr(r.noPolisi)}', '${exportEscapeJsAttr(r.noAntrian)}', '${exportEscapeJsAttr(r.tanggal)}')"
            class="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-3 py-1.5 rounded-xl text-xs transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer">
            <i class="fa-solid fa-file-pdf"></i> Download PDF
          </button>
          ${hasPdfSj ? `
            <button type="button" onclick="downloadRecordPdfSjDo('${safeId}')"
              class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-2.5 py-1.5 rounded-xl text-[11px] transition inline-flex items-center gap-1 shadow-2xs cursor-pointer"
              title="Export / Download File PDF SJ / PO / DO">
              <i class="fa-solid fa-file-arrow-down"></i> PDF SJ/PO/DO
            </button>
          ` : ''}
        </div>
      `;

    return `
      <tr class="hover:bg-indigo-50/25 transition align-middle">
        <td class="py-3 px-3 whitespace-nowrap">
          <span class="inline-block bg-[#1d236e] text-white font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-md shadow-2xs">#${r.noAntrian || '-'}</span>
          <div class="text-[11px] font-mono text-slate-500 mt-1">${typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(r.tanggal) : (r.tanggal || '-')}</div>
        </td>
        <td class="py-3 px-3 whitespace-nowrap">
          <div class="font-mono font-extrabold text-xs text-slate-800">${escapeHtml(r.noPolisi || '-')}</div>
          <span class="text-[10px] font-bold uppercase text-slate-500">${escapeHtml(r.tipeKendaraan || '-')}</span>
        </td>
        <td class="py-3 px-3 min-w-[200px]">
          <div class="font-extrabold text-xs text-slate-800 uppercase leading-snug">${suppSeq}</div>
          <div class="text-[10px] text-slate-500 mt-0.5">
            Brand: <strong>${escapeHtml(r.namaBrand || '-')}</strong> &bull; Driver: ${escapeHtml(r.namaDriver || '-')}
          </div>
        </td>
        <td class="py-3 px-3 text-center whitespace-nowrap">
          <span class="text-[10px] font-mono bg-slate-100 px-2 py-1 rounded">
            Pcs: <strong>${escapeHtml(r.totalPcs || '-')}</strong> &bull; Koli: <strong>${escapeHtml(r.totalKoli || '-')}</strong> &bull; Palet: <strong>${escapeHtml(r.totalPalet || '-')}</strong>
          </span>
        </td>
        <td class="py-3 px-3 whitespace-nowrap">
          ${statusColHtml}
        </td>
        <td class="py-3 px-3 text-right whitespace-nowrap">
          ${actionColHtml}
        </td>
      </tr>
    `;
  }).join('');
}

// Logo Resmi Oxygen Commerce resolusi tinggi (1024x321 px)
const OXYGEN_COMMERCE_OFFICIAL_LOGO_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABAAAAAFBCAYAAADpId3tAAAQAElEQVR4AeydCXwcZfnHn3c2KS0UkFtUEET+HG02aalcKhaB7KblFKm3ghzJJrWKioogRhFRQFAg2ZRTwAuqoBSaTbkqyqEW2mxaThXBA8p9tmmTnff/PG1T0jTHzOwc78z+9vO8mdmZ932e3/Odzc7OOzPvWIQXCIAACIAACIAACIAACIAACIAACIBA0gkQOgASv4mRIAiAAAiAAAiAAAiAAAiAAAiAAAgQOgDwIQABEAABEAABEAABEAABEAABEACBxBPgBHEFAEOAgQAIgAAIgAAIgAAIgAAIgAAIgECSCUhu6AAQCiggAAIgAAIgAAIgAAIgAAIgAAIgkFwCazNDB8BaDPgDAiAAAiAAAiAAAiAAAiAAAiAAAkklsC4vdACs44C/IAACIAACIAACIAACIAACIAACIJBMAuuzQgfAehCYgAAIgAAIgAAIgAAIgAAIgAAIgEASCQzkhA6AARKYggAIgAAIgAAIgAAIgAAIgAAIgEDyCGzICB0AG1BgBgRAAARAAARAAARAAARAAARAAASSRuDtfNAB8DYLzIEACIAACIAACIAACIAACIAACIBAsggMygYdAINgYBYEQAAEQAAEQAAEQAAEQAAEQAAEkkRgcC7oABhMA/MgAAIgAAIgAAIgAAIgAAIgAAIgkBwCG2WCDoCNcOANCIAACIAACIAACIAACIAACIAACCSFwMZ5oANgYx54BwIgAAIgAAIgAAIgAAIgAAIgAALJIDAkC3QADAGCtyAAAiAAAiAAAiAAAiAAAiAAAiCQBAJDc0AHwFAieA8CIAACIAACIAACIAACIAACIAAC8SewSQboANgECRaAAAiAAAiAAAiAAAiAAAiAAAiAQNwJbKofHQCbMsESEAABEAABEAABEAABEAABEAABEIg3gWHUowNgGChYBAIgAAIgAAIgAAIgAAIgAAIgAAJxJjCcdnQADEcFy0AABEAABEAABEAABEAABEAABEAgvgSGVY4OgGGxYCEIgAAIgAAIgAAIgAAIgAAIgAAIxJXA8LrRATA8FywFARAAARAAARAAARAAARAAARAAgXgSGEE1OgBGAIPFIAACIAACIAACIAACIAACIAACIBBHAiNpRgfASGSwHARAAARAAARAAARAAARAAARAAATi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';

let _oxyLeftLogoDataUrl = OXYGEN_COMMERCE_OFFICIAL_LOGO_DATA_URL;
function getOxygenHeaderLeftLogoDataUrl() {
  if (!_oxyLeftLogoDataUrl) {
    _oxyLeftLogoDataUrl = createOxygenHeaderLeftLogoDataUrl();
  }
  return _oxyLeftLogoDataUrl;
}

function createOxygenHeaderLeftLogoDataUrl() {
  return OXYGEN_COMMERCE_OFFICIAL_LOGO_DATA_URL;
}

// Helper membuat gambar Logo Busur Kanan Header (.oxygen-arc) resolusi tinggi
// Hasilnya di-cache karena gambar statis (lihat catatan pada logo kiri).
let _oxyArcLogoDataUrl;
function getOxygenHeaderRightArcDataUrl() {
  if (_oxyArcLogoDataUrl === undefined) {
    _oxyArcLogoDataUrl = createOxygenHeaderRightArcDataUrl();
  }
  return _oxyArcLogoDataUrl;
}

function createOxygenHeaderRightArcDataUrl() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 165;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0077d8';
    ctx.beginPath();
    const cx = 160;
    const cy = 6;
    const rOut = 148;
    const rIn = 84;
    ctx.arc(cx, cy, rOut, 0, Math.PI, false);
    ctx.arc(cx, cy, rIn, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();

    return canvas.toDataURL('image/png');
  } catch (e) {
    return null;
  }
}

// Helper menggambar Header PDF sesuai referensi (Logo Kiri Header + Judul Tengah + Logo Busur Kanan Header)
function drawOxygenHeaderBannerOnPdf(doc, outerX, topY, outerWidth, headerH, titleText = 'REPORT DATA INBOUND', isFramedReport = false) {
  if (!isFramedReport) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(1.1);
    doc.rect(outerX, topY, outerWidth, headerH, 'FD');
  }

  // 1. Logo OXYGEN COMMERCE di pojok kiri atas (menggunakan desain logo pada header kiri)
  const leftLogoUrl = getOxygenHeaderLeftLogoDataUrl();
  if (leftLogoUrl) {
    // Rasio logo resmi 1024x321 = 3.19003
    // Menggunakan tinggi dan lebar proporsional di dalam banner header (headerH ~54 pt)
    const logoH = Math.min(35, Math.max(26, headerH - 19));
    const logoW = Math.round((logoH * 3.19003) * 10) / 10;
    const logoY = topY + ((headerH - logoH) / 2);
    doc.addImage(leftLogoUrl, 'PNG', outerX + 12, logoY, logoW, logoH);
  } else {
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(70, 150, 216);
    doc.text('OXYGEN', outerX + 12, topY + 30);
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('C O M M E R C E', outerX + 68, topY + 41);
  }

  // 2. Judul Tengah "REPORT DATA INBOUND" dengan font Serif Bold & Garis Bawah tebal
  const centerX = outerX + (outerWidth / 2);
  const titleY = topY + (headerH / 2) + 4;
  doc.setFont('Times', 'bold');
  doc.setFontSize(16.5);
  doc.setTextColor(20, 24, 35);
  doc.text(titleText, centerX, titleY, { align: 'center' });

  const textW = doc.getTextWidth(titleText);
  doc.setDrawColor(20, 24, 35);
  doc.setLineWidth(1.5);
  doc.line(centerX - (textW / 2), titleY + 4, centerX + (textW / 2), titleY + 4);

  // 3. Logo Busur Biru Oxygen Commerce di pojok kanan atas (menggunakan .oxygen-arc pada header kanan)
  const rightArcUrl = getOxygenHeaderRightArcDataUrl();
  if (rightArcUrl) {
    doc.addImage(rightArcUrl, 'PNG', outerX + outerWidth - 82, topY + 9, 64, 33);
  }
}

// ============================================================================
// GENERATE INBOUND PDF REPORT (SAMA PERSIS DENGAN image_2863a624.png)
// ============================================================================
async function generateInboundPdfReport(recordId, noPolisi, noAntrian, tanggal) {
  let r = findRecordByIdRobust(recordId);
  if (!r && typeof findVehicleByMultiKey === 'function') {
    r = findVehicleByMultiKey(recordId, noPolisi, noAntrian, tanggal);
  }
  if (!r) {
    alert('Data armada tidak ditemukan!');
    return;
  }

  if (typeof ensureRecordPhotosLoaded === 'function') {
    r = await ensureRecordPhotosLoaded(r.id, { gate: true, unloading: true }) || r;
  }

  if (typeof window.jspdf === 'undefined' || !window.jspdf.jsPDF) {
    alert('Pustaka jsPDF sedang dimuat, silakan coba sesaat lagi.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('portrait', 'pt', 'a4');

  const pageWidth = doc.internal.pageSize.getWidth();   // 595.28 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89 pt

  // Bingkai utama dokumen (Outer Frame) membungkus seluruh konten termasuk Footer di bawah
  const outerX = 16;
  const outerTopY = 14;
  const outerW = pageWidth - (outerX * 2); // 563.28 pt
  const outerBottomY = pageHeight - 14;    // 827.89 pt
  const headerH = 54;
  const headerBottomY = outerTopY + headerH; // 68 pt
  const footerDividerY = 786;

  // Gambar latar & garis bingkai utama (hingga bawah melewati footer)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(1.2);
  doc.rect(outerX, outerTopY, outerW, outerBottomY - outerTopY, 'S');
  doc.line(outerX, headerBottomY, outerX + outerW, headerBottomY);

  // 1. HEADER (Logo Oxygen Commerce Kiri + REPORT DATA INBOUND Tengah + Busur Biru Kanan)
  drawOxygenHeaderBannerOnPdf(doc, outerX, outerTopY, outerW, headerH, 'REPORT DATA INBOUND', true);

  // Margin konten di dalam bingkai utama
  const innerX = 25;
  const contentWidth = pageWidth - (innerX * 2); // 545.28 pt
  const colGap = 12;
  const halfColW = (contentWidth - colGap) / 2;  // 266.64 pt

  // 2. BARIS INFORMASI GUDANG/ARMADA (KIRI) & TABEL TOTAL PCS / KOLI / PALET (KANAN)
  let y = headerBottomY + 14; // 82 pt
  const infoBoxH = 100;
  const leftBoxW = halfColW - 8;                 // ~258.64 pt
  const rightBoxX = innerX + halfColW + colGap;  // sejajar dengan kolom foto kanan
  const rightBoxW = halfColW;                    // ~266.64 pt

  // Kotak Kiri: Warehouse, Supplier, Brand, Plat, Driver, Phone/WA (Sudut Siku / Sharp Rect)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.85);
  doc.rect(innerX, y, leftBoxW, infoBoxH, 'FD');

  const suppDisplay = typeof getSupplierDisplayWithSequence === 'function'
    ? getSupplierDisplayWithSequence(r)
    : (r.namaSupplier || '-');
  const plateWithType = `${r.noPolisi || noPolisi || '-'}${r.tipeKendaraan ? ` (${r.tipeKendaraan})` : ''}`;

  const infoRows = [
    { label: 'Warehouse',       val: 'WH - BEKASI (Oxygen Commerce)', boldVal: false },
    { label: 'Supplier Name',   val: String(suppDisplay || '-'),      boldVal: true },
    { label: 'Brand Name',      val: String(r.namaBrand || '-'),      boldVal: false },
    { label: 'Plat Number',     val: plateWithType,                   boldVal: true },
    { label: 'Driver Name',     val: String(r.namaDriver || '-'),     boldVal: false },
    { label: 'Phone/WA Number', val: String(r.noHpDriver || '-'),     boldVal: false }
  ];

  infoRows.forEach((row, idx) => {
    const rowY = y + 15 + (idx * 15);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    doc.text(row.label, innerX + 7, rowY);
    doc.text(':', innerX + 86, rowY);

    doc.setFont('Helvetica', row.boldVal ? 'bold' : 'normal');
    doc.setTextColor(15, 23, 42);
    const maxValChars = 33;
    const cleanVal = row.val.length > maxValChars ? row.val.substring(0, maxValChars) + '...' : row.val;
    doc.text(cleanVal, innerX + 93, rowY);
  });

  // Kotak Kanan: Tabel 3 Kolom (Total pcs | Total Koli | Palet) (Sudut Siku / Sharp Rect)
  const tblHeaderH = 22;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(1.1);
  doc.rect(rightBoxX, y, rightBoxW, infoBoxH, 'FD');

  // Header abu-kebiruan tabel kanan (#c5d0dc)
  doc.setFillColor(197, 208, 220);
  doc.rect(rightBoxX, y, rightBoxW, tblHeaderH, 'FD');

  const colW = rightBoxW / 3;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(1.1);
  doc.line(rightBoxX + colW, y, rightBoxX + colW, y + infoBoxH);
  doc.line(rightBoxX + (colW * 2), y, rightBoxX + (colW * 2), y + infoBoxH);

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text('Total pcs', rightBoxX + (colW * 0.5), y + 14.5, { align: 'center' });
  doc.text('Total Koli', rightBoxX + (colW * 1.5), y + 14.5, { align: 'center' });
  doc.text('Palet', rightBoxX + (colW * 2.5), y + 14.5, { align: 'center' });

  // Nilai Angka Besar di Tengah Kolom (Tampilkan '-' bila kosong)
  const formatMetricVal = (v) => {
    if (v === undefined || v === null) return '-';
    const s = String(v).trim();
    return (s === '' || s === '-') ? '-' : s;
  };
  const valCenterY = y + tblHeaderH + ((infoBoxH - tblHeaderH) / 2) + 6;
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.setTextColor(15, 23, 42);
  doc.text(formatMetricVal(r.totalPcs), rightBoxX + (colW * 0.5), valCenterY, { align: 'center' });
  doc.text(formatMetricVal(r.totalKoli), rightBoxX + (colW * 1.5), valCenterY, { align: 'center' });
  doc.text(formatMetricVal(r.totalPalet), rightBoxX + (colW * 2.5), valCenterY, { align: 'center' });

  y += infoBoxH + 14; // 196 pt

  // 3. GRID 2x2 DOKUMENTASI FOTO DENGAN BINGKAI HIJAU SIKU & JUDUL RATA KIRI
  const rowGap = 18;
  const photoCardW = halfColW;
  const photoBoxH = 258;
  const titleOffsetH = 12;

  const stripWib = (ts) => String(ts || '-').replace(/\s*WIB$/i, '').trim() || '-';

  const photoSlots = [
    {
      title: 'Dokumentasi Start Unloading',
      img: r.fotoStartUnloading,
      caption: `Timestamp: ${stripWib(r.waktuStartUnloading)}`
    },
    {
      title: 'Dokumentasi Finish Unloading (Armada Kosong)',
      img: r.fotoFinishUnloading,
      caption: `Timestamp: ${stripWib(r.waktuFinishUnloading)}`
    },
    {
      title: 'Dokumentasi Barang / Total Koli / Palet',
      img: r.fotoBarangUnloading,
      caption: `Brand: ${r.namaBrand || '-'} | Koli: ${formatMetricVal(r.totalKoli)} | Palet: ${formatMetricVal(r.totalPalet)}`
    },
    {
      title: 'Dokumentasi Surat Jalan / PO / DO',
      img: r.fotoDokumenUnloading,
      caption: `QC: ${r.qcOfficer || '-'} | Admin: ${r.adminSjOfficer || '-'}`
    }
  ];

  photoSlots.forEach((slot, idx) => {
    const colIndex = idx % 2;
    const rowIndex = Math.floor(idx / 2);
    const px = innerX + (colIndex * (photoCardW + colGap));
    const py = y + (rowIndex * (photoBoxH + titleOffsetH + rowGap));

    // Judul di atas bingkai foto (Rata Kiri & Bold sesuai referensi image_2863a624.png)
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(slot.title, px, py + 8);

    const boxTopY = py + titleOffsetH;

    // Bingkai luar hijau siku (sharp rectangle) sesuai referensi image_2863a624.png
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(82, 168, 86);
    doc.setLineWidth(1.1);
    doc.rect(px, boxTopY, photoCardW, photoBoxH, 'FD');

    const pad = 5.5;
    const captionH = 18;
    const imgX = px + pad;
    const imgY = boxTopY + pad;
    const imgW = photoCardW - (pad * 2);
    const imgH = photoBoxH - pad - captionH - 2;

    if (slot.img && String(slot.img).startsWith('data:image')) {
      try {
        doc.addImage(slot.img, 'JPEG', imgX, imgY, imgW, imgH);
      } catch (err) {
        doc.setFillColor(241, 245, 249);
        doc.rect(imgX, imgY, imgW, imgH, 'F');
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text('Foto Tersedia (Format Tidak Didukung)', imgX + (imgW / 2), imgY + (imgH / 2), { align: 'center' });
      }
    } else {
      doc.setFillColor(248, 250, 252);
      doc.rect(imgX, imgY, imgW, imgH, 'F');
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text('Belum ada foto dokumentasi', imgX + (imgW / 2), imgY + (imgH / 2), { align: 'center' });
    }

    // Strip caption bawah rata kiri di dalam kotak hijau
    const capTopY = boxTopY + photoBoxH - captionH;
    doc.setFillColor(244, 248, 245);
    doc.rect(px + 1, capTopY, photoCardW - 2, captionH - 1, 'F');
    doc.setDrawColor(215, 228, 216);
    doc.setLineWidth(0.6);
    doc.line(px + 1, capTopY, px + photoCardW - 1, capTopY);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(51, 65, 85);
    const cleanCap = slot.caption.length > 62 ? slot.caption.substring(0, 62) + '...' : slot.caption;
    doc.text(cleanCap, px + 6, boxTopY + photoBoxH - 6);
  });

  // 4. GARIS PEMISAH & FOOTER BAWAH DI DALAM BORDER UTAMA (TANPA VERSI APLIKASI)
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.85);
  doc.line(innerX, footerDividerY, pageWidth - innerX, footerDividerY);

  const footerY = footerDividerY + 18;
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 35, 110);
  doc.text('Report Data Inbound', innerX, footerY);
  doc.text('Oxygen Commerce Warehouse Bekasi', pageWidth - innerX, footerY, { align: 'right' });

  // Format Nama File: "TANGGAL (22)-BULAN (10)_INBOUND - NAMA SUPPLIER_NAMA BRAND.pdf"
  const rawDate = String(r.tanggal || tanggal || getTodayDateStr()).trim();
  let dayStr = '01';
  let monthStr = '01';
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const parts = rawDate.split('-');
    monthStr = parts[1];
    dayStr = parts[2];
  } else if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(rawDate)) {
    const parts = rawDate.split(/[-/]/);
    dayStr = parts[0];
    monthStr = parts[1];
  } else {
    const now = new Date();
    dayStr = String(now.getDate()).padStart(2, '0');
    monthStr = String(now.getMonth() + 1).padStart(2, '0');
  }

  const sanitizeFilePart = (str, fallback) => {
    const s = String(str || '').trim();
    const val = (s && s !== '-') ? s : fallback;
    return val.replace(/[\\/:*?"<>|]+/g, '-').trim();
  };

  const supplierFilePart = sanitizeFilePart(suppDisplay || r.namaSupplier, 'TANPA SUPPLIER');
  const brandFilePart = sanitizeFilePart(r.namaBrand, 'TANPA BRAND');
  const pdfFileName = `${dayStr}-${monthStr}_INBOUND - ${supplierFilePart}_${brandFilePart}.pdf`;

  doc.save(pdfFileName);
}

// ============================================================================
// 3. SUB-MENU KELOLA & HAPUS DATA (SUPPORT SINGLE & BULK DELETE - v1.5.1)
// ============================================================================
function canCurrentUserDeleteInboundData() {
  if (!currentUser) return false;
  const roleLow = String(currentUser.role || '').trim().toLowerCase();
  if (roleLow === 'superuser') return true;
  const perm = getRolePermission(currentUser.role);
  return !!perm.canDeleteInboundData;
}

let selectedDeleteScheduleRecordIds = new Set();
let selectedDeletePdfRecordIds = new Set();

function initDeleteDataView(initialTab = 'queue') {
  if (selectedDeleteRecordIds) selectedDeleteRecordIds.clear();
  selectedDeleteBaRecordIds = new Set();
  selectedDeleteScheduleRecordIds = new Set();
  selectedDeletePdfRecordIds = new Set();
  const today = getTodayDateStr();

  // Tab 1: Queue Date Mode & Range
  const modeEl = getEl('deleteModalDateMode');
  if (modeEl && !modeEl.value) modeEl.value = 'TODAY_AND_ACTIVE';
  const customEl = getEl('deleteModalCustomDate');
  if (customEl) {
    if (!customEl.value) customEl.value = today;
    if (modeEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  }
  const rangeWrap = getEl('deleteModalDateRangeWrap');
  if (rangeWrap && modeEl) {
    rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  }

  // Tab 2: BA Inbound Date Mode & Range
  const baModeEl = getEl('deleteBaDateMode');
  if (baModeEl && !baModeEl.value) baModeEl.value = 'ALL_DATES';
  const baCustomEl = getEl('deleteBaCustomDate') || getEl('deleteBaModalCustomDate');
  if (baCustomEl) {
    if (!baCustomEl.value) baCustomEl.value = today;
    if (baModeEl) baCustomEl.classList.toggle('hidden', baModeEl.value !== 'CUSTOM_DATE');
  }
  const baRangeWrap = getEl('deleteBaDateRangeWrap');
  if (baRangeWrap && baModeEl) {
    baRangeWrap.classList.toggle('hidden', baModeEl.value !== 'DATE_RANGE');
  }

  // Tab 3: Schedule Inbound Date Mode & Range
  const schedModeEl = getEl('deleteScheduleDateMode');
  if (schedModeEl && !schedModeEl.value) schedModeEl.value = 'ALL_DATES';
  const schedCustomEl = getEl('deleteScheduleCustomDate');
  if (schedCustomEl) {
    if (!schedCustomEl.value) schedCustomEl.value = today;
    if (schedModeEl) schedCustomEl.classList.toggle('hidden', schedModeEl.value !== 'CUSTOM_DATE');
  }
  const schedRangeWrap = getEl('deleteScheduleDateRangeWrap');
  if (schedRangeWrap && schedModeEl) {
    schedRangeWrap.classList.toggle('hidden', schedModeEl.value !== 'DATE_RANGE');
  }

  // Tab 4: PDF Date Mode & Range
  const pdfModeEl = getEl('deletePdfDateMode');
  if (pdfModeEl && !pdfModeEl.value) pdfModeEl.value = 'ALL_DATES';
  const pdfCustomEl = getEl('deletePdfCustomDate');
  if (pdfCustomEl) {
    if (!pdfCustomEl.value) pdfCustomEl.value = today;
    if (pdfModeEl) pdfCustomEl.classList.toggle('hidden', pdfModeEl.value !== 'CUSTOM_DATE');
  }
  const pdfRangeWrap = getEl('deletePdfDateRangeWrap');
  if (pdfRangeWrap && pdfModeEl) {
    pdfRangeWrap.classList.toggle('hidden', pdfModeEl.value !== 'DATE_RANGE');
  }

  populateBaInboundFilterDropdowns('deleteBa');
  switchDeleteModalTab(initialTab || 'queue');
}

function openDeleteInboundDataModal(initialTab = 'queue') {
  if (typeof switchTab === 'function') {
    switchTab('deletedata');
    if (initialTab && typeof switchDeleteModalTab === 'function') switchDeleteModalTab(initialTab);
  } else {
    initDeleteDataView(initialTab);
  }
}

function closeDeleteInboundDataModal() {
  if (typeof switchTab === 'function') switchTab('home');
}

// ============================================================================
// 3B. SUB-MENU KELOLA & HAPUS DATA: TAB SWITCHER & RENDERING
// ============================================================================
function switchDeleteModalTab(tab) {
  const activeTab = tab || 'queue';
  const isQueue = activeTab === 'queue';
  const isBa = activeTab === 'ba';
  const isSchedule = activeTab === 'schedule';
  const isPdf = activeTab === 'pdf';

  const queuePanel = getEl('deleteModalTabQueuePanel');
  const baPanel = getEl('deleteModalTabBaPanel');
  const schedulePanel = getEl('deleteModalTabSchedulePanel');
  const pdfPanel = getEl('deleteModalTabPdfPanel');

  const btnQueue = getEl('deleteModalTabQueue');
  const btnBa = getEl('deleteModalTabBa');
  const ctrlQueue = getEl('deleteFilterQueueControls');
  const ctrlBa = getEl('deleteFilterBaControls');
  const ctrlSchedule = getEl('deleteFilterScheduleControls');
  const ctrlPdf = getEl('deleteFilterPdfControls');
  const catEl = getEl('deleteModalDataCategory');

  if (catEl) catEl.value = activeTab;
  if (ctrlQueue) ctrlQueue.classList.toggle('hidden', !isQueue);
  if (ctrlBa) ctrlBa.classList.toggle('hidden', !isBa);
  if (ctrlSchedule) ctrlSchedule.classList.toggle('hidden', !isSchedule);
  if (ctrlPdf) ctrlPdf.classList.toggle('hidden', !isPdf);

  // Sync date range visibility
  const modeQueue = getEl('deleteModalDateMode') ? getEl('deleteModalDateMode').value : '';
  const rangeQueue = getEl('deleteModalDateRangeWrap');
  if (rangeQueue) rangeQueue.classList.toggle('hidden', !isQueue || modeQueue !== 'DATE_RANGE');

  const modeBa = getEl('deleteBaDateMode') ? getEl('deleteBaDateMode').value : '';
  const rangeBa = getEl('deleteBaDateRangeWrap');
  if (rangeBa) rangeBa.classList.toggle('hidden', !isBa || modeBa !== 'DATE_RANGE');

  const modeSched = getEl('deleteScheduleDateMode') ? getEl('deleteScheduleDateMode').value : '';
  const rangeSched = getEl('deleteScheduleDateRangeWrap');
  if (rangeSched) rangeSched.classList.toggle('hidden', !isSchedule || modeSched !== 'DATE_RANGE');

  const modePdf = getEl('deletePdfDateMode') ? getEl('deletePdfDateMode').value : '';
  const rangePdf = getEl('deletePdfDateRangeWrap');
  if (rangePdf) rangePdf.classList.toggle('hidden', !isPdf || modePdf !== 'DATE_RANGE');

  if (queuePanel) {
    queuePanel.classList.toggle('hidden', !isQueue);
    queuePanel.classList.remove('flex');
  }
  if (baPanel) {
    baPanel.classList.toggle('hidden', !isBa);
    baPanel.classList.remove('flex');
  }
  if (schedulePanel) {
    schedulePanel.classList.toggle('hidden', !isSchedule);
    schedulePanel.classList.remove('flex');
  }
  if (pdfPanel) {
    pdfPanel.classList.toggle('hidden', !isPdf);
    pdfPanel.classList.remove('flex');
  }

  const activeCls = 'bg-[#1d236e] text-white shadow-2xs';
  const idleCls = 'text-slate-600 hover:bg-white hover:text-[#1d236e]';
  if (btnQueue) btnQueue.className = `px-3.5 py-2 rounded-lg text-xs font-extrabold transition whitespace-nowrap flex items-center gap-1.5 ${isQueue ? activeCls : idleCls}`;
  if (btnBa) btnBa.className = `px-3.5 py-2 rounded-lg text-xs font-extrabold transition whitespace-nowrap flex items-center gap-1.5 ${isBa ? activeCls : idleCls}`;

  if (isBa) {
    populateBaInboundFilterDropdowns('deleteBa');
    renderDeleteBaInboundTable();
  } else if (isSchedule) {
    renderDeleteScheduleInboundTable();
  } else if (isPdf) {
    renderDeletePdfTable();
  } else {
    renderDeleteInboundDataTable();
  }
}

function handleDeleteBaDateModeChange() {
  const modeEl = getEl('deleteBaDateMode');
  const customEl = getEl('deleteBaCustomDate') || getEl('deleteBaModalCustomDate');
  const rangeWrap = getEl('deleteBaDateRangeWrap');
  if (!modeEl) return;
  if (customEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  if (rangeWrap) rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  renderDeleteBaInboundTable();
}

function getFilteredBaDocumentsForDeleteModal() {
  const mode = getEl('deleteBaDateMode') ? getEl('deleteBaDateMode').value : 'ALL_DATES';
  const customDate = (getEl('deleteBaCustomDate') || getEl('deleteBaModalCustomDate')) ? (getEl('deleteBaCustomDate') || getEl('deleteBaModalCustomDate')).value : getTodayDateStr();
  const startDate = getEl('deleteBaFilterStartDate') ? getEl('deleteBaFilterStartDate').value : '';
  const endDate = getEl('deleteBaFilterEndDate') ? getEl('deleteBaFilterEndDate').value : '';
  const supplierVal = getEl('deleteBaFilterSupplier') ? getEl('deleteBaFilterSupplier').value : 'ALL';
  const q = (getEl('deleteBaModalSearchInput') ? getEl('deleteBaModalSearchInput').value : '').trim().toLowerCase();
  const today = getTodayDateStr();

  return (baInboundDocuments || []).filter(doc => {
    if (!doc) return false;

    // Date Mode filtering
    if (mode === 'TODAY') {
      if (doc.tanggal !== today) return false;
    } else if (mode === 'CUSTOM_DATE') {
      if (customDate && doc.tanggal !== customDate) return false;
    } else if (mode === 'DATE_RANGE') {
      if (startDate && doc.tanggal && doc.tanggal < startDate) return false;
      if (endDate && doc.tanggal && doc.tanggal > endDate) return false;
    }
    // ALL_DATES allows all

    // Supplier filter
    if (supplierVal && supplierVal !== 'ALL' && String(doc.namaSupplier || '').toUpperCase() !== supplierVal.toUpperCase()) return false;

    if (q) {
      const armadaText = (doc.armada || []).map(a => [a.nopol, a.noPolisi, a.noAntrian, a.namaDriver, a.driver, a.tipeKendaraan].join(' ')).join(' ');
      const linesText = (doc.lines || []).map(l => [l.noSj, l.sku, l.namaBarang, l.kategoriBarang, l.kategoriTolakan].join(' ')).join(' ');
      const haystack = [
        doc.id, doc.namaSupplier, doc.tanggal, doc.type, doc.tipeKunjungan, doc.picInbound, doc.leaderInbound, armadaText, linesText
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    const dateA = String(a.tanggalInbound || a.tanggal || '');
    const dateB = String(b.tanggalInbound || b.tanggal || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

function toggleSelectSingleDeleteBaRecord(baId, isChecked) {
  const cleanId = String(baId || '').trim();
  if (!cleanId) return;
  if (isChecked) selectedDeleteBaRecordIds.add(cleanId);
  else selectedDeleteBaRecordIds.delete(cleanId);
  updateBulkDeleteBaToolbarUI();
}

function toggleSelectAllDeleteBaRecords(isChecked) {
  getFilteredBaDocumentsForDeleteModal().forEach(doc => {
    const cleanId = String(doc.id || '').trim();
    if (!cleanId) return;
    if (isChecked) selectedDeleteBaRecordIds.add(cleanId);
    else selectedDeleteBaRecordIds.delete(cleanId);
  });
  renderDeleteBaInboundTable();
}

function updateBulkDeleteBaToolbarUI() {
  const count = selectedDeleteBaRecordIds ? selectedDeleteBaRecordIds.size : 0;
  const btn = getEl('btnExecuteBulkDeleteBa');
  if (btn) {
    btn.disabled = count === 0;
    btn.innerHTML = `<i class="fa-solid fa-trash-can"></i> Hapus Dokumen BA Terpilih (${count})`;
  }
}

function renderDeleteBaInboundTable() {
  const tbody = getEl('deleteBaInboundTableBody');
  if (!tbody) return;

  const docs = getFilteredBaDocumentsForDeleteModal();
  updateBulkDeleteBaToolbarUI();

  const baModalCountBadge = getEl('deleteBaModalCountBadge');
  if (baModalCountBadge) baModalCountBadge.textContent = `${docs.length} Dokumen BA`;

  const selectAllChk = getEl('selectAllDeleteBaRecordsChk');
  if (selectAllChk) {
    selectAllChk.checked = docs.length > 0 && docs.every(d => selectedDeleteBaRecordIds.has(String(d.id).trim()));
  }

  if (docs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-10 text-slate-400 text-xs">
          <i class="fa-solid fa-file-signature text-2xl mb-1.5 block text-slate-300"></i>
          Tidak ada dokumen BA Inbound yang ditemukan sesuai filter.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = docs.map(doc => {
    const docId = exportEscapeJsAttr(doc.id || '');
    const checked = selectedDeleteBaRecordIds.has(String(doc.id || '')) ? 'checked' : '';
    const armada = (doc.armada || []).map(a => {
      const nopol = a.nopol || a.noPolisi || '-';
      const antrian = a.noAntrian ? `#${a.noAntrian}` : '-';
      const driver = a.namaDriver || '-';
      return `${escapeHtml(nopol)} (Antrian ${escapeHtml(antrian)}, ${escapeHtml(driver)})`;
    }).join('<br>');
    const statusBadge = getBaStatusBarangBadge(doc);
    return `
      <tr class="hover:bg-rose-50/40 transition">
        <td class="py-2.5 px-2 text-center">
          <input type="checkbox" onchange="toggleSelectSingleDeleteBaRecord('${docId}', this.checked)" ${checked}
            class="w-4 h-4 accent-rose-600 rounded cursor-pointer">
        </td>
        <td class="py-2.5 px-2.5 font-mono text-[11px] font-bold text-slate-700 whitespace-nowrap">${escapeHtml(doc.tanggal || '-')}</td>
        <td class="py-2.5 px-2.5 font-extrabold text-slate-800">${escapeHtml(doc.namaSupplier || '-')}</td>
        <td class="py-2.5 px-2.5 text-[10px] text-slate-600">${armada || '<span class="text-slate-300">-</span>'}</td>
        <td class="py-2.5 px-2.5 text-[10px] text-slate-600">
          <div><strong class="text-slate-700">PIC:</strong> ${escapeHtml((doc.picInbound || []).join(', ') || '-')}</div>
          <div><strong class="text-slate-700">Leader:</strong> ${escapeHtml(doc.leaderInbound || '-')}</div>
        </td>
        <td class="py-2.5 px-2">${statusBadge}</td>
        <td class="py-2.5 px-2.5 text-right">
          <button type="button" onclick="handleDeleteSingleBaInboundRecord('${docId}')"
            class="bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] transition inline-flex items-center gap-1">
            <i class="fa-solid fa-trash-can"></i> Hapus
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

async function handleDeleteSingleBaInboundRecord(baId) {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Fitur hapus data BA hanya dapat diakses oleh Role Superuser (atau Role dengan izin)!');
    return;
  }
  const doc = (baInboundDocuments || []).find(d => String(d.id) === String(baId));
  if (!doc) return;
  const confirmed = await showCustomConfirm({
    title: 'Hapus Permanen Dokumen BA Inbound',
    message: `Yakin ingin MENGHAPUS dokumen BA Inbound "${doc.namaSupplier}" tanggal ${doc.tanggal} secara permanen dari Cloud Database (DB 6)?\nSeluruh detail SKU dan foto pada dokumen ini akan hilang.`,
    confirmText: 'Ya, Hapus Permanen',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;
  try {
    await deleteBaInboundRecordFromDB6(baId);
    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'DELETE_BA',
        title: 'Hapus Dokumen BA Inbound',
        message: `Dokumen BA "${doc.namaSupplier || '-'}" (${doc.tanggal || '-'}, ${doc.lines ? doc.lines.length : 0} SKU) berhasil dihapus permanen.`,
        icon: 'fa-trash-can',
        badgeClass: 'bg-rose-100 text-rose-800'
      });
    }
  } catch (err) {
    alert('Gagal menghapus dokumen BA: ' + (err.message || 'kesalahan jaringan'));
    return;
  }
  selectedDeleteBaRecordIds.delete(String(baId));
  renderDeleteBaInboundTable();
  showCustomToast('Dokumen BA Inbound berhasil dihapus permanen.', true);
}

async function handleExecuteBulkDeleteBaInboundClick() {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Fitur hapus data BA hanya dapat diakses oleh Role Superuser (atau Role dengan izin)!');
    return;
  }
  const ids = Array.from(selectedDeleteBaRecordIds || []);
  if (ids.length === 0) {
    alert('Pilih / centang minimal 1 dokumen BA yang ingin dihapus!');
    return;
  }
  const confirmed = await showCustomConfirm({
    title: 'Hapus Permanen Dokumen BA Terpilih',
    message: `Yakin ingin MENGHAPUS ${ids.length} DOKUMEN BA INBOUND terpilih secara permanen dari Cloud Database (DB 6)?\nSeluruh detail SKU dan foto pada dokumen-dokumen tersebut akan hilang.`,
    confirmText: 'Ya, Hapus Permanen',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  let failed = 0;
  for (const id of ids) {
    try {
      await deleteBaInboundRecordFromDB6(id);
    } catch (e) {
      failed++;
    }
  }
  selectedDeleteBaRecordIds = new Set();
  renderDeleteBaInboundTable();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_BA_BULK',
      title: 'Hapus Massal Dokumen BA',
      message: `${ids.length - failed} Dokumen BA Inbound berhasil dihapus permanen dari sistem.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }
  showCustomToast(
    failed === 0
      ? `${ids.length} dokumen BA Inbound berhasil dihapus permanen.`
      : `${ids.length - failed} dokumen berhasil dihapus, ${failed} gagal (coba ulang).`,
    failed === 0
  );
}

// ============================================================================
// 3C. SUB-MENU KELOLA & HAPUS DATA: TAB "DATA JADWAL INBOUND"
// ============================================================================
function handleDeleteScheduleDateModeChange() {
  const modeEl = getEl('deleteScheduleDateMode');
  const customEl = getEl('deleteScheduleCustomDate');
  const rangeWrap = getEl('deleteScheduleDateRangeWrap');
  if (!modeEl) return;
  if (customEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  if (rangeWrap) rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  renderDeleteScheduleInboundTable();
}

function getFilteredScheduleRecordsForDeleteModal() {
  const scheds = (typeof scheduleInboundRecords !== 'undefined' && Array.isArray(scheduleInboundRecords))
    ? scheduleInboundRecords
    : ((typeof window !== 'undefined' && Array.isArray(window.scheduleInboundRecords)) ? window.scheduleInboundRecords : []);

  const mode = getEl('deleteScheduleDateMode') ? getEl('deleteScheduleDateMode').value : 'ALL_DATES';
  const customDate = getEl('deleteScheduleCustomDate') ? getEl('deleteScheduleCustomDate').value : getTodayDateStr();
  const startDate = getEl('deleteScheduleStartDate') ? getEl('deleteScheduleStartDate').value : '';
  const endDate = getEl('deleteScheduleEndDate') ? getEl('deleteScheduleEndDate').value : '';
  const statusFilter = getEl('deleteScheduleFilterStatus') ? getEl('deleteScheduleFilterStatus').value : 'ALL';
  const q = (getEl('deleteScheduleModalSearchInput') ? getEl('deleteScheduleModalSearchInput').value : '').trim().toLowerCase();

  const today = getTodayDateStr();
  const tomorrow = typeof getTomorrowDateStr === 'function' ? getTomorrowDateStr(today) : '';

  return (scheds || []).filter(item => {
    if (!item) return false;
    const itemDate = String(item.tanggalKedatangan || '').trim();

    // Mode tanggal
    if (mode === 'TODAY') {
      if (itemDate !== today) return false;
    } else if (mode === 'TOMORROW') {
      if (itemDate !== tomorrow) return false;
    } else if (mode === 'CUSTOM_DATE') {
      if (customDate && itemDate !== customDate) return false;
    } else if (mode === 'DATE_RANGE') {
      if (startDate && itemDate < startDate) return false;
      if (endDate && itemDate > endDate) return false;
    }

    // Filter status
    const bSt = (typeof getScheduleBongkarStatus === 'function') ? getScheduleBongkarStatus(item) : (item.status || 'Belum Datang');
    if (statusFilter && statusFilter !== 'ALL') {
      if (bSt !== statusFilter && item.status !== statusFilter) return false;
    }

    // Search query
    if (q) {
      const haystack = [
        item.id,
        item.namaPtSupplier,
        item.namaBrand,
        item.nomorPo,
        item.nomorIn,
        item.keterangan,
        item.createdBy,
        bSt,
        item.status
      ].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    const dateA = String(a.tanggalKedatangan || '');
    const dateB = String(b.tanggalKedatangan || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

function renderDeleteScheduleInboundTable() {
  const tbody = getEl('deleteScheduleInboundTableBody');
  const countBadge = getEl('deleteScheduleModalCountBadge');
  const selectAllChk = getEl('selectAllDeleteScheduleRecordsChk');
  if (!tbody) return;

  const records = getFilteredScheduleRecordsForDeleteModal();
  if (countBadge) {
    countBadge.textContent = `${records.length} Jadwal`;
  }

  if (selectAllChk) {
    selectAllChk.checked = records.length > 0 && records.every(r => selectedDeleteScheduleRecordIds.has(String(r.id)));
  }

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="text-center py-8 text-slate-400">
          <i class="fa-solid fa-calendar-xmark text-3xl mb-2 block"></i>
          Tidak ada data Jadwal Inbound yang cocok dengan filter.
        </td>
      </tr>
    `;
    updateBulkDeleteScheduleToolbarUI();
    return;
  }

  tbody.innerHTML = records.map((item) => {
    const isChecked = selectedDeleteScheduleRecordIds.has(String(item.id));
    const bSt = (typeof getScheduleBongkarStatus === 'function') ? getScheduleBongkarStatus(item) : (item.status || 'Belum Datang');
    const stMeta = (typeof getScheduleStatusMeta === 'function') ? getScheduleStatusMeta(bSt) : { label: bSt, badgeClass: 'bg-slate-100 text-slate-800' };
    const dateDisplay = (typeof formatIndonesianDateDisplay === 'function') ? formatIndonesianDateDisplay(item.tanggalKedatangan) : item.tanggalKedatangan;
    const safeId = exportEscapeJsAttr(item.id || '');

    return `
      <tr class="hover:bg-slate-50 transition border-b border-slate-100 last:border-b-0 ${isChecked ? 'bg-purple-50/40' : ''}">
        <td class="py-2.5 px-3 text-center">
          <input type="checkbox" ${isChecked ? 'checked' : ''}
            onchange="toggleSelectSingleDeleteScheduleRecord('${safeId}', this.checked)"
            class="w-4 h-4 accent-rose-600 rounded cursor-pointer">
        </td>
        <td class="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
          <div>${dateDisplay}</div>
          <div class="text-[10px] text-slate-400 font-normal">${item.id || '-'}</div>
        </td>
        <td class="py-2.5 px-3">
          <div class="font-extrabold text-[#1d236e]">${escapeHtml(item.namaPtSupplier || '-')}</div>
          <div class="text-[11px] text-[#0077d8] font-bold">${escapeHtml(item.namaBrand || '-')}</div>
        </td>
        <td class="py-2.5 px-3 text-right font-mono font-extrabold text-slate-800 whitespace-nowrap">
          ${Number(item.qtyPcs || 0).toLocaleString('id-ID')} Pcs
        </td>
        <td class="py-2.5 px-3 text-slate-700 text-[11px]">
          ${item.nomorPo ? `<div><span class="font-semibold text-slate-500">PO:</span> ${escapeHtml(item.nomorPo)}</div>` : ''}
          ${item.nomorIn ? `<div><span class="font-semibold text-slate-500">IN:</span> ${escapeHtml(item.nomorIn)}</div>` : ''}
          ${(!item.nomorPo && !item.nomorIn) ? '<span class="text-slate-400">-</span>' : ''}
        </td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${stMeta.badgeClass}">
            <i class="fa-solid ${stMeta.icon || 'fa-circle'} text-[9px]"></i>
            <span>${stMeta.label}</span>
          </span>
        </td>
        <td class="py-2.5 px-3 text-slate-600 max-w-[200px] truncate" title="${escapeHtml(item.keterangan || '-')}">
          ${escapeHtml(item.keterangan || '-')}
        </td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap">
          <button type="button" onclick="handleDeleteSingleScheduleInDeleteModal('${safeId}')"
            class="bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 font-bold px-2.5 py-1 rounded-lg text-xs transition inline-flex items-center gap-1 cursor-pointer shadow-2xs">
            <i class="fa-solid fa-trash-can"></i> Hapus
          </button>
        </td>
      </tr>
    `;
  }).join('');

  updateBulkDeleteScheduleToolbarUI();
}

function toggleSelectAllDeleteScheduleRecords(isChecked) {
  const records = getFilteredScheduleRecordsForDeleteModal();
  if (isChecked) {
    records.forEach(r => selectedDeleteScheduleRecordIds.add(String(r.id)));
  } else {
    selectedDeleteScheduleRecordIds.clear();
  }
  renderDeleteScheduleInboundTable();
}

function toggleSelectSingleDeleteScheduleRecord(schId, isChecked) {
  const cleanId = String(schId || '').trim();
  if (!cleanId) return;
  if (isChecked) {
    selectedDeleteScheduleRecordIds.add(cleanId);
  } else {
    selectedDeleteScheduleRecordIds.delete(cleanId);
  }
  updateBulkDeleteScheduleToolbarUI();
}

function updateBulkDeleteScheduleToolbarUI() {
  const btn = getEl('btnExecuteBulkDeleteSchedule');
  const count = selectedDeleteScheduleRecordIds.size;
  if (btn) {
    btn.disabled = count === 0;
    btn.innerHTML = `<i class="fa-solid fa-trash-can"></i> Hapus Jadwal Terpilih (${count})`;
  }
}

async function handleDeleteSingleScheduleInDeleteModal(schId) {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Fitur hapus data hanya dapat diakses oleh Role Superuser (atau Role dengan izin)!');
    return;
  }
  const cleanId = String(schId || '').trim();
  if (!cleanId) return;

  const scheds = (typeof scheduleInboundRecords !== 'undefined' && Array.isArray(scheduleInboundRecords))
    ? scheduleInboundRecords
    : ((typeof window !== 'undefined' && Array.isArray(window.scheduleInboundRecords)) ? window.scheduleInboundRecords : []);

  const target = scheds.find(x => String(x.id) === cleanId);
  if (!target) {
    alert('Data Jadwal Inbound tidak ditemukan.');
    return;
  }

  const confirmed = await showCustomConfirm({
    title: 'Hapus Jadwal Inbound',
    message: `Yakin ingin menghapus jadwal kedatangan "${target.namaPtSupplier} (${target.namaBrand})" tanggal ${formatIndonesianDateDisplay(target.tanggalKedatangan)} (${Number(target.qtyPcs || 0).toLocaleString('id-ID')} Pcs) dari database DB 9?`,
    confirmText: 'Ya, Hapus Jadwal',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  const nextList = scheds.filter(x => String(x.id) !== cleanId);
  if (typeof saveScheduleInboundToLocalCache === 'function') {
    saveScheduleInboundToLocalCache(nextList);
  }
  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db9Url = cleanFirebaseUrl(
    urls.db9 !== undefined
      ? urls.db9
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db9 : '') || ''))
  );
  if (db9Url || hasMysql) {
    const delTs = Date.now();
    await fetchNoCache(`${db9Url}/oxygen_bekasi/schedule_inbound/${encodeURIComponent(cleanId)}.json`, {
      method: 'DELETE'
    }).catch(() => null);
    await fetchNoCache(`${db9Url}/oxygen_bekasi/meta_db9.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scheduleUpdatedAt: delTs,
        updatedAtMs: delTs,
        totalSchedules: nextList.length,
        lastAction: 'DELETE_SCHEDULE',
        lastId: cleanId
      })
    }).catch(() => null);
    if (typeof saveDb9LocalMeta === 'function') saveDb9LocalMeta({ updatedAtMs: delTs, lastCheckedAtMs: delTs });
    if (typeof localCloudMeta === 'object' && localCloudMeta) {
      localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, delTs);
      if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
    }
    if (typeof updateCloudMeta === 'function') {
      updateCloudMeta({ scheduleUpdatedAt: delTs, lastAction: 'SCHEDULE_DELETE' }).catch(() => null);
    }
  }

  selectedDeleteScheduleRecordIds.delete(cleanId);
  renderDeleteScheduleInboundTable();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_SCHEDULE_INBOUND',
      title: 'Hapus Schedule Inbound',
      message: `Jadwal inbound ${target.namaPtSupplier} (${target.namaBrand}) telah dihapus dari DB 9 via Kelola Data.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }
  showCustomToast('Jadwal Inbound berhasil dihapus permanen dari DB 9.', true);
}

async function handleExecuteBulkDeleteScheduleClick() {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Fitur hapus data hanya dapat diakses oleh Role Superuser (atau Role dengan izin)!');
    return;
  }
  const ids = Array.from(selectedDeleteScheduleRecordIds || []);
  if (ids.length === 0) {
    alert('Pilih / centang minimal 1 jadwal yang ingin dihapus!');
    return;
  }

  const confirmed = await showCustomConfirm({
    title: 'Hapus Massal Jadwal Inbound',
    message: `Yakin ingin menghapus ${ids.length} Jadwal Inbound terpilih secara permanen dari database DB 9?`,
    confirmText: 'Ya, Hapus Permanen',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  const scheds = (typeof scheduleInboundRecords !== 'undefined' && Array.isArray(scheduleInboundRecords))
    ? scheduleInboundRecords
    : ((typeof window !== 'undefined' && Array.isArray(window.scheduleInboundRecords)) ? window.scheduleInboundRecords : []);

  const idSet = new Set(ids);
  const nextList = scheds.filter(x => !idSet.has(String(x.id)));
  if (typeof saveScheduleInboundToLocalCache === 'function') {
    saveScheduleInboundToLocalCache(nextList);
  }

  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db9Url = cleanFirebaseUrl(
    urls.db9 !== undefined
      ? urls.db9
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db9 : '') || ''))
  );

  if (db9Url || hasMysql) {
    const bulkDelTs = Date.now();
    for (const id of ids) {
      await fetchNoCache(`${db9Url}/oxygen_bekasi/schedule_inbound/${encodeURIComponent(id)}.json`, {
        method: 'DELETE'
      }).catch(() => null);
    }
    await fetchNoCache(`${db9Url}/oxygen_bekasi/meta_db9.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scheduleUpdatedAt: bulkDelTs,
        updatedAtMs: bulkDelTs,
        totalSchedules: nextList.length,
        lastAction: 'DELETE_SCHEDULE_BULK',
        deletedCount: ids.length
      })
    }).catch(() => null);
    if (typeof saveDb9LocalMeta === 'function') saveDb9LocalMeta({ updatedAtMs: bulkDelTs, lastCheckedAtMs: bulkDelTs });
    if (typeof localCloudMeta === 'object' && localCloudMeta) {
      localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, bulkDelTs);
      if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
    }
    if (typeof updateCloudMeta === 'function') {
      updateCloudMeta({ scheduleUpdatedAt: bulkDelTs, lastAction: 'SCHEDULE_DELETE_BULK' }).catch(() => null);
    }
  }

  selectedDeleteScheduleRecordIds.clear();
  renderDeleteScheduleInboundTable();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_SCHEDULE_BULK',
      title: 'Hapus Massal Jadwal Inbound',
      message: `${ids.length} Jadwal Inbound berhasil dihapus permanen dari DB 9.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }
  showCustomToast(`${ids.length} Jadwal Inbound berhasil dihapus permanen.`, true);
}

// ============================================================================
// 3D. SUB-MENU KELOLA & HAPUS DATA: TAB "DATA FILE PDF SJ/PO/DO"
// ============================================================================
function handleDeletePdfDateModeChange() {
  const modeEl = getEl('deletePdfDateMode');
  const customEl = getEl('deletePdfCustomDate');
  const rangeWrap = getEl('deletePdfDateRangeWrap');
  if (!modeEl) return;
  if (customEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  if (rangeWrap) rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  renderDeletePdfTable();
}

function getFilteredPdfRecordsForDeleteModal() {
  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords) && window.allRecords.length > 0)
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);

  const mode = getEl('deletePdfDateMode') ? getEl('deletePdfDateMode').value : 'ALL_DATES';
  const customDate = getEl('deletePdfCustomDate') ? getEl('deletePdfCustomDate').value : getTodayDateStr();
  const startDate = getEl('deletePdfStartDate') ? getEl('deletePdfStartDate').value : '';
  const endDate = getEl('deletePdfEndDate') ? getEl('deletePdfEndDate').value : '';
  const q = (getEl('deletePdfModalSearchInput') ? getEl('deletePdfModalSearchInput').value : '').trim().toLowerCase();
  const today = getTodayDateStr();

  return (records || []).filter(r => {
    if (!r) return false;
    const hasPdf = typeof hasRecordPdfSjDo === 'function'
      ? hasRecordPdfSjDo(r)
      : Boolean(r.hasPdfSjDo || r.pdfSjDoData || r.waktuUploadPdfSj);
    if (!hasPdf) return false;

    const rDate = String(r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '')).trim();

    if (mode === 'TODAY_AND_ACTIVE') {
      const isActive = r.status === 'Masuk' || !r.waktuKeluar;
      const isToday = rDate === today;
      if (!isActive && !isToday) return false;
    } else if (mode === 'CUSTOM_DATE') {
      if (customDate && rDate !== customDate) return false;
    } else if (mode === 'DATE_RANGE') {
      if (startDate && rDate < startDate) return false;
      if (endDate && rDate > endDate) return false;
    }

    if (q) {
      const haystack = [
        r.id,
        r.noAntrian,
        r.noPolisi,
        r.namaSupplier,
        r.namaBrand,
        r.namaDriver,
        r.driver,
        r.pdfSjDoFileName,
        r.adminPdfSjOfficer,
        r.adminSjOfficer
      ].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  }).sort((a, b) => {
    const tA = a.waktuUploadPdfSj || a.waktuMasuk || a.tanggal || '';
    const tB = b.waktuUploadPdfSj || b.waktuMasuk || b.tanggal || '';
    return String(tB).localeCompare(String(tA));
  });
}

function renderDeletePdfTable() {
  const tbody = getEl('deletePdfTableBody');
  const countBadge = getEl('deletePdfModalCountBadge');
  const selectAllChk = getEl('selectAllDeletePdfRecordsChk');
  if (!tbody) return;

  const records = getFilteredPdfRecordsForDeleteModal();
  if (countBadge) {
    countBadge.textContent = `${records.length} File`;
  }

  if (selectAllChk) {
    selectAllChk.checked = records.length > 0 && records.every(r => selectedDeletePdfRecordIds.has(String(r.id)));
  }

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-8 text-slate-400">
          <i class="fa-solid fa-file-circle-xmark text-3xl mb-2 block"></i>
          Tidak ada data File PDF SJ/PO/DO yang cocok dengan filter.
        </td>
      </tr>
    `;
    updateBulkDeletePdfToolbarUI();
    return;
  }

  tbody.innerHTML = records.map((r) => {
    const isChecked = selectedDeletePdfRecordIds.has(String(r.id));
    const safeId = exportEscapeJsAttr(r.id || '');
    const fileName = r.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf';
    const fileSizeKb = r.pdfSjDoFileSize ? `${(r.pdfSjDoFileSize / 1024).toFixed(1)} KB` : '';
    const uploadTime = r.waktuUploadPdfSj || r.waktuUploadSj || '-';
    const officer = r.adminPdfSjOfficer || r.adminSjOfficer || '-';

    return `
      <tr class="hover:bg-slate-50 transition border-b border-slate-100 last:border-b-0 ${isChecked ? 'bg-rose-50/40' : ''}">
        <td class="py-2.5 px-3 text-center">
          <input type="checkbox" ${isChecked ? 'checked' : ''}
            onchange="toggleSelectSingleDeletePdfRecord('${safeId}', this.checked)"
            class="w-4 h-4 accent-rose-600 rounded cursor-pointer">
        </td>
        <td class="py-2.5 px-3 whitespace-nowrap">
          <div class="font-extrabold text-[#1d236e]">#${r.noAntrian || '-'}</div>
          <div class="text-[10.5px] text-slate-500 font-mono">${r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '-')}</div>
        </td>
        <td class="py-2.5 px-3 whitespace-nowrap">
          <div class="font-mono font-black text-slate-800">${escapeHtml(r.noPolisi || '-')}</div>
          <div class="text-[10.5px] text-slate-500">${escapeHtml(r.tipeKendaraan || '-')}</div>
        </td>
        <td class="py-2.5 px-3">
          <div class="font-extrabold text-slate-800">${escapeHtml(r.namaSupplier || '-')}</div>
          <div class="text-[11px] text-[#0077d8] font-bold">${escapeHtml(r.namaBrand || '-')}</div>
        </td>
        <td class="py-2.5 px-3">
          <div class="font-extrabold text-rose-800 flex items-center gap-1.5 truncate max-w-[240px]" title="${escapeHtml(fileName)}">
            <i class="fa-solid fa-file-pdf text-rose-600 shrink-0"></i>
            <span class="truncate">${escapeHtml(fileName)}</span>
          </div>
          ${fileSizeKb ? `<div class="text-[10px] text-slate-400 font-mono mt-0.5">${fileSizeKb}</div>` : ''}
        </td>
        <td class="py-2.5 px-3 whitespace-nowrap text-slate-600 text-[11px]">
          <div><i class="fa-solid fa-user-pen text-slate-400 mr-1"></i>${escapeHtml(officer)}</div>
          <div class="text-[10px] text-slate-400 font-mono mt-0.5">${uploadTime}</div>
        </td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1.5">
            <button type="button" onclick="downloadRecordPdfSjDo('${safeId}')"
              class="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 font-bold px-2 py-1 rounded-lg text-xs transition inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              title="Download / Preview File PDF">
              <i class="fa-solid fa-download"></i>
            </button>
            <button type="button" onclick="handleDeleteSinglePdfInDeleteModal('${safeId}')"
              class="bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 font-bold px-2.5 py-1 rounded-lg text-xs transition inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              title="Hapus File PDF dari Storage DB 10">
              <i class="fa-solid fa-trash-can"></i> Hapus PDF
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  updateBulkDeletePdfToolbarUI();
}

function toggleSelectAllDeletePdfRecords(isChecked) {
  const records = getFilteredPdfRecordsForDeleteModal();
  if (isChecked) {
    records.forEach(r => selectedDeletePdfRecordIds.add(String(r.id)));
  } else {
    selectedDeletePdfRecordIds.clear();
  }
  renderDeletePdfTable();
}

function toggleSelectSingleDeletePdfRecord(recId, isChecked) {
  const cleanId = String(recId || '').trim();
  if (!cleanId) return;
  if (isChecked) {
    selectedDeletePdfRecordIds.add(cleanId);
  } else {
    selectedDeletePdfRecordIds.delete(cleanId);
  }
  updateBulkDeletePdfToolbarUI();
}

function updateBulkDeletePdfToolbarUI() {
  const btn = getEl('btnExecuteBulkDeletePdf');
  const count = selectedDeletePdfRecordIds.size;
  if (btn) {
    btn.disabled = count === 0;
    btn.innerHTML = `<i class="fa-solid fa-trash-can"></i> Hapus File PDF Terpilih (${count})`;
  }
}

async function handleDeleteSinglePdfInDeleteModal(recId) {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Fitur hapus data hanya dapat diakses oleh Role Superuser (atau Role dengan izin)!');
    return;
  }
  const cleanId = String(recId || '').trim();
  if (!cleanId) return;

  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);
  const r = records.find(x => String(x.id) === cleanId);
  if (!r) {
    alert('Data armada tidak ditemukan.');
    return;
  }

  const confirmed = await showCustomConfirm({
    title: 'Hapus File PDF SJ/PO/DO',
    message: `Yakin ingin menghapus File PDF (${r.pdfSjDoFileName || 'Dokumen PDF'}) untuk armada #${r.noAntrian} (${r.noPolisi}) dari storage DB 10?\n\nStatus armada akan kembali menjadi Pending Upload PDF SJ/PO/DO.`,
    confirmText: 'Ya, Hapus File PDF',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  r.pdfSjDoData = '';
  r.pdfSjDoFileName = '';
  r.pdfSjDoFileSize = 0;
  r.waktuUploadPdfSj = '';
  r.adminPdfSjOfficer = '';
  r.hasPdfSjDo = false;
  if (typeof getEffectiveUnloadingStatus === 'function') {
    r.unloadingStatus = getEffectiveUnloadingStatus(r);
  }
  r.updatedAtMs = Date.now();

  if (typeof deleteRecordPdfSjFromDB10 === 'function') {
    await deleteRecordPdfSjFromDB10(r.id);
  }
  if (typeof saveRecordToDB === 'function') {
    await saveRecordToDB(r, { includePhotos: false });
  }

  if (r.scheduleId && typeof window.updateScheduleInboundStatus === 'function') {
    const nextSchedSt = (typeof hasRecordFotoSjDo === 'function' && hasRecordFotoSjDo(r)) ? 'Done' : ((typeof isRecordFinishUnloadingComplete === 'function' && isRecordFinishUnloadingComplete(r)) ? 'Selesai Bongkar' : (r.waktuStartUnloading ? 'Sedang Bongkar' : 'Sudah di Gudang'));
    await window.updateScheduleInboundStatus(r.scheduleId, nextSchedSt, { hasPdfSjDo: false }).catch(() => null);
  }

  selectedDeletePdfRecordIds.delete(cleanId);
  renderDeletePdfTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_PDF_SJ_DO',
      title: 'Hapus File PDF SJ/PO/DO',
      message: `File PDF SJ/PO/DO armada #${r.noAntrian} (${r.noPolisi}) berhasil dihapus dari DB 10 via Kelola Data.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800',
      recordId: r.id
    });
  }
  showCustomToast(`File PDF armada #${r.noAntrian} (${r.noPolisi}) telah dihapus.`, true);
}

async function handleExecuteBulkDeletePdfClick() {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Fitur hapus data hanya dapat diakses oleh Role Superuser (atau Role dengan izin)!');
    return;
  }
  const ids = Array.from(selectedDeletePdfRecordIds || []);
  if (ids.length === 0) {
    alert('Pilih / centang minimal 1 file PDF yang ingin dihapus!');
    return;
  }

  const confirmed = await showCustomConfirm({
    title: 'Hapus Massal File PDF SJ/PO/DO',
    message: `Yakin ingin menghapus ${ids.length} File PDF SJ/PO/DO terpilih secara permanen dari Storage DB 10?`,
    confirmText: 'Ya, Hapus Permanen',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);

  for (const id of ids) {
    const r = records.find(x => String(x.id) === id);
    if (!r) continue;
    r.pdfSjDoData = '';
    r.pdfSjDoFileName = '';
    r.pdfSjDoFileSize = 0;
    r.waktuUploadPdfSj = '';
    r.adminPdfSjOfficer = '';
    r.hasPdfSjDo = false;
    if (typeof getEffectiveUnloadingStatus === 'function') {
      r.unloadingStatus = getEffectiveUnloadingStatus(r);
    }
    r.updatedAtMs = Date.now();

    if (typeof deleteRecordPdfSjFromDB10 === 'function') {
      await deleteRecordPdfSjFromDB10(r.id);
    }
    if (typeof saveRecordToDB === 'function') {
      await saveRecordToDB(r, { includePhotos: false });
    }
    if (r.scheduleId && typeof window.updateScheduleInboundStatus === 'function') {
      const nextSchedSt = (typeof hasRecordFotoSjDo === 'function' && hasRecordFotoSjDo(r)) ? 'Done' : ((typeof isRecordFinishUnloadingComplete === 'function' && isRecordFinishUnloadingComplete(r)) ? 'Selesai Bongkar' : (r.waktuStartUnloading ? 'Sedang Bongkar' : 'Sudah di Gudang'));
      await window.updateScheduleInboundStatus(r.scheduleId, nextSchedSt, { hasPdfSjDo: false }).catch(() => null);
    }
  }

  selectedDeletePdfRecordIds.clear();
  renderDeletePdfTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_PDF_BULK',
      title: 'Hapus Massal File PDF SJ/PO/DO',
      message: `${ids.length} File PDF SJ/PO/DO berhasil dihapus dari DB 10.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }
  showCustomToast(`${ids.length} File PDF SJ/PO/DO berhasil dihapus permanen.`, true);
}

function handleDeleteModalDateModeChange() {
  const modeEl = getEl('deleteModalDateMode');
  const customEl = getEl('deleteModalCustomDate');
  const rangeWrap = getEl('deleteModalDateRangeWrap');
  if (!modeEl) return;
  if (customEl) customEl.classList.toggle('hidden', modeEl.value !== 'CUSTOM_DATE');
  if (rangeWrap) rangeWrap.classList.toggle('hidden', modeEl.value !== 'DATE_RANGE');
  renderDeleteInboundDataTable();
}

function getFilteredRecordsForDeleteModal() {
  const mode = getEl('deleteModalDateMode') ? getEl('deleteModalDateMode').value : 'TODAY_AND_ACTIVE';
  const customDate = getEl('deleteModalCustomDate') ? getEl('deleteModalCustomDate').value : getTodayDateStr();
  const startDate = getEl('deleteModalStartDate') ? getEl('deleteModalStartDate').value : '';
  const endDate = getEl('deleteModalEndDate') ? getEl('deleteModalEndDate').value : '';
  const statusFilter = getEl('deleteModalStatusFilter') ? getEl('deleteModalStatusFilter').value : 'ALL';
  const q = (getEl('deleteModalSearchInput') ? getEl('deleteModalSearchInput').value : '').trim().toLowerCase();
  const today = getTodayDateStr();

  return allRecords.filter(r => {
    if (!r) return false;

    // Date Mode filtering
    if (mode === 'TODAY_AND_ACTIVE') {
      if (r.tanggal !== today && r.status !== 'Masuk') return false;
    } else if (mode === 'CUSTOM_DATE') {
      if (customDate && r.tanggal !== customDate) return false;
    } else if (mode === 'DATE_RANGE') {
      if (startDate && r.tanggal < startDate) return false;
      if (endDate && r.tanggal > endDate) return false;
    }
    // If mode === 'ALL_DATES', all dates pass

    // Status / Progres filter
    if (statusFilter && statusFilter !== 'ALL') {
      const isFinishQc = typeof isRecordFinishUnloadingComplete === 'function' ? isRecordFinishUnloadingComplete(r) : false;
      if (statusFilter === 'READY_ONLY' && !isFinishQc) return false;
      if (statusFilter === 'NOT_READY' && isFinishQc) return false;
      if (statusFilter === 'Masuk' && r.status !== 'Masuk') return false;
      if (statusFilter === 'Keluar' && r.status !== 'Keluar') return false;
      if (statusFilter === 'Tolak' && r.status !== 'Tolak') return false;
    }

    if (q) {
      const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : '';
      const haystack = [
        r.noAntrian, r.tanggal, r.noPolisi, r.tipeKendaraan,
        r.namaSupplier, suppSeq, r.namaBrand, r.namaDriver, r.securityMasuk, r.qcOfficer, r.adminSjOfficer
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    const dateA = String(a.tanggalInbound || a.tanggal || '');
    const dateB = String(b.tanggalInbound || b.tanggal || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

function toggleSelectSingleDeleteRecord(recordId, isChecked) {
  const cleanId = String(recordId || '').trim();
  if (!cleanId) return;
  if (isChecked) selectedDeleteRecordIds.add(cleanId);
  else selectedDeleteRecordIds.delete(cleanId);
  updateBulkDeleteToolbarUI();
}

function toggleSelectAllDeleteRecords(isChecked) {
  const list = getFilteredRecordsForDeleteModal();
  list.forEach(r => {
    const cleanId = String(r.id || '').trim();
    if (!cleanId) return;
    if (isChecked) selectedDeleteRecordIds.add(cleanId);
    else selectedDeleteRecordIds.delete(cleanId);
  });
  renderDeleteInboundDataTable();
}

function updateBulkDeleteToolbarUI() {
  const count = selectedDeleteRecordIds ? selectedDeleteRecordIds.size : 0;
  const bulkBtn = getEl('btnExecuteBulkDelete');
  const bulkResetBtn = getEl('btnExecuteBulkResetUnl');
  if (bulkBtn) {
    bulkBtn.disabled = count === 0;
    bulkBtn.innerHTML = `<i class="fa-solid fa-trash-can"></i> Hapus Terpilih (${count})`;
  }
  if (bulkResetBtn) {
    bulkResetBtn.disabled = count === 0;
    bulkResetBtn.innerHTML = `<i class="fa-solid fa-rotate-left"></i> Reset Bongkar Terpilih (${count})`;
  }
}

async function handleExecuteBulkDeleteClick() {
  if (!canCurrentUserDeleteInboundData()) return;
  const ids = Array.from(selectedDeleteRecordIds || []);
  if (ids.length === 0) {
    alert('Pilih / centang minimal 1 data armada yang ingin dihapus!');
    return;
  }
  const confirmed = await showCustomConfirm({
    title: 'Hapus Permanen Data Antrian Terpilih',
    message: `Yakin ingin MENGHAPUS ${ids.length} DATA ANTRIAN terpilih secara permanen dari aplikasi & seluruh Cloud Database (DB 1 - DB 5)?`,
    confirmText: 'Ya, Hapus Permanen',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  const deletedCount = await deleteMultipleRecordsFromDBAndCloud(ids);
  selectedDeleteRecordIds.clear();
  renderDeleteInboundDataTable();
  const nextSeq = getNextDailyQueueNumber();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_QUEUE_BULK',
      title: 'Hapus Massal Data Antrian',
      message: `${deletedCount} data antrian armada berhasil dihapus permanen dari sistem & Cloud DB.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'danger',
      title: `${deletedCount} Data Antrian Dihapus Permanen`,
      subtitle: 'Cloud DB & Local Storage Cleaned',
      message: `${deletedCount} data antrian berhasil dihapus permanen dari penyimpanan lokal dan seluruh Cloud Database.`,
      metaItems: [
        { icon: 'fa-trash-can', label: 'Total Dihapus', value: `${deletedCount} Armada` },
        { icon: 'fa-hashtag', label: 'Antrian Berikutnya', value: `#${nextSeq}` }
      ]
    });
  }
}

async function handleExecuteBulkResetUnloadingClick() {
  if (!canCurrentUserDeleteInboundData()) return;
  const ids = Array.from(selectedDeleteRecordIds || []);
  if (ids.length === 0) {
    alert('Pilih / centang minimal 1 data armada yang ingin direset proses bongkarnya!');
    return;
  }
  const confirmed = await showCustomConfirm({
    title: 'Reset Proses Bongkar Terpilih',
    message: `Yakin ingin MERESET PROSES BONGKAR (termasuk menghapus foto dokumentasi & timestamp bongkar) pada ${ids.length} armada terpilih kembali ke "Menunggu Bongkar"?`,
    confirmText: 'Ya, Reset Bongkar',
    cancelText: 'Batal',
    isDanger: false
  });
  if (!confirmed) return;

  const resetCount = await resetMultipleRecordsUnloadingInDBAndCloud(ids);
  selectedDeleteRecordIds.clear();
  renderDeleteInboundDataTable();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'RESET_UNLOADING_BULK',
      title: 'Reset Massal Proses Bongkar',
      message: `Proses bongkar untuk ${resetCount} armada berhasil direset ke Menunggu Bongkar.`,
      icon: 'fa-rotate-left',
      badgeClass: 'bg-amber-100 text-amber-800'
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'warning',
      title: `${resetCount} Proses Bongkar Berhasil Direset`,
      subtitle: 'Status Kembali: Menunggu Bongkar',
      message: `Seluruh foto dokumentasi bongkar, kuantitas, dan timestamp bongkar pada ${resetCount} armada terpilih telah dibersihkan dari lokal & Cloud DB.`,
      metaItems: [
        { icon: 'fa-rotate-left', label: 'Total Direset', value: `${resetCount} Armada` },
        { icon: 'fa-hourglass-start', label: 'Status Baru', value: 'Menunggu Bongkar' }
      ]
    });
  }
}

async function handleDeleteSingleRecord(recordId) {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Anda tidak memiliki izin untuk menghapus data!');
    return;
  }
  const r = findRecordByIdRobust(recordId);
  if (!r) return;
  const targetPlate = r.noPolisi || '-';
  const targetSeq = r.noAntrian || '-';
  const targetId = r.id;
  const confirmed = await showCustomConfirm({
    title: `Hapus Permanen Antrian #${targetSeq}`,
    message: `Yakin ingin MENGHAPUS antrian armada #${targetSeq} (${targetPlate} - ${r.namaSupplier || '-'}) secara permanen dari aplikasi & Cloud Database?`,
    confirmText: 'Ya, Hapus Permanen',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  await deleteSingleRecordFromDBAndCloud(targetId);
  renderDeleteInboundDataTable();
  const nextSeq = getNextDailyQueueNumber();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_QUEUE',
      title: 'Hapus Data Antrian Armada',
      message: `Antrian #${targetSeq} (${targetPlate} - ${r.namaSupplier || '-'}) berhasil dihapus permanen.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800',
      recordId: targetId
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'danger',
      title: `Antrian #${targetSeq} (${targetPlate}) Dihapus`,
      subtitle: 'Permanent Cloud & Local Deletion',
      message: `Data antrian #${targetSeq} (${targetPlate}) telah dihapus permanen. Urutan nomor antrian otomatis menyesuaikan celah yang tersedia.`,
      metaItems: [
        { icon: 'fa-truck', label: 'Armada Dihapus', value: `#${targetSeq} • ${targetPlate}` },
        { icon: 'fa-hashtag', label: 'Nomor Antrian Berikutnya', value: `#${nextSeq}` }
      ]
    });
  }
}

async function handleResetSingleUnloading(recordId) {
  if (!canCurrentUserDeleteInboundData()) {
    alert('Akses Ditolak: Anda tidak memiliki izin untuk mereset data!');
    return;
  }
  const r = findRecordByIdRobust(recordId);
  if (!r) return;
  const targetPlate = r.noPolisi || '-';
  const targetSeq = r.noAntrian || '-';
  const targetId = r.id;
  const confirmed = await showCustomConfirm({
    title: `Reset Bongkar #${targetSeq}`,
    message: `Yakin ingin MERESET dokumentasi foto, kuantitas, & timestamp bongkar armada #${targetSeq} (${targetPlate}) kembali ke 'Menunggu Bongkar'?`,
    confirmText: 'Ya, Reset Bongkar',
    cancelText: 'Batal',
    isDanger: false
  });
  if (!confirmed) return;

  await resetSingleRecordUnloadingInDBAndCloud(targetId);
  renderDeleteInboundDataTable();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'RESET_UNLOADING',
      title: 'Reset Proses Bongkar',
      message: `Progres bongkar #${targetSeq} (${targetPlate}) direset kembali ke Menunggu Bongkar.`,
      icon: 'fa-rotate-left',
      badgeClass: 'bg-amber-100 text-amber-800',
      recordId: targetId
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'warning',
      title: `Proses Bongkar #${targetSeq} (${targetPlate}) Direset`,
      subtitle: 'Photos & Unloading Timestamps Cleared',
      message: `Dokumentasi foto bongkar dan timestamp untuk armada ${targetPlate} telah dihapus dan status dikembalikan ke "Menunggu Bongkar".`,
      metaItems: [
        { icon: 'fa-truck', label: 'Armada', value: `#${targetSeq} • ${targetPlate}` },
        { icon: 'fa-hourglass-start', label: 'Status Bongkar', value: 'Menunggu Bongkar' }
      ]
    });
  }
}

function renderDeleteInboundDataTable() {
  const tbody = getEl('deleteInboundDataTableBody');
  if (!tbody) return;

  const filtered = getFilteredRecordsForDeleteModal();
  const filterBadge = getEl('deleteModalFilterBadge');
  if (filterBadge) filterBadge.textContent = `${filtered.length} Armada`;

  updateBulkDeleteToolbarUI();

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-10 text-slate-400 text-xs">
          <i class="fa-solid fa-trash-can text-2xl mb-1.5 block text-slate-300"></i>
          Tidak ada data antrian inbound yang ditemukan sesuai filter.
        </td>
      </tr>
    `;
    return;
  }

  const selectAllChk = getEl('selectAllDeleteRecordsChk');
  if (selectAllChk) {
    const allChecked = filtered.length > 0 && filtered.every(r => selectedDeleteRecordIds.has(String(r.id).trim()));
    selectAllChk.checked = allChecked;
  }

  tbody.innerHTML = filtered.map(r => {
    const safeId = String(r.id || '').trim();
    const isChecked = selectedDeleteRecordIds && selectedDeleteRecordIds.has(safeId);
    const hasUnload = typeof hasRecordUnloadingActivity === 'function' ? hasRecordUnloadingActivity(r) : false;
    const effUnl = typeof getEffectiveUnloadingStatus === 'function' ? getEffectiveUnloadingStatus(r) : (r.unloadingStatus || '-');
    const suppWithSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');

    let gateBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-100 text-sky-800 border border-sky-300">MASUK (AKTIF)</span>`;
    if (r.status === 'Keluar') {
      gateBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">KELUAR</span>`;
    } else if (r.status === 'Tolak') {
      gateBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">DITOLAK</span>`;
    }

    let unlBadge = `<span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">${effUnl}</span>`;
    if (effUnl === 'Sedang Dibongkar') {
      unlBadge = `<span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300"><i class="fa-solid fa-people-carry-box mr-1 text-amber-600"></i>${effUnl}</span>`;
    } else if (effUnl.includes('Finish Unloading QC')) {
      unlBadge = `<span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300"><i class="fa-solid fa-circle-check mr-1 text-emerald-600"></i>${effUnl}</span>`;
    } else if (effUnl.includes('Selesai Lengkap')) {
      unlBadge = `<span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 text-teal-900 border border-teal-300"><i class="fa-solid fa-file-circle-check mr-1 text-teal-600"></i>${effUnl}</span>`;
    }

    return `
      <tr class="hover:bg-rose-50/20 transition align-top">
        <td class="py-2.5 px-2 text-center whitespace-nowrap">
          <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleSelectSingleDeleteRecord('${safeId}', this.checked)"
            class="w-4 h-4 accent-rose-600 rounded cursor-pointer mt-1">
        </td>
        <td class="py-2.5 px-2.5 whitespace-nowrap">
          <span class="inline-block bg-[#1d236e] text-white font-mono font-extrabold text-xs px-2 py-0.5 rounded-md shadow-2xs">#${r.noAntrian || '-'}</span>
          <div class="text-[10px] font-mono text-slate-500 mt-1">${typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(r.tanggal) : (r.tanggal || '-')}</div>
        </td>
        <td class="py-2.5 px-2.5 whitespace-nowrap">
          <div class="font-mono font-extrabold text-xs text-slate-800">${escapeHtml(r.noPolisi || '-')}</div>
          <span class="text-[10px] font-bold uppercase text-slate-500">${escapeHtml(r.tipeKendaraan || '-')}</span>
        </td>
        <td class="py-2.5 px-2.5 max-w-[240px]">
          <div class="font-extrabold text-xs text-slate-800 uppercase leading-snug break-words">${suppWithSeq}</div>
          <div class="text-[10px] text-slate-500 mt-0.5 leading-snug">
            Brand: <strong>${escapeHtml(r.namaBrand || '-')}</strong> &bull; Driver: ${escapeHtml(r.namaDriver || '-')}
          </div>
        </td>
        <td class="py-2.5 px-2 whitespace-nowrap">${gateBadge}</td>
        <td class="py-2.5 px-2 max-w-[165px]">${unlBadge}</td>
        <td class="py-2.5 px-2.5 text-right whitespace-nowrap">
          <div class="flex items-center justify-end gap-1.5">
            ${hasUnload ? `
              <button type="button" onclick="handleResetSingleUnloading('${safeId}')"
                class="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold px-2.5 py-1.5 rounded-xl transition inline-flex items-center gap-1 text-[11px] shrink-0 cursor-pointer"
                title="Reset dokumentasi bongkar kembali ke 'Menunggu Bongkar'">
                <i class="fa-solid fa-rotate-left text-amber-600"></i> Reset Bongkar
              </button>
            ` : ''}
            <button type="button" onclick="handleDeleteSingleRecord('${safeId}')"
              class="bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1.5 rounded-xl transition inline-flex items-center gap-1 text-[11px] shadow-2xs shrink-0 cursor-pointer"
              title="Hapus antrian armada ini secara permanen">
              <i class="fa-solid fa-trash-can"></i> Hapus Antrian
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ============================================================================
// 4. MODUL REKAP DATA BA INBOUND & EXPORT PDF BERITA ACARA (DB 6 - v1.5.1)
// ============================================================================
// Filter lama (v1.5.1) tetap dipertahankan agar data BA warisan tetap bisa dicari & diekspor.
function isLegacyBaRecordTodayOrActive(item) {
  if (!item) return false;
  const today = getTodayDateStr();
  if (item.tanggalInbound === today) return true;
  const activeGateRecords = (window.allRecords || []).filter(r => r && r.status === 'Masuk');
  if (!activeGateRecords.length) return false;
  const activePlates = new Set(activeGateRecords.map(r => String(r.noPolisi || '').trim().toUpperCase()).filter(Boolean));
  const plate = String(item.noPolisi || '').trim().toUpperCase();
  if (plate && activePlates.has(plate)) return true;
  return false;
}
window.isLegacyBaRecordTodayOrActive = isLegacyBaRecordTodayOrActive;

function getBaInboundFilteredRecords(prefix = 'ba') {
  const startDate = getEl(`${prefix}FilterStartDate`) ? getEl(`${prefix}FilterStartDate`).value : '';
  const endDate = getEl(`${prefix}FilterEndDate`) ? getEl(`${prefix}FilterEndDate`).value : '';
  const dateMode = getEl(`${prefix}FilterDateMode`) ? getEl(`${prefix}FilterDateMode`).value : 'DEFAULT_TODAY_PENDING';
  const customDate = getEl(`${prefix}FilterCustomDate`) ? getEl(`${prefix}FilterCustomDate`).value : '';
  const today = getTodayDateStr();
  const supplierVal = getEl(`${prefix}FilterSupplier`) ? getEl(`${prefix}FilterSupplier`).value : 'ALL';
  const plateVal = getEl(`${prefix}FilterPlate`) ? getEl(`${prefix}FilterPlate`).value : 'ALL';
  const statusVal = getEl(`${prefix}FilterVariance`) ? getEl(`${prefix}FilterVariance`).value : 'ALL';
  const q = (getEl(`${prefix}FilterSearch`) ? getEl(`${prefix}FilterSearch`).value : '').trim().toLowerCase();

  return (baInboundLegacyRecords || []).filter(item => {
    if (!item) return false;
    if (prefix === 'ba') {
      if (dateMode === 'DEFAULT_TODAY_PENDING') {
        if (!isLegacyBaRecordTodayOrActive(item)) return false;
      } else if (dateMode === 'TODAY') {
        if (item.tanggalInbound !== today) return false;
      } else if (dateMode === 'CUSTOM_DATE') {
        if (customDate && item.tanggalInbound !== customDate) return false;
      } else if (dateMode === 'DATE_RANGE') {
        if (startDate && item.tanggalInbound && item.tanggalInbound < startDate) return false;
        if (endDate && item.tanggalInbound && item.tanggalInbound > endDate) return false;
      }
    } else {
      if (startDate && item.tanggalInbound && item.tanggalInbound < startDate) return false;
      if (endDate && item.tanggalInbound && item.tanggalInbound > endDate) return false;
    }
    if (supplierVal && supplierVal !== 'ALL' && String(item.supplier || '').toUpperCase() !== supplierVal.toUpperCase()) return false;
    if (plateVal && plateVal !== 'ALL' && String(item.noPolisi || '').toUpperCase() !== plateVal.toUpperCase()) return false;

    const selisih = Number(item.selisih || 0);
    const dmg = Number(item.damage || 0);
    if (statusVal === 'SELISIH_ONLY' && selisih === 0) return false;
    if (statusVal === 'DAMAGE_ONLY' && dmg <= 0) return false;
    if (statusVal === 'SESUAI_ONLY' && (selisih !== 0 || dmg > 0)) return false;

    if (q) {
      const hay = [
        item.tanggalInbound, item.bulan, item.picCheck, item.admin,
        item.supplier, item.brand, item.noPolisi, item.jenisKendaraan,
        item.noSj, item.sku, item.namaBarang, item.keterangan
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    const dateA = String(a.tanggalInbound || a.tanggal || '');
    const dateB = String(b.tanggalInbound || b.tanggal || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

// Cache isi terakhir dropdown filter BA, per prefix (ada tiga instance DOM:
// 'ba' di tab Rekap, 'pdfBa' di modal PDF, & 'deleteBa' di Kelola Hapus Data). Guard-nya adalah daftar opsi persis
// yang akan ditulis, sehingga innerHTML (parsing DOM) hanya dibangun ulang saat
// isinya benar-benar berubah — bukan pada setiap ketikan pencarian.
const _baFilterOptionsCache = { ba: { supp: null, plate: null }, pdfBa: { supp: null, plate: null }, deleteBa: { supp: null, plate: null } };

function _sameOptionList(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function populateBaInboundFilterDropdowns(prefix = 'ba') {
  const suppEl = getEl(`${prefix}FilterSupplier`);
  const plateEl = getEl(`${prefix}FilterPlate`);
  const records = baInboundDocuments || [];
  if (!_baFilterOptionsCache[prefix]) _baFilterOptionsCache[prefix] = { supp: null, plate: null };
  const cache = _baFilterOptionsCache[prefix];

  if (suppEl && (prefix === 'pdfBa' || prefix === 'deleteBa')) {
    const prevSupp = suppEl.value || 'ALL';
    const uniqueSupps = Array.from(new Set(records.map(r => String(r.namaSupplier || '').trim().toUpperCase()).filter(Boolean))).sort();
    if (!_sameOptionList(uniqueSupps, cache.supp)) {
      suppEl.innerHTML = `<option value="ALL">Semua Supplier (${uniqueSupps.length})</option>` +
        uniqueSupps.map(s => `<option value="${s}" ${s === prevSupp ? 'selected' : ''}>${s}</option>`).join('');
      cache.supp = uniqueSupps;
    }
  }

  if (plateEl) {
    const prevPlate = plateEl.value || 'ALL';
    const uniquePlates = Array.from(new Set(records.flatMap(r => (r.armada || []).map(v => String(v.noPolisi || '').trim().toUpperCase())).filter(Boolean))).sort();
    if (!_sameOptionList(uniquePlates, cache.plate)) {
      plateEl.innerHTML = `<option value="ALL">Semua Nomor Polisi (${uniquePlates.length})</option>` +
        uniquePlates.map(p => `<option value="${p}" ${p === prevPlate ? 'selected' : ''}>${p}</option>`).join('');
      cache.plate = uniquePlates;
    }
  }
}

function populatePdfModalBaFilters() {
  populateBaInboundFilterDropdowns('pdfBa');
}

function handleBaDateFilterModeChange() {
  const modeEl = getEl('baFilterDateMode');
  const subBar = getEl('baDateSubBar');
  const customDateWrap = getEl('baCustomDateWrap');
  const customDateEl = getEl('baFilterCustomDate');
  const rangeWrapEl = getEl('baDateRangeWrap');
  if (!modeEl) return;

  const mode = modeEl.value;
  const isCustom = mode === 'CUSTOM_DATE';
  const isRange = mode === 'DATE_RANGE';

  if (subBar) {
    subBar.classList.toggle('hidden', !isCustom && !isRange);
  }
  if (customDateWrap) {
    customDateWrap.classList.toggle('hidden', !isCustom);
  }
  if (customDateEl && isCustom && !customDateEl.value) {
    customDateEl.value = getTodayDateStr();
  }
  if (rangeWrapEl) {
    rangeWrapEl.classList.toggle('hidden', !isRange);
  }
  renderBaInboundSection();
}

function resetBaInboundFilters(prefix = 'ba') {
  const today = getTodayDateStr();
  if (getEl(`${prefix}FilterStartDate`)) getEl(`${prefix}FilterStartDate`).value = '';
  if (getEl(`${prefix}FilterEndDate`)) getEl(`${prefix}FilterEndDate`).value = '';
  if (getEl(`${prefix}FilterSupplier`)) getEl(`${prefix}FilterSupplier`).value = 'ALL';
  if (getEl(`${prefix}FilterPlate`)) getEl(`${prefix}FilterPlate`).value = 'ALL';
  if (getEl(`${prefix}FilterSearch`)) getEl(`${prefix}FilterSearch`).value = '';
  if (prefix === 'ba') {
    if (getEl('baFilterDateMode')) getEl('baFilterDateMode').value = 'DEFAULT_TODAY_PENDING';
    if (getEl('baFilterCustomDate')) getEl('baFilterCustomDate').value = today;
    if (getEl('baDateSubBar')) getEl('baDateSubBar').classList.add('hidden');
    if (getEl('baCustomDateWrap')) getEl('baCustomDateWrap').classList.add('hidden');
    if (getEl('baDateRangeWrap')) getEl('baDateRangeWrap').classList.add('hidden');
  }
  if (prefix === 'pdfBa') {
    if (getEl('pdfBaDateMode')) getEl('pdfBaDateMode').value = 'ALL_DATES';
    if (getEl('pdfBaCustomDate')) {
      getEl('pdfBaCustomDate').value = today;
      getEl('pdfBaCustomDate').classList.add('hidden');
    }
    if (getEl('pdfBaDateRangeWrap')) getEl('pdfBaDateRangeWrap').classList.add('hidden');
    renderExportPdfBaInboundTable();
  } else {
    renderBaInboundSection();
  }
}

// Minimal HTML escaping for user-entered BA values inserted into markup.
function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

const expandedBaDocRows = {};

function toggleBaDocDetail(docId) {
  if (!docId) return;
  expandedBaDocRows[docId] = !expandedBaDocRows[docId];
  renderBaInboundSection();
}
window.toggleBaDocDetail = toggleBaDocDetail;
window.renderRekapBaInboundTable = renderBaInboundSection;

// Helper pengecekan apakah dokumen BA sesuai dengan filter "Hari Ini + Armada Aktif"
function isBaDocTodayOrActiveArmada(doc) {
  if (!doc) return false;
  const today = getTodayDateStr();
  // 1. Dokumen dibuat hari ini / tanggal inbound hari ini
  if (doc.tanggal === today) return true;

  // 2. Terkait dengan armada aktif (Status 'Masuk' di area gudang / belum Gate-Out & belum Tolak)
  const activeGateRecords = (window.allRecords || []).filter(r => r && r.status === 'Masuk');
  if (!activeGateRecords.length) return false;

  const activeIds = new Set(activeGateRecords.map(r => r.id).filter(Boolean));
  const activePlates = new Set(activeGateRecords.map(r => String(r.noPolisi || '').trim().toUpperCase()).filter(Boolean));

  // Cek kecocokan armada di dalam dokumen BA dengan armada yang sedang aktif
  const docArmada = Array.isArray(doc.armada) ? doc.armada : [];
  for (const v of docArmada) {
    if (v.gateInId && activeIds.has(v.gateInId)) return true;
    if (v.id && activeIds.has(v.id)) return true;
    const plate = String(v.noPolisi || '').trim().toUpperCase();
    if (plate && activePlates.has(plate)) return true;
  }

  // Fallback jika doc.armada belum tersimpan/kosong: cek kesesuaian tanggal & supplier dengan armada aktif
  const docSupp = String(doc.namaSupplier || '').trim().toUpperCase();
  if (docSupp && activeGateRecords.some(r => r.tanggal === doc.tanggal && String(r.namaSupplier || '').trim().toUpperCase() === docSupp)) {
    return true;
  }

  return false;
}
window.isBaDocTodayOrActiveArmada = isBaDocTodayOrActiveArmada;

// Menghitung jumlah dokumen BA yang sesuai dengan filter "Hari Ini + Armada Aktif"
function getActiveTodayBaCount() {
  const docs = Array.isArray(baInboundDocuments) ? baInboundDocuments : [];
  return docs.filter(isBaDocTodayOrActiveArmada).length;
}
window.getActiveTodayBaCount = getActiveTodayBaCount;

function updateNavBadgeBaInbound() {
  const navBadge = getEl('navBadgeBaInbound');
  if (navBadge) {
    navBadge.textContent = getActiveTodayBaCount();
  }
}
window.updateNavBadgeBaInbound = updateNavBadgeBaInbound;

function renderBaInboundSection() {
  const docs = Array.isArray(baInboundDocuments) ? baInboundDocuments : [];
  const q = (getEl('baFilterSearch')?.value || '').trim().toLowerCase();
  const dateMode = getEl('baFilterDateMode')?.value || 'DEFAULT_TODAY_PENDING';
  const customDate = getEl('baFilterCustomDate')?.value || '';
  const start = getEl('baFilterStartDate')?.value || '';
  const end = getEl('baFilterEndDate')?.value || '';
  const today = getTodayDateStr();
  const supplier = getEl('baFilterSupplier')?.value || 'ALL';
  const filtered = docs.filter(doc => {
    if (dateMode === 'DEFAULT_TODAY_PENDING') {
      if (!isBaDocTodayOrActiveArmada(doc)) return false;
    } else if (dateMode === 'TODAY') {
      if (doc.tanggal !== today) return false;
    } else if (dateMode === 'CUSTOM_DATE') {
      if (customDate && doc.tanggal !== customDate) return false;
    } else if (dateMode === 'DATE_RANGE') {
      if (start && doc.tanggal < start) return false;
      if (end && doc.tanggal > end) return false;
    }
    if (supplier !== 'ALL' && String(doc.namaSupplier).toUpperCase() !== supplier.toUpperCase()) return false;
    const hay = [doc.namaSupplier, doc.tanggal, doc.tipeKunjungan, ...(doc.armada || []).flatMap(v => [v.noPolisi,v.namaDriver,v.noAntrian]), ...(doc.picInbound || []), ...(doc.lines || []).flatMap(l => [l.noSj,l.sku,l.namaBarang,l.varian,l.kategoriTolakan,l.keterangan])].join(' ').toLowerCase();
    return !q || hay.includes(q);
  });
  
  // Update badge navigasi sidebar: selalu menampilkan BA Inbound pada filter Hari Ini + Armada Aktif
  updateNavBadgeBaInbound();

  const uniqueSupplier = Array.from(new Set(docs.map(x => x.namaSupplier).filter(Boolean))).sort();
  const select = getEl('baFilterSupplier');
  if (select) {
    const old = select.value || 'ALL';
    select.innerHTML = '<option value="ALL">Semua Supplier</option>' + uniqueSupplier.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    select.value = uniqueSupplier.includes(old) ? old : 'ALL';
  }
  const tbody = getEl('baInboundTableBody');
  const badge = getEl('baInboundCountBadge');
  const totalItemCount = filtered.reduce((n,d)=>n+(d.lines||[]).length,0);
  if (badge) badge.textContent = `${filtered.length} Dokumen • ${totalItemCount} Item Barang`;
  if (!tbody) return;
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-12 text-center text-xs text-slate-400">Belum ada Dokumen BA sesuai filter.</td></tr>`;
    return;
  }

  // Urutkan dokumen BA dari tanggal terbaru / paling atas (descending)
  const sorted = [...filtered].sort((a, b) => {
    const dateA = String(a.tanggal || '');
    const dateB = String(b.tanggal || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    const timeA = String(a.createdAt || a.updatedAt || a.id || '');
    const timeB = String(b.createdAt || b.updatedAt || b.id || '');
    return timeB.localeCompare(timeA);
  });

  tbody.innerHTML = sorted.map(doc => {
    const id = escapeHtml(doc.id);
    const vehicles = (doc.armada || []).map(v => `
      <div class="text-[11px] leading-snug">
        <span class="font-mono font-bold text-slate-800">${escapeHtml(v.noPolisi || '-')}</span>
        <span class="text-slate-500">(${escapeHtml(v.namaDriver || '-')})</span>
      </div>`).join('') || '-';
    const pics = (doc.picInbound || []).map(escapeHtml).join(', ') || '-';
    const lines = doc.lines || [];
    const isExpanded = !!expandedBaDocRows[doc.id];
    const totalQty = lines.reduce((sum, l) => sum + (Number(l.qtyPcs) || 0), 0);

    const dropdownTrigger = lines.length ? `
      <button type="button" onclick="toggleBaDocDetail('${exportEscapeJsAttr(doc.id)}')"
        class="${isExpanded ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-300' : 'bg-indigo-50/90 hover:bg-indigo-100 text-indigo-950 border border-indigo-200'} text-[11px] font-bold px-3 py-1.5 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer shadow-2xs select-none w-full"
        title="Klik untuk ${isExpanded ? 'menutup' : 'melihat'} rincian barang">
        <div class="flex items-center gap-1.5 truncate">
          <i class="fa-solid fa-boxes-stacked ${isExpanded ? 'text-indigo-200' : 'text-indigo-600'}"></i>
          <span class="truncate">${lines.length} Item SKU</span>
          <span class="text-[10px] font-mono ${isExpanded ? 'text-indigo-100' : 'text-slate-500'}">(${totalQty} PCS)</span>
        </div>
        <div class="flex items-center gap-1 text-[10px] font-bold ${isExpanded ? 'text-indigo-100' : 'text-indigo-700'} shrink-0">
          <span>${isExpanded ? 'Tutup' : 'Lihat'}</span>
          <i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[9px]"></i>
        </div>
      </button>` : `<span class="text-slate-400 text-xs italic">0 Item SKU</span>`;

    const detailSubRow = (isExpanded && lines.length) ? `
      <tr class="ba-detail-row bg-slate-50/70 border-b border-indigo-100">
        <td colspan="7" class="p-3 sm:p-4">
          <div class="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div class="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-teal-500 inline-block"></span>
                <span class="text-xs font-extrabold text-slate-800 uppercase">
                  Rincian Barang &amp; SKU Dokumen BA #${escapeHtml(doc.noBa || id)}
                </span>
                <span class="text-[11px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full">
                  ${lines.length} Item &bull; Total ${totalQty} PCS
                </span>
              </div>
              <button type="button" onclick="toggleBaDocDetail('${exportEscapeJsAttr(doc.id)}')" class="text-slate-400 hover:text-slate-600 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <i class="fa-solid fa-chevron-up text-[10px]"></i> Tutup Rincian
              </button>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="bg-slate-100/90 text-slate-700 text-[10px] uppercase font-extrabold tracking-wider border-b border-slate-200">
                    <th class="py-2 px-3 border-r border-slate-200 w-12 text-center">No</th>
                    <th class="py-2 px-3 border-r border-slate-200">No. SJ / PO / DO</th>
                    <th class="py-2 px-3 border-r border-slate-200 min-w-[200px]">Kode &amp; Deskripsi Barang</th>
                    <th class="py-2 px-3 text-center border-r border-slate-200 w-24">Qty</th>
                    <th class="py-2 px-3 border-r border-slate-200 min-w-[140px]">Kondisi / Kategori Tolakan</th>
                    <th class="py-2 px-3 border-r border-slate-200 min-w-[150px]">Keterangan</th>
                    <th class="py-2 px-3 text-center w-28">Foto Barang</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${lines.map((line, idx) => {
                    const photos = typeof getBaLinePhotos === 'function' ? getBaLinePhotos(line) : (Array.isArray(line.fotoBarang) ? line.fotoBarang : (line.fotoBarang ? [line.fotoBarang] : []));
                    const fotoCount = photos.length > 0 ? photos.length : (Number(line.fotoCount) || (line.hasFoto ? 1 : 0));
                    const fotoBadge = fotoCount > 0
                      ? `<button type="button" onclick="viewBaLinePhotoLazy('${exportEscapeJsAttr(doc.id)}', ${idx})" class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300 transition shadow-2xs cursor-pointer" title="Klik untuk memuat &amp; melihat foto"><i class="fa-solid fa-camera"></i> ${fotoCount} Foto</button>`
                      : `<span class="text-slate-300 font-mono text-xs">-</span>`;

                    const kondisi = line.kondisiBarang || 'Good';
                    const kategori = line.kategoriTolakan || '-';
                    let badgeColor = 'bg-slate-50 text-slate-700 border-slate-200';
                    if (kondisi === 'Damage' || kategori.toLowerCase().includes('damage') || kategori.toLowerCase().includes('expired')) {
                      badgeColor = 'bg-rose-50 text-rose-700 border-rose-200';
                    } else if (kategori.toLowerCase().includes('kurang') || kondisi === 'Barang Tidak Ada') {
                      badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
                    } else if (kategori.toLowerCase().includes('lebih')) {
                      badgeColor = 'bg-indigo-50 text-indigo-700 border-indigo-200';
                    } else if (kondisi === 'Good') {
                      badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    }

                    return `
                      <tr class="hover:bg-slate-50/70 transition-colors">
                        <td class="py-2 px-3 text-center font-bold text-slate-400 border-r border-slate-100">${idx + 1}</td>
                        <td class="py-2 px-3 font-mono font-bold text-indigo-900 border-r border-slate-100 whitespace-nowrap">
                          ${escapeHtml(line.noSj || '-')}
                        </td>
                        <td class="py-2 px-3 border-r border-slate-100 leading-snug">
                          <span class="font-mono font-bold text-slate-800">${escapeHtml(line.sku || '-')}</span>
                          <span class="text-slate-600 block text-[11px] mt-0.5">${escapeHtml(line.namaBarang || '-')}</span>
                        </td>
                        <td class="py-2 px-3 text-center font-mono font-extrabold text-amber-900 border-r border-slate-100 whitespace-nowrap">
                          ${Number(line.qtyPcs) || 0} <span class="text-[10px] font-semibold text-slate-500">PCS</span>
                        </td>
                        <td class="py-2 px-3 border-r border-slate-100">
                          <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${badgeColor}">
                            ${escapeHtml(kategori)}
                          </span>
                        </td>
                        <td class="py-2 px-3 text-slate-500 text-[11px] border-r border-slate-100">
                          ${escapeHtml(line.keterangan || '-')}
                        </td>
                        <td class="py-2 px-3 text-center whitespace-nowrap">
                          ${fotoBadge}
                        </td>
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </td>
      </tr>` : '';

    const canVerify = typeof canCurrentUserVerifyBaInbound === 'function' ? canCurrentUserVerifyBaInbound() : true;
    const canPdf = typeof canCurrentUserExportPdf === 'function' ? canCurrentUserExportPdf() : true;
    const editBtn = canVerify ? `<button type="button" onclick="openBaInboundFormModal('${exportEscapeJsAttr(doc.id)}')" class="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400 shadow-2xs transition inline-flex items-center gap-1 cursor-pointer"><i class="fa-solid fa-pen-to-square text-slate-500"></i> Edit</button>` : '';
    const previewBtn = canPdf ? `<button type="button" onclick="previewBaInboundPdf('${exportEscapeJsAttr(doc.id)}')" class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 hover:bg-indigo-600 text-[#1d236e] hover:text-white border border-indigo-200 shadow-2xs cursor-pointer transition inline-flex items-center gap-1" title="Preview PDF Berita Acara Inbound"><i class="fa-solid fa-eye"></i> Preview</button>` : '';
    const pdfBtn = canPdf ? `<button type="button" onclick="generateBaInboundPdfReportBySj('${exportEscapeJsAttr(doc.id)}')" class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-2xs cursor-pointer transition inline-flex items-center gap-1"><i class="fa-solid fa-file-pdf"></i> Download PDF</button>` : '';

    return `
      <tr class="align-middle border-b border-slate-100 text-xs hover:bg-slate-50/80 transition-colors">
        <td class="p-3 font-mono font-bold text-slate-800 whitespace-nowrap">${escapeHtml(typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(doc.tanggal) : (doc.tanggal || '-'))}</td>
        <td class="p-3 font-extrabold text-slate-900">${escapeHtml(doc.namaSupplier || '-')}</td>
        <td class="p-3 space-y-1">${vehicles}</td>
        <td class="p-3 font-semibold text-slate-700">${pics}</td>
        <td class="p-3 font-semibold text-slate-700 uppercase">${escapeHtml(doc.leaderInbound || '-')}</td>
        <td class="p-3 min-w-[200px] max-w-[260px]">${dropdownTrigger}</td>
        <td class="p-3 text-right whitespace-nowrap space-x-1">${editBtn} ${previewBtn} ${pdfBtn}</td>
      </tr>
      ${detailSubRow}`;
  }).join('');
}

function getFilteredBaDocumentsForPdfModal() {
  const mode = getEl('pdfBaDateMode') ? getEl('pdfBaDateMode').value : 'ALL_DATES';
  const customDate = getEl('pdfBaCustomDate') ? getEl('pdfBaCustomDate').value : getTodayDateStr();
  const startDate = getEl('pdfBaFilterStartDate') ? getEl('pdfBaFilterStartDate').value : '';
  const endDate = getEl('pdfBaFilterEndDate') ? getEl('pdfBaFilterEndDate').value : '';
  const supplierVal = getEl('pdfBaFilterSupplier') ? getEl('pdfBaFilterSupplier').value : 'ALL';
  const q = (getEl('pdfBaFilterSearch') ? getEl('pdfBaFilterSearch').value : '').trim().toLowerCase();
  const today = getTodayDateStr();

  return (baInboundDocuments || []).filter(doc => {
    if (!doc) return false;

    // Date Mode filtering
    if (mode === 'TODAY') {
      if (doc.tanggal !== today) return false;
    } else if (mode === 'CUSTOM_DATE') {
      if (customDate && doc.tanggal !== customDate) return false;
    } else if (mode === 'DATE_RANGE') {
      if (startDate && doc.tanggal && doc.tanggal < startDate) return false;
      if (endDate && doc.tanggal && doc.tanggal > endDate) return false;
    }
    // If mode === 'ALL_DATES', all dates pass

    if (supplierVal && supplierVal !== 'ALL' && String(doc.namaSupplier || '').toUpperCase() !== supplierVal.toUpperCase()) return false;

    if (q) {
      const sjList = (doc.lines || []).map(l => l.noSj || '').join(' ');
      const skuList = (doc.lines || []).map(l => `${l.sku || ''} ${l.namaBarang || ''} ${l.kategoriBarang || ''} ${l.kategoriTolakan || ''}`).join(' ');
      const plateList = (doc.armada || []).map(v => `${v.noPolisi || ''} ${v.driver || ''} ${v.tipeKendaraan || ''}`).join(' ');
      const haystack = [
        doc.id, doc.tanggal, doc.namaSupplier, doc.tipeKunjungan,
        sjList, skuList, plateList
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  }).sort((a, b) => {
    const dateA = String(a.tanggalInbound || a.tanggal || '');
    const dateB = String(b.tanggalInbound || b.tanggal || '');
    if (dateB !== dateA) return dateB.localeCompare(dateA);
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

// Ringkasan status barang pada dokumen BA (pengganti status verifikasi).
// Mengembalikan ringkasan jumlah SKU bermasalah (Damage / Kurang / Lebih) agar proporsional.
function getBaBarangStatusSummary(doc) {
  const lines = (doc && Array.isArray(doc.lines)) ? doc.lines : [];
  let damage = 0, kurang = 0, lebih = 0;
  lines.forEach(l => {
    const kategori = String(l.kategoriTolakan || '');
    const kondisi = String(l.kondisiBarang || '');
    if (kondisi === 'Damage' || kategori.includes('Damage') || kategori.includes('Expired')) damage++;
    else if (kategori.includes('Kurang')) kurang++;
    else if (kategori.includes('Lebih')) lebih++;
  });
  const issues = damage + kurang + lebih;
  return { lines: lines.length, damage, kurang, lebih, issues, sesuai: lines.length - issues };
}

function getBaStatusBarangBadge(doc) {
  const s = getBaBarangStatusSummary(doc);
  if (!s.lines) return '<span class="text-slate-300 text-[10px] font-bold">-</span>';
  if (!s.issues) {
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap"><i class="fa-solid fa-circle-check text-emerald-600"></i> SESUAI</span>`;
  }
  const parts = [];
  if (s.damage) parts.push(`${s.damage} Damage`);
  if (s.kurang) parts.push(`${s.kurang} Kurang`);
  if (s.lebih) parts.push(`${s.lebih} Lebih`);
  return `<span class="inline-flex flex-col items-start gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap"><i class="fa-solid fa-triangle-exclamation text-amber-600"></i> ${parts.join(' &bull; ')}</span>`;
}

function renderExportPdfBaInboundTable() {
  const tbody = getEl('exportPdfBaInboundTableBody');
  if (!tbody) return;
  const filtered = getFilteredBaDocumentsForPdfModal();
  const badge = getEl('exportPdfBaModalCountBadge');
  if (badge) badge.textContent = `${filtered.length} Dokumen BA`;

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-slate-400 font-semibold">Belum ada dokumen BA sesuai filter saat ini.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(d => {
    const sjList = Array.from(new Set((d.lines || []).map(l => l.noSj).filter(Boolean))).join(', ') || '-';
    const plateList = (d.armada || []).map(v => v.noPolisi).filter(Boolean).join(', ') || '-';
    const totalQty = (d.lines || []).reduce((sum, l) => sum + (Number(l.qtyPcs) || 0), 0);
    const skuCount = (d.lines || []).length;
    const status = getBaBarangStatusSummary(d);
    const badgeStatus = status.issues
      ? `<div class="flex flex-col items-center gap-0.5">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 whitespace-nowrap"><i class="fa-solid fa-triangle-exclamation text-rose-600"></i> ${status.issues} ITEM BERMASALAH</span>
          <span class="text-[10px] text-slate-500 leading-tight">${status.damage ? status.damage + ' Damage &bull; ' : ''}${status.kurang ? status.kurang + ' Kurang &bull; ' : ''}${status.lebih ? status.lebih + ' Lebih' : ''}</span>
        </div>`
      : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap"><i class="fa-solid fa-circle-check text-emerald-600"></i> SESUAI</span>`;

    return `
      <tr class="hover:bg-slate-50 transition border-b border-slate-100 text-xs">
        <td class="py-2.5 px-3 font-mono font-bold text-slate-700">${escapeHtml(d.tanggal || '-')}</td>
        <td class="py-2.5 px-3">
          <div class="font-mono font-bold text-[#1d236e]">${escapeHtml(sjList)}</div>
          <div class="font-mono text-[11px] text-slate-500">${escapeHtml(plateList)}</div>
        </td>
        <td class="py-2.5 px-3">
          <div class="font-extrabold text-slate-800">${escapeHtml(d.namaSupplier || '-')}</div>
          <div class="text-[11px] text-slate-500">${escapeHtml(d.tipeKunjungan || 'Reguler')}</div>
        </td>
        <td class="py-2.5 px-3 text-center">
          <span class="font-bold text-slate-700">${skuCount} SKU</span>
          <div class="text-[11px] font-mono text-slate-500">${totalQty.toLocaleString('id-ID')} PCS</div>
        </td>
        <td class="py-2.5 px-3 text-center">${badgeStatus}</td>
        <td class="py-2.5 px-3 text-right">
          <button type="button" onclick="generateBaInboundPdfReportBySj('${escapeHtml(d.id)}')"
            class="bg-[#1d236e] hover:bg-[#151a54] text-white font-extrabold text-[11px] px-3 py-1.5 rounded-xl transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer">
            <i class="fa-solid fa-file-pdf text-rose-300"></i> Unduh PDF
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// ============================================================================
// POIN 10: DROPDOWN SUPPLIER (FILTER TANGGAL INBOUND) + PIC TERKUNCI + ARMADA
// ============================================================================

// Mengambil daftar supplier unik yang tiba inbound pada tanggal tertentu.
function getInboundSuppliersForDate(dateStr) {
  if (!dateStr) return [];
  const set = new Map();
  (allRecords || []).forEach(r => {
    if (!r || r.status === 'Tolak') return;
    if (String(r.tanggal || '') !== String(dateStr)) return;
    const name = String(r.namaSupplier || '').trim().toUpperCase();
    if (!name) return;
    if (!set.has(name)) set.set(name, name);
  });
  return Array.from(set.values()).sort();
}

// Mengisi dropdown supplier berdasarkan tanggal inbound terpilih.
function populateBaSupplierDropdown(selectedSupplier = '') {
  const select = getEl('baInputSupplier');
  if (!select) return [];
  const date = getEl('baInputTanggal') ? getEl('baInputTanggal').value : '';
  const suppliers = getInboundSuppliersForDate(date);
  const current = String(selectedSupplier || '').trim().toUpperCase();

  const options = [`<option value="">-- Pilih Supplier${suppliers.length ? ` (${suppliers.length} tersedia)` : ' — tidak ada armada pada tanggal ini'} --</option>`]
    .concat(suppliers.map(s => `<option value="${escapeHtml(s)}" ${s === current ? 'selected' : ''}>${escapeHtml(s)}</option>`));
  select.innerHTML = options.join('');

  // Jika supplier terpilih tidak ada di daftar tanggal ini, tetap pertahankan nilainya
  // (dokumen lama / edit) dengan menambahkan sebagai opsi tambahan.
  if (current && !suppliers.includes(current)) {
    const extra = document.createElement('option');
    extra.value = current;
    extra.textContent = `${current} (tidak ada di tanggal ini)`;
    extra.selected = true;
    select.appendChild(extra);
  }
  return suppliers;
}

// Mengambil seluruh armada inbound (gate-in) untuk supplier + tanggal tertentu.
function getLinkedArmadaForBa(supplier, date) {
  const sup = String(supplier || '').trim().toUpperCase();
  const dt = String(date || '').trim();
  return (allRecords || []).filter(r => {
    if (!r || r.status === 'Tolak') return false;
    if (String(r.tanggal || '') !== dt) return false;
    if (String(r.namaSupplier || '').trim().toUpperCase() !== sup) return false;
    return true;
  });
}


// Storage key untuk kategori custom tambahan yang diinput user (v1.5.1)
const CUSTOM_BA_KATEGORI_STORAGE_KEY = 'oxy_custom_ba_kategori_v151';

function getStoredCustomBaKategori() {
  try {
    const raw = localStorage.getItem(CUSTOM_BA_KATEGORI_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveCustomBaKategori(kondisi, namaKategori) {
  const clean = String(namaKategori || '').trim();
  if (!clean || clean === '__NEW_CATEGORY__') return;
  const stored = getStoredCustomBaKategori();
  if (!Array.isArray(stored[kondisi])) stored[kondisi] = [];
  if (!stored[kondisi].includes(clean)) {
    stored[kondisi].push(clean);
    try {
      localStorage.setItem(CUSTOM_BA_KATEGORI_STORAGE_KEY, JSON.stringify(stored));
    } catch (e) {}
  }
}

// Menampilkan daftar armada lengkap dengan checkbox pilihan di panel ARMADA INBOUND.
function renderBaArmadaPreview(linked, selectedSet = null) {
  const host = getEl('baArmadaList');
  const badge = getEl('baArmadaCountBadge');
  const hidden = getEl('baInputNoPolisi');
  const list = Array.isArray(linked) ? linked : [];

  if (!host) return;

  if (!list.length) {
    if (badge) badge.textContent = '0 armada terlinked';
    if (hidden) hidden.value = '';
    host.innerHTML = '<p class="text-[11px] text-slate-400 italic">Belum ada armada Gate-In pada supplier &amp; tanggal ini.</p>';
    return;
  }

  // Jika selectedSet null, defaultnya SEMUA armada dicentang (checked)
  const isArmadaSelected = (r) => {
    if (selectedSet === null || selectedSet === undefined) return true;
    const keyId = String(r.id || r.gateInId || '').trim();
    const keyNopol = String(r.noPolisi || '').trim().toUpperCase();
    return selectedSet.has(keyId) || selectedSet.has(keyNopol);
  };

  host.innerHTML = list.map(r => {
    const isChecked = isArmadaSelected(r);
    const armadaId = r.id || r.gateInId || ('ARM-' + (r.noPolisi || '') + '-' + (r.noAntrian || ''));
    return `
    <label class="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 hover:border-indigo-300 rounded-lg p-2 text-[11px] cursor-pointer transition select-none">
      <div class="flex items-center gap-2">
        <input type="checkbox" class="ba-armada-chk w-4 h-4 accent-[#1d236e] rounded cursor-pointer shrink-0"
          value="${escapeHtml(armadaId)}"
          data-id="${escapeHtml(r.id || r.gateInId || '')}"
          data-nopol="${escapeHtml(r.noPolisi || '')}"
          data-driver="${escapeHtml(r.namaDriver || '')}"
          data-tipe="${escapeHtml(r.tipeKendaraan || '')}"
          data-antrian="${escapeHtml(r.noAntrian || '')}"
          data-qc="${escapeHtml(r.qcOfficer || '')}"
          data-nohp="${escapeHtml(r.noHpDriver || '')}"
          data-waktumasuk="${escapeHtml(r.waktuMasuk || '')}"
          ${isChecked ? 'checked' : ''}
          onchange="handleBaArmadaSelectionChange()">
        <span class="font-mono font-extrabold text-slate-800">${escapeHtml(r.noPolisi || '-')}</span>
        <span class="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-[#1d236e] text-white">Antrian #${escapeHtml(r.noAntrian || '-')}</span>
        <span class="text-slate-500">${escapeHtml(r.tipeKendaraan || '-')}</span>
      </div>
      <div class="text-slate-700 text-[10px] sm:text-[11px]">
        Driver: <strong>${escapeHtml(r.namaDriver || '-')}</strong>
        ${r.namaBrand ? `<span class="text-slate-400">&middot; ${escapeHtml(r.namaBrand)}</span>` : ''}
      </div>
    </label>`;
  }).join('');

  handleBaArmadaSelectionChange();
}

function toggleAllBaArmada(check = true) {
  const chks = document.querySelectorAll('.ba-armada-chk');
  chks.forEach(chk => { chk.checked = check; });
  handleBaArmadaSelectionChange();
}

function handleBaArmadaSelectionChange() {
  const chks = Array.from(document.querySelectorAll('.ba-armada-chk'));
  const checked = chks.filter(c => c.checked);
  const badge = getEl('baArmadaCountBadge');
  if (badge) {
    badge.textContent = `${checked.length} dari ${chks.length} armada dipilih`;
  }

  // Update PIC Inbound otomatis dari QC Officer armada yang terpilih
  const picEl = getEl('baInputPicCheck');
  if (picEl) {
    const qcPics = checked.map(c => c.dataset.qc).filter(Boolean);
    const autoPics = dedupeNameList(qcPics);
    picEl.value = autoPics.join(', ');
  }

  // Update hidden input nopol
  const hidden = getEl('baInputNoPolisi');
  if (hidden) {
    hidden.value = checked.map(c => `${c.dataset.nopol || '-'} / ${c.dataset.driver || '-'} / ${c.dataset.tipe || '-'}`).join(' | ');
  }
}

// Menjalankan pembaruan dropdown supplier + preview armada + PIC terkunci.
function refreshBaFormLinkedData(preferredSupplier = null) {
  const supplierEl = getEl('baInputSupplier');
  const dateEl = getEl('baInputTanggal');
  const date = dateEl ? dateEl.value : '';

  const selected = preferredSupplier !== null && preferredSupplier !== undefined
    ? preferredSupplier
    : (supplierEl ? supplierEl.value : '');

  populateBaSupplierDropdown(selected);

  const linked = getLinkedArmadaForBa(selected, date);
  renderBaArmadaPreview(linked, null);
  return linked;
}

async function viewBaLinePhotoLazy(baId, lineIdx) {
  if (!baId) return;
  if (typeof ensureBaDocPhotosLoaded === 'function') {
    await ensureBaDocPhotosLoaded(baId).catch(() => null);
  }
  const doc = (baInboundDocuments || []).find(d => String(d.id) === String(baId));
  let line = doc && Array.isArray(doc.lines) ? doc.lines[lineIdx] : null;
  let photos = typeof getBaLinePhotos === 'function' ? getBaLinePhotos(line) : [];
  if (photos.length === 0 && doc && typeof fetchNoCache === 'function') {
    try {
      const res = await fetchNoCache(`/api/ba-documents/${encodeURIComponent(baId)}`).catch(() => null);
      if (res && res.ok) {
        const json = await res.json().catch(() => null);
        if (json && json.data && Array.isArray(json.data.lines)) {
          doc.lines = json.data.lines;
          line = doc.lines[lineIdx] || line;
          photos = typeof getBaLinePhotos === 'function' ? getBaLinePhotos(line) : [];
        }
      }
    } catch (_e) {}
  }
  if (photos.length > 0 && typeof openFullscreenImageFromDataUrl === 'function') {
    openFullscreenImageFromDataUrl(photos[0]);
  } else {
    alert('Foto barang tidak tersedia di server.');
  }
}

async function openBaInboundFormModal(editId = '') {
  if (!canCurrentUserManageBaInbound()) { alert('Akses Rekap BA tidak tersedia untuk role Anda.'); return; }
  if (editId && typeof canCurrentUserVerifyBaInbound === 'function' && !canCurrentUserVerifyBaInbound()) {
    alert('Akses edit rincian dokumen BA tidak tersedia untuk role Anda.');
    return;
  }
  if (editId && typeof ensureBaDocPhotosLoaded === 'function') {
    await ensureBaDocPhotosLoaded(editId).catch(() => null);
  }
  baInboundEditTargetId = editId || '';
  const doc = editId ? baInboundDocuments.find(d => String(d.id) === String(editId)) : null;
  const form = getEl('formBaInboundModal');
  if (form) form.reset();
  getEl('baFormRecordId').value = doc ? doc.id : '';
  getEl('baFormTitle').textContent = doc ? 'Edit Dokumen BA Inbound' : 'Buat Dokumen BA Inbound';
  const allFormInputs = Array.from(form.querySelectorAll('input, select, textarea, button[type="submit"]'));
  allFormInputs.forEach(el => { el.disabled = false; });
  
  const dateValue = doc?.tanggal || getTodayDateStr();
  getEl('baInputTanggal').value = dateValue;
  if (getEl('baInputJenisKendaraan')) getEl('baInputJenisKendaraan').value = doc?.tipeKunjungan || 'Reguler';
  getEl('baInputAdmin').value = String(doc?.leaderInbound || 'CHAIRUL HITAMI').toUpperCase();

  const supplierValue = doc?.namaSupplier || '';
  populateBaSupplierDropdown(supplierValue);
  const supplierEl = getEl('baInputSupplier');
  if (supplierEl) supplierEl.value = String(supplierValue || '').toUpperCase();

  const picEl = getEl('baInputPicCheck');

  if (doc) {
    // Dokumen tersimpan: tampilkan seluruh armada supplier pada tanggal tersebut, dengan armada doc tercentang
    const allLinked = getLinkedArmadaForBa(supplierValue, dateValue);
    const combined = [...allLinked];
    (doc.armada || []).forEach(da => {
      const exists = combined.some(r => (r.id && r.id === da.gateInId) || (r.noPolisi && r.noPolisi === da.noPolisi));
      if (!exists) {
        combined.push({
          id: da.gateInId,
          gateInId: da.gateInId,
          noPolisi: da.noPolisi,
          noAntrian: da.noAntrian,
          tipeKendaraan: da.tipeKendaraan,
          namaDriver: da.namaDriver,
          noHpDriver: da.noHpDriver,
          waktuMasuk: da.waktuMasuk
        });
      }
    });

    const selectedSet = new Set((doc.armada || []).flatMap(a => [
      String(a.gateInId || '').trim(),
      String(a.id || '').trim(),
      String(a.noPolisi || '').trim().toUpperCase()
    ]).filter(Boolean));

    renderBaArmadaPreview(combined, selectedSet);
    if (picEl) {
      picEl.value = (doc.picInbound || []).join(', ');
      picEl.readOnly = true;
      picEl.classList.add('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
    }
  } else {
    // Dokumen baru: supplier + armada + PIC diambil dari data gate-in / unloading.
    refreshBaFormLinkedData(supplierValue);
  }

  const onDateChange = () => refreshBaFormLinkedData('');
  const onSupplierChange = () => refreshBaFormLinkedData(supplierEl ? supplierEl.value : '');
  if (getEl('baInputTanggal')) getEl('baInputTanggal').onchange = onDateChange;
  if (supplierEl) supplierEl.onchange = onSupplierChange;

  const lineHost = getEl('baLinesEditor');
  if (lineHost) lineHost.innerHTML = '';
  (doc?.lines?.length ? doc.lines : [{}]).forEach(addBaInboundLine);
  const modal = getEl('baInboundFormModal');
  modal?.classList.remove('hidden'); modal?.classList.add('flex');
}

// ============================================================================
// BARIS SKU BA — DROPDOWN KONDISI & KATEGORI BERGANTUNG (DEPENDENT DROPDOWN)
// ============================================================================

// Daftar kategori tolakan per kondisi barang (dropdowndependent), legacy alias & normalisasi
// didefinisikan secara global di core.js (BA_KATEGORI_BY_KONDISI, BA_KATEGORI_LEGACY_ALIAS, normalizeBaKategori).

// Membangun opsi <option> untuk dropdown kategori sesuai kondisi (+ Kategori Baru).
function buildBaKategoriOptions(kondisi, selected = '') {
  const predefined = BA_KATEGORI_BY_KONDISI[kondisi] || [];
  const stored = getStoredCustomBaKategori();
  const custom = Array.isArray(stored[kondisi]) ? stored[kondisi] : [];
  const allList = Array.from(new Set([...predefined, ...custom]));

  const sel = normalizeBaKategori(selected);
  if (sel && !allList.includes(sel) && sel !== '__NEW_CATEGORY__') {
    allList.push(sel);
  }

  return [`<option value="">Pilih Kategori</option>`]
    .concat(allList.map(v => `<option value="${escapeHtml(v)}" ${v === sel ? 'selected' : ''}>${escapeHtml(v)}</option>`))
    .concat([`<option value="__NEW_CATEGORY__" ${sel === '__NEW_CATEGORY__' ? 'selected' : ''}>+ Tambah Kategori Baru...</option>`])
    .join('');
}

function handleBaKategoriSelectChange(selectEl) {
  if (!selectEl) return;
  const row = selectEl.closest('.ba-line');
  if (!row) return;
  const customWrap = row.querySelector('.ba-new-kategori-input-wrap');
  const customInput = row.querySelector('[data-field="kategoriTolakanCustom"]');
  if (selectEl.value === '__NEW_CATEGORY__') {
    if (customWrap) customWrap.classList.remove('hidden');
    if (customInput) {
      customInput.focus();
      customInput.required = true;
    }
  } else {
    if (customWrap) customWrap.classList.add('hidden');
    if (customInput) {
      customInput.required = false;
      customInput.value = '';
    }
  }
}

// Memperbarui opsi dropdown kategori ketika kondisi barang berubah.
function syncBaKategoriDropdown(row) {
  if (!row) return;
  const kondisiEl = row.querySelector('[data-field="kondisiBarang"]');
  const kategoriEl = row.querySelector('[data-field="kategoriTolakan"]');
  const photoWrap = row.querySelector('.ba-line-photo-section');
  if (!kondisiEl) return;
  const kondisi = kondisiEl.value;

  if (kategoriEl) {
    kategoriEl.innerHTML = buildBaKategoriOptions(kondisi);
    const customWrap = row.querySelector('.ba-new-kategori-input-wrap');
    if (customWrap) customWrap.classList.add('hidden');
    const customInput = row.querySelector('[data-field="kategoriTolakanCustom"]');
    if (customInput) {
      customInput.required = false;
      customInput.value = '';
    }
  }

  // Request 7: Jika kondisi barang Good atau Barang Tidak Ada, sembunyikan foto & upload gambar
  if (photoWrap) {
    const shouldHide = (kondisi === 'Good' || kondisi === 'Barang Tidak Ada');
    photoWrap.classList.toggle('hidden', shouldHide);
  }
}

function addBaInboundLine(line = {}) {
  const host = getEl('baLinesEditor');
  if (!host) return;
  const row = document.createElement('div');
  row.className = 'ba-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 border border-slate-200 rounded-xl p-3 bg-slate-50 text-[11px]';
  const lineId = line.id || ('LINE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8));
  row.dataset.lineId = lineId;

  const existingPhotos = getBaLinePhotos(line);

  const kondisi = ['Barang Tidak Ada', 'Good', 'Damage'].includes(line.kondisiBarang) ? line.kondisiBarang : 'Good';
  const hidePhoto = (kondisi === 'Good' || kondisi === 'Barang Tidak Ada');

  const predefined = BA_KATEGORI_BY_KONDISI[kondisi] || [];
  const isCustomKat = line.kategoriTolakan && !predefined.includes(line.kategoriTolakan);

  row.innerHTML = `
    <label class="font-bold text-slate-600 uppercase">No. SJ/PO/DO
      <input data-field="noSj" required value="${escapeHtml(line.noSj || '')}" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold mt-1">
    </label>
    <label class="font-bold text-slate-600 uppercase">Kode Barang
      <input data-field="sku" required id="baSku_${lineId}" value="${escapeHtml(line.sku || '')}" placeholder="Masukkan kode barang" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold mt-1">
    </label>
    <label class="font-bold text-slate-600 uppercase sm:col-span-2">Deskripsi
      <input data-field="namaBarang" required value="${escapeHtml(line.namaBarang || '')}" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold mt-1">
    </label>
    <label class="font-bold text-slate-600 uppercase">Qty PCS
      <input data-field="qtyPcs" type="number" min="0" step="1" value="${Number(line.qtyPcs) || 0}" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold mt-1">
    </label>
    <label class="font-bold text-slate-600 uppercase">Kondisi Barang
      <select data-field="kondisiBarang" onchange="syncBaKategoriDropdown(this.closest('.ba-line'))" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white mt-1">
        ${['Barang Tidak Ada', 'Good', 'Damage'].map(v => `<option value="${v}" ${v === kondisi ? 'selected' : ''}>${v}</option>`).join('')}
      </select>
    </label>
    <div class="ba-kategori-wrap sm:col-span-2">
      <label class="font-bold text-slate-600 uppercase block">Kategori Tolakan
        <select data-field="kategoriTolakan" onchange="handleBaKategoriSelectChange(this)" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white mt-1">
          ${buildBaKategoriOptions(kondisi, line.kategoriTolakan)}
        </select>
      </label>
      <div class="ba-new-kategori-input-wrap ${isCustomKat ? '' : 'hidden'} mt-1.5">
        <input type="text" data-field="kategoriTolakanCustom" placeholder="Ketik nama kategori baru..."
          value="${isCustomKat ? escapeHtml(line.kategoriTolakan) : ''}"
          class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-teal-500 bg-teal-50/40 text-xs font-semibold focus:ring-2 focus:ring-teal-500 outline-none">
      </div>
    </div>
    <label class="font-bold text-slate-600 uppercase sm:col-span-3">Keterangan
      <input data-field="keterangan" value="${escapeHtml(line.keterangan || '')}" class="ba-line-input w-full px-2.5 py-1.5 rounded-lg border border-slate-300 mt-1">
    </label>
    <div class="flex items-end">
      <button type="button" onclick="this.closest('.ba-line').remove()" class="w-full px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100 transition">Hapus Baris</button>
    </div>
    <div class="ba-line-photo-section sm:col-span-2 lg:col-span-4 ${hidePhoto ? 'hidden' : ''} pt-2 border-t border-slate-200/80">
      <div class="font-bold text-slate-600 uppercase text-xs">Foto Barang (wajib untuk Barang Damage, Near Expired Date &lt;18 Bulan, dan Expired)</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
        <button type="button" onclick="triggerBaLineFileInput('baCam_${lineId}')" class="bg-[#1d236e] hover:bg-[#151a54] text-white text-[11px] font-bold py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer select-none text-center">
          <i class="fa-solid fa-camera pointer-events-none"></i> Kamera
        </button>
        <button type="button" onclick="triggerBaLineFileInput('baGal_${lineId}')" class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs select-none text-center">
          <i class="fa-solid fa-images text-indigo-600 pointer-events-none"></i> Pilih dari Galeri
        </button>
      </div>
      <input type="file" id="baCam_${lineId}" data-field="fotoBarangCamera" accept="image/*" capture="environment" multiple class="hidden" onchange="handleBaLinePhotosSelected(this, '${lineId}')">
      <input type="file" id="baGal_${lineId}" data-field="fotoBarang" accept="image/*" multiple class="hidden" onchange="handleBaLinePhotosSelected(this, '${lineId}')">
      <div class="ba-line-photo-preview grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-2">
        ${existingPhotos.map(p => `
          <div class="relative group">
            <img src="${p}" alt="Foto Barang" class="ba-line-photo-thumb h-16 w-full object-cover rounded-lg border border-slate-200 cursor-pointer" onclick="openFullscreenImageFromDataUrl(this.src)">
            <button type="button" onclick="removeBaLinePhoto(this)" class="absolute top-1 right-1 w-5 h-5 bg-rose-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center opacity-85 hover:opacity-100 shadow transition cursor-pointer" title="Hapus foto">&times;</button>
          </div>`).join('')}
      </div>
      <div class="ba-line-photo-counter text-[10px] font-bold text-slate-500 mt-1">${existingPhotos.length} foto dipilih</div>
      <input data-field="fotoBarangExisting" type="hidden" value="${escapeHtml(existingPhotos.join('||'))}">
    </div>`;
  host.appendChild(row);
}

// Trigger input file kamera / galeri secara eksplisit via JavaScript
function triggerBaLineFileInput(inputId) {
  if (!inputId) return;
  const input = document.getElementById(inputId);
  if (input) {
    try {
      input.value = '';
    } catch (_) {}
    input.click();
  }
}

// Menghapus foto dari baris SKU BA.
function removeBaLinePhoto(btn) {
  const container = btn.closest('.relative');
  const section = btn.closest('.ba-line-photo-section');
  if (!section || !container) return;
  const img = container.querySelector('img');
  const targetSrc = img ? img.src : '';
  container.remove();

  const hidden = section.querySelector('[data-field="fotoBarangExisting"]');
  if (hidden) {
    const list = hidden.value ? hidden.value.split('||').filter(Boolean) : [];
    const idx = list.indexOf(targetSrc);
    if (idx !== -1) list.splice(idx, 1);
    hidden.value = list.join('||');
    const counter = section.querySelector('.ba-line-photo-counter');
    if (counter) counter.textContent = `${list.length} foto dipilih`;
  }
}

// Menambahkan foto (kamera / galeri) ke baris SKU BA dengan optimasi kompresi canvas.
function handleBaLinePhotosSelected(input, rowOrId) {
  const row = (rowOrId && typeof rowOrId === 'string')
    ? document.querySelector(`.ba-line[data-line-id="${rowOrId}"]`)
    : (rowOrId || (input ? input.closest('.ba-line') : null));
  if (!row) return;
  const files = Array.from(input.files || []);
  if (!files.length) return;
  const preview = row.querySelector('.ba-line-photo-preview');
  const counter = row.querySelector('.ba-line-photo-counter');
  const hidden = row.querySelector('[data-field="fotoBarangExisting"]');

  const appendPhoto = (dataUrl) => {
    if (!dataUrl) return;
    if (preview) {
      const wrapper = document.createElement('div');
      wrapper.className = 'relative group';
      const img = document.createElement('img');
      img.src = dataUrl;
      img.alt = 'Foto Barang';
      img.className = 'ba-line-photo-thumb h-16 w-full object-cover rounded-lg border border-slate-200 cursor-pointer';
      img.setAttribute('onclick', 'openFullscreenImageFromDataUrl(this.src)');
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'absolute top-1 right-1 w-5 h-5 bg-rose-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center opacity-85 hover:opacity-100 shadow transition cursor-pointer';
      delBtn.title = 'Hapus foto';
      delBtn.innerHTML = '&times;';
      delBtn.onclick = function() { removeBaLinePhoto(this); };
      wrapper.appendChild(img);
      wrapper.appendChild(delBtn);
      preview.appendChild(wrapper);
    }
    if (hidden) {
      const current = hidden.value ? hidden.value.split('||').filter(Boolean) : [];
      current.push(dataUrl);
      hidden.value = current.join('||');
    }
    if (counter) {
      const total = hidden && hidden.value ? hidden.value.split('||').filter(Boolean).length : 0;
      counter.textContent = `${total} foto dipilih`;
    }
  };

  files.forEach(file => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDimension = 800;
        let w = img.naturalWidth || img.width || 800;
        let h = img.naturalHeight || img.height || 600;
        if (w > maxDimension || h > maxDimension) {
          if (w > h) {
            h = Math.round((h * maxDimension) / w);
            w = maxDimension;
          } else {
            w = Math.round((w * maxDimension) / h);
            h = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          appendPhoto(canvas.toDataURL('image/jpeg', 0.72));
        } else {
          appendPhoto(e.target.result);
        }
      };
      img.onerror = () => appendPhoto(e.target.result);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  input.value = '';
}

function closeBaInboundFormModal() { const modal=getEl('baInboundFormModal'); modal?.classList.add('hidden'); modal?.classList.remove('flex'); }

async function handleSaveBaInboundSubmit(event) {
  event.preventDefault();
  if (!canCurrentUserManageBaInbound()) { alert('Akses ditolak.'); return; }
  const prior = baInboundDocuments.find(d => String(d.id) === String(baInboundEditTargetId));
  if (!prior && (baInboundLegacyRecords || []).some(r => String(r.id) === String(baInboundEditTargetId))) {
    alert('Data legacy v1.5.1 bersifat hanya baca dan tidak dapat disimpan ke skema baru.');
    return;
  }

  const lines = [];
  for (const row of Array.from(document.querySelectorAll('.ba-line'))) {
    const obj = {};
    row.querySelectorAll('[data-field]').forEach(el => {
      const key = el.dataset.field;
      if (key === 'fotoBarangExisting' || key === 'fotoBarangCamera' || key === 'fotoBarang' || key === 'kategoriTolakanCustom') return;
      obj[key] = el.value;
    });

    // Custom Kategori handling
    const katSelect = row.querySelector('[data-field="kategoriTolakan"]');
    const customInput = row.querySelector('[data-field="kategoriTolakanCustom"]');
    let katVal = katSelect ? katSelect.value : '';
    if (katVal === '__NEW_CATEGORY__' || (customInput && customInput.value.trim())) {
      const typed = customInput ? customInput.value.trim() : '';
      if (typed) {
        katVal = typed;
        saveCustomBaKategori(obj.kondisiBarang || 'Good', typed);
      }
    }
    obj.kategoriTolakan = katVal;

    // Foto handling: jika Good atau Barang Tidak Ada, foto di-hide dan dikosongkan
    const kondisi = obj.kondisiBarang || 'Good';
    if (kondisi === 'Good' || kondisi === 'Barang Tidak Ada') {
      obj.fotoBarang = [];
    } else {
      const existingRaw = row.querySelector('[data-field="fotoBarangExisting"]')?.value || '';
      const photos = existingRaw.split('||').filter(p => p.startsWith('data:image'));
      obj.fotoBarang = photos;
    }

    lines.push(obj);
  }

  const supplier = getEl('baInputSupplier').value.trim().toUpperCase();
  const date = getEl('baInputTanggal').value;
  if (!supplier || !date) {
    alert('Tanggal inbound dan nama supplier wajib dipilih.');
    return;
  }

  const chks = Array.from(document.querySelectorAll('.ba-armada-chk:checked'));
  const allChks = document.querySelectorAll('.ba-armada-chk');
  if (allChks.length > 0 && chks.length === 0) {
    alert('Pilih minimal 1 armada inbound yang datang untuk dokumen BA ini.');
    return;
  }

  const selectedArmadas = chks.map(c => ({
    gateInId: c.dataset.id || c.value || '',
    noAntrian: c.dataset.antrian || '',
    noPolisi: c.dataset.nopol || '',
    tipeKendaraan: c.dataset.tipe || '',
    namaDriver: c.dataset.driver || '',
    noHpDriver: c.dataset.nohp || '',
    waktuMasuk: c.dataset.waktumasuk || ''
  }));

  const qcPics = dedupeNameList(chks.map(c => c.dataset.qc).filter(Boolean));
  const doc = {
    ...(prior || {}),
    id: prior?.id || ('BA-' + Date.now()),
    schemaVersion: 2,
    namaSupplier: supplier,
    tanggal: date,
    tipeKunjungan: getEl('baInputJenisKendaraan')?.value || prior?.tipeKunjungan || 'Reguler',
    armada: selectedArmadas.length ? selectedArmadas : (prior?.armada || []),
    picInbound: qcPics.length ? qcPics : (prior?.picInbound || (getEl('baInputPicCheck')?.value ? getEl('baInputPicCheck').value.split(',').map(s=>s.trim()).filter(Boolean) : [])),
    leaderInbound: (getEl('baInputAdmin')?.value?.trim() || 'CHAIRUL HITAMI').toUpperCase(),
    lines
  };

  try {
    await saveBaInboundRecordToDB6(doc);
    closeBaInboundFormModal();
    renderBaInboundSection();

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'UPDATE_BA',
        title: prior ? 'Update Dokumen BA Inbound' : 'Buat Berita Acara (BA) Baru',
        message: `Dokumen BA "${doc.namaSupplier}" (${doc.lines ? doc.lines.length : 0} SKU) berhasil disimpan.`,
        icon: 'fa-file-signature',
        badgeClass: 'bg-teal-100 text-teal-800'
      });
    }
  } catch (err) {
    alert(err.message || 'Gagal menyimpan BA.');
  }
}

async function handleDeleteBaInboundItem(id) {
  if (!canCurrentUserManageBaInbound()) return;
  const doc = (baInboundDocuments || []).find(d => String(d.id) === String(id));
  if (!await showCustomConfirm({title:'Hapus Dokumen BA',message:'Hapus dokumen BA beserta seluruh SKU-nya?',confirmText:'Hapus',cancelText:'Batal',isDanger:true})) return;
  try {
    await deleteBaInboundRecordFromDB6(id);
    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'DELETE_BA',
        title: 'Hapus Dokumen BA Inbound',
        message: `Dokumen BA "${doc ? doc.namaSupplier : id}" berhasil dihapus.`,
        icon: 'fa-trash-can',
        badgeClass: 'bg-rose-100 text-rose-800'
      });
    }
  } catch(err) { alert(err.message); }
}

function exportBaInboundToExcel() {
  const rows=[];
  (baInboundDocuments||[]).forEach(d=>(d.lines||[]).forEach(l=>rows.push({'SJ Number':l.noSj,'Nama Supplier':d.namaSupplier,'Type':d.tipeKunjungan,'Tanggal Inbound':d.tanggal,'Nama Driver':(d.armada||[]).map(v=>v.namaDriver).join(', '),'Nopol':(d.armada||[]).map(v=>v.noPolisi).join(', '),'KODE BARANG':l.sku,'Deskripsi':l.namaBarang,'Varian':l.varian,'Qty [PCS]':l.qtyPcs,'Kondisi Barang':l.kondisiBarang,'Kategori':l.kategoriTolakan,'Keterangan':l.keterangan,'Jumlah Foto':getBaLinePhotos(l).length,'PIC Inbound':(d.picInbound||[]).join(', '),'Leader Inbound':d.leaderInbound})));
  if (!rows.length) { alert('Belum ada data BA v1.5.1.'); return; }
  if (typeof XLSX !== 'undefined') { const ws=XLSX.utils.json_to_sheet(rows); const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Data_BA_Tolakan'); XLSX.writeFile(wb,`Rekap_Data_BA_Inbound_${getTodayDateStr()}.xlsx`); }
}

// Izin cetak PDF Berita Acara Inbound (status verifikasi tidak lagi menjadi syarat).
function canCurrentUserExportBaInboundPdf() {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  return typeof canCurrentUserExportPdf === 'function' ? canCurrentUserExportPdf() : !!perm.canExportPdf;
}

async function generateBaInboundPdfReportBySj(id, options = {}) {
  const doc = (baInboundDocuments || []).find(d => String(d.id) === String(id));
  if (!doc) { alert('Dokumen BA tidak ditemukan.'); return null; }
  if (!canCurrentUserExportBaInboundPdf()) { alert('Role Anda tidak memiliki izin cetak PDF.'); return null; }
  if (typeof ensureBaDocPhotosLoaded === 'function') {
    await ensureBaDocPhotosLoaded(doc.id).catch(() => null);
  }
  return buildAndDownloadTolakanBaPdf(doc, options);
}

let baInboundPreviewPdfBlobUrl = '';
let baInboundCurrentPreviewDocId = '';

async function previewBaInboundPdf(docId) {
  if (!canCurrentUserExportBaInboundPdf()) {
    alert('Role Anda tidak memiliki izin cetak PDF.');
    return;
  }
  const doc = (baInboundDocuments || []).find(d => String(d.id) === String(docId));
  if (!doc) {
    alert('Dokumen BA tidak ditemukan.');
    return;
  }
  const pdf = await generateBaInboundPdfReportBySj(docId, { returnDoc: true });
  if (!pdf) return;

  if (baInboundPreviewPdfBlobUrl) {
    try { URL.revokeObjectURL(baInboundPreviewPdfBlobUrl); } catch (e) {}
  }

  const blob = pdf.output('blob');
  baInboundPreviewPdfBlobUrl = URL.createObjectURL(blob);
  baInboundCurrentPreviewDocId = docId;

  const modal = getEl('baInboundPdfPreviewModal');
  const titleEl = getEl('baInboundPdfPreviewTitle');
  const frameEl = getEl('baInboundPdfPreviewIframe');

  if (titleEl) {
    titleEl.textContent = `Preview PDF BA Inbound: ${doc.namaSupplier || '-'} (${doc.tanggal || '-'})`;
  }
  if (frameEl) {
    frameEl.src = baInboundPreviewPdfBlobUrl;
  }
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeBaInboundPdfPreviewModal() {
  const modal = getEl('baInboundPdfPreviewModal');
  const frameEl = getEl('baInboundPdfPreviewIframe');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  if (frameEl) {
    frameEl.src = 'about:blank';
  }
  if (baInboundPreviewPdfBlobUrl) {
    try { URL.revokeObjectURL(baInboundPreviewPdfBlobUrl); } catch (e) {}
  }
  baInboundPreviewPdfBlobUrl = '';
  baInboundCurrentPreviewDocId = '';
}

function downloadCurrentPreviewBaInboundPdf() {
  if (baInboundCurrentPreviewDocId) {
    generateBaInboundPdfReportBySj(baInboundCurrentPreviewDocId);
  }
}

async function generateBaInboundPdfReportFromModalFiltered() {
  if (!canCurrentUserExportBaInboundPdf()) {
    alert('Akses Ditolak: Anda tidak memiliki izin untuk mengunduh Laporan PDF!');
    return;
  }
  const docs = getFilteredBaDocumentsForPdfModal();
  if (!docs.length) {
    alert('Tidak ada dokumen Berita Acara (BA) yang sesuai dengan filter saat ini.');
    return;
  }
  for (const d of docs) {
    if (d && d.id && typeof ensureBaDocPhotosLoaded === 'function') {
      await ensureBaDocPhotosLoaded(d.id).catch(() => null);
    }
    buildAndDownloadTolakanBaPdf(d);
  }
}

function generateBaInboundPdfReportFiltered() {
  generateBaInboundPdfReportFromModalFiltered();
}

// ============================================================================
// POIN 13: PDF BERITA ACARA (BA) INBOUND — LOGO + FOTO DI KOLOM "FOTO"
// ============================================================================

// Helper: mengambil daftar foto (data URL) dari satu baris SKU.
function getBaLinePhotos(line) {
  if (!line) return [];
  const list = [];
  if (Array.isArray(line.fotoBarang)) {
    list.push(...line.fotoBarang.filter(p => typeof p === 'string' && p.startsWith('data:image')));
  } else if (typeof line.fotoBarang === 'string') {
    const raw = line.fotoBarang.trim();
    if (raw.startsWith('data:image')) {
      list.push(raw);
    } else if (raw.startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          list.push(...parsed.filter(p => typeof p === 'string' && p.startsWith('data:image')));
        }
      } catch (_e) {}
    }
  }
  if (Array.isArray(line.fotoBarangExtra)) {
    list.push(...line.fotoBarangExtra.filter(p => typeof p === 'string' && p.startsWith('data:image')));
  }
  return list;
}

// Helper: menggambar logo Oxygen Commerce di kiri judul "BERITA ACARA".
function drawBaOxygenLogo(pdf, x, y, maxW, maxH) {
  const logoUrl = getOxygenHeaderLeftLogoDataUrl();
  if (logoUrl) {
    // Rasio logo resmi 1024x321 = 3.19003
    const w = Math.min(maxW, maxH * 3.19003);
    const h = w / 3.19003;
    try {
      pdf.addImage(logoUrl, 'PNG', x, y, w, h);
      return true;
    } catch (e) {
      // Lanjut ke fallback teks.
    }
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(70, 150, 216);
  pdf.text('OXYGEN', x, y + maxH / 2);
  pdf.setFontSize(6);
  pdf.setTextColor(30, 41, 59);
  pdf.text('C O M M E R C E', x + 2, y + maxH / 2 + 6);
  pdf.setTextColor(0, 0, 0);
  return false;
}

// Helper: menggambar foto kecil di dalam sel tabel (dipakai pada hook didDrawCell).
function drawBaPhotoInCell(pdf, cell, photos) {
  if (!pdf || !cell || !Array.isArray(photos) || !photos.length) return;
  const cellX = cell.x;
  const cellY = cell.y;
  const cellW = cell.width;
  const cellH = cell.height;
  const pad = 1.2;

  const availW = cellW - pad * 2;
  const availH = cellH - pad * 2;
  if (availW <= 2 || availH <= 2) return;

  // Hitung jumlah kolom foto: coba 2 kolom bila ruang cukup, selain itu 1 kolom.
  const perCol = photos.length > 1 && availW / 2 >= 6 ? 2 : 1;
  const rows = Math.ceil(photos.length / perCol);
  const cellWImg = availW / perCol;
  const cellHImg = Math.min(availH / rows, 14);
  if (cellWImg <= 2 || cellHImg <= 2) return;

  const drawn = photos.slice(0, 12);
  drawn.forEach((src, idx) => {
    const col = idx % perCol;
    const row = Math.floor(idx / perCol);
    const imgX = cellX + pad + col * cellWImg;
    const imgY = cellY + pad + row * cellHImg;
    // Rasio dijaga proporsional terhadap ukuran sel (gambar di-contain).
    try {
      const props = pdf.getImageProperties(src);
      const ratio = props && props.width ? props.height / props.width : 0.75;
      let w = cellWImg - 0.6;
      let h = w * ratio;
      if (h > cellHImg - 0.6) {
        h = cellHImg - 0.6;
        w = h / (ratio || 1);
      }
      if (w <= 1 || h <= 1) return;
      const offX = imgX + ((cellWImg - 0.6) - w) / 2;
      const offY = imgY + ((cellHImg - 0.6) - h) / 2;
      pdf.addImage(src, 'JPEG', offX, offY, w, h);
    } catch (e) {
      // Gambar tidak bisa dirender — lewati tanpa menggagalkan PDF.
    }
  });
}

// Helper font Calibri / Helvetica (Fallback)
function setBaPdfFont(pdf, style = 'normal') {
  try {
    pdf.setFont('Calibri', style);
  } catch (e) {
    try {
      pdf.setFont('calibri', style);
    } catch (e2) {
      try {
        pdf.setFont('helvetica', style);
      } catch (e3) {}
    }
  }
}

// Format Tanggal Indonesia lengkap sampai Nama Hari (contoh: "Sabtu, 24 Oktober 2026")
function formatBaFullIndonesianDate(dateStr) {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  if (!dateStr || typeof dateStr !== 'string') {
    const now = new Date();
    return `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  }

  const parts = dateStr.trim().split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const dt = new Date(y, m, d);
    if (!isNaN(dt.getTime())) {
      return `${days[dt.getDay()]}, ${d} ${months[m]} ${y}`;
    }
  }

  const fallbackDate = new Date(dateStr);
  if (!isNaN(fallbackDate.getTime())) {
    return `${days[fallbackDate.getDay()]}, ${fallbackDate.getDate()} ${months[fallbackDate.getMonth()]} ${fallbackDate.getFullYear()}`;
  }

  return dateStr;
}

// Cetak baris label: value dengan titik dua terpisah dan sejajar (aligned colons), kata di samping kanan : dicetak BOLD
function drawBaAlignedKeyValueRow(pdf, label, value, xLabel = 10, xColon = 26, xValue = 29, y = 0, fontSize = 8.5) {
  pdf.setFontSize(fontSize);
  setBaPdfFont(pdf, 'normal');
  pdf.text(label, xLabel, y);
  pdf.text(':', xColon, y);
  setBaPdfFont(pdf, 'bold');
  pdf.text(String(value || '-'), xValue, y);
}

// Berikan tanda **bold** pada entitas khusus
function highlightBaKeyTerms(text, supplier = '') {
  let result = String(text || '');
  const terms = [
    'Jl. Wahab Affan No.35, RT 02/RW 02, Medan Satria, Kecamatan Medan Satria, Kota Bekasi',
    'PT. Gudang Packing Nusantara',
    'PT Gudang Packing Nusantara',
    'PT. Tirta Makmur Gemilang',
    'PT Tirta Makmur Gemilang',
    'PIHAK PERTAMA',
    'PIHAK KEDUA'
  ];
  if (supplier && supplier.trim()) {
    terms.unshift(supplier.trim());
  }

  for (const term of terms) {
    if (!term) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp('(?<!\\*\\*)' + escaped + '(?!\\*\\*)', 'g');
    result = result.replace(regex, '**' + term + '**');
  }
  return result;
}

// Cetak paragraf multiline dengan kata bold dan word-wrap proporsional
function drawBaFormattedParagraph(pdf, markdownText, startX, startY, maxWidth, lineHeight = 4.3, fontSize = 8.5) {
  pdf.setFontSize(fontSize);
  const parts = String(markdownText || '').split(/(\*\*[^*]+\*\*)/g);
  const segments = [];
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**')) {
      segments.push({ text: part.slice(2, -2), bold: true });
    } else {
      segments.push({ text: part, bold: false });
    }
  }

  const words = [];
  for (const seg of segments) {
    const rawTokens = seg.text.split(/(\s+)/);
    for (const tok of rawTokens) {
      if (!tok) continue;
      words.push({
        text: tok,
        isSpace: /^\s+$/.test(tok),
        bold: seg.bold
      });
    }
  }

  let currentX = startX;
  let currentY = startY;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.isSpace) {
      if (currentX === startX) continue;
      setBaPdfFont(pdf, 'normal');
      const spaceW = pdf.getTextWidth(' ');
      if (currentX + spaceW > startX + maxWidth) {
        currentX = startX;
        currentY += lineHeight;
      } else {
        currentX += spaceW;
      }
      continue;
    }

    setBaPdfFont(pdf, w.bold ? 'bold' : 'normal');
    const wordW = pdf.getTextWidth(w.text);

    if (currentX + wordW > startX + maxWidth && currentX > startX) {
      currentX = startX;
      currentY += lineHeight;
    }

    setBaPdfFont(pdf, w.bold ? 'bold' : 'normal');
    pdf.text(w.text, currentX, currentY);
    currentX += wordW;
  }

  return currentY;
}

function buildAndDownloadTolakanBaPdf(doc, options = {}) {
  if (typeof window.jspdf === 'undefined' || !window.jspdf.jsPDF) { alert('Pustaka jsPDF belum tersedia.'); return null; }
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageW = 210;
  const margin = 10;
  const supplier = doc.namaSupplier || '-';
  const date = doc.tanggal || '-';
  const rows = doc.lines || [];

  // Alias Calibri in font list so setFont('Calibri') is recognized natively
  try {
    if (pdf.internal && pdf.internal.fonts) {
      if (!pdf.internal.fonts['calibri']) pdf.internal.fonts['calibri'] = pdf.internal.fonts['helvetica'];
      if (!pdf.internal.fonts['Calibri']) pdf.internal.fonts['Calibri'] = pdf.internal.fonts['helvetica'];
    }
    const fl = typeof pdf.getFontList === 'function' ? pdf.getFontList() : null;
    if (fl) {
      if (!fl['calibri']) fl['calibri'] = ['normal', 'bold', 'italic', 'bolditalic'];
      if (!fl['Calibri']) fl['Calibri'] = ['normal', 'bold', 'italic', 'bolditalic'];
    }
  } catch (e) {}

  // Set initial font to Calibri
  setBaPdfFont(pdf, 'normal');

  // ---------- HEADER: LOGO OXYGEN COMMERCE DI KIRI JUDUL ----------
  drawBaOxygenLogo(pdf, margin, 9, 42, 12);

  setBaPdfFont(pdf, 'bold');
  pdf.setFontSize(15);
  pdf.text('BERITA ACARA', pageW / 2, 17, { align: 'center' });
  pdf.setFontSize(11);
  pdf.text('TOLAKAN BARANG INBOUND', pageW / 2, 23, { align: 'center' });
  pdf.setDrawColor(29, 35, 110);
  pdf.setLineWidth(0.5);
  pdf.line(margin, 28, pageW - margin, 28);

  // ---------- SUBHEADER: Supplier (titik dua sejajar vertikal dengan baris di bawahnya) ----------
  drawBaAlignedKeyValueRow(pdf, 'Supplier', supplier, margin, 26, 29, 34, 8.5);

  const vehicles = doc.armada || [];

  // Spasi setiap paragraf: jarak proporsional setelah subheader
  let y = 42;

  // Paragraf 1:
  const p1Text = highlightBaKeyTerms(
    'Bertempat di PT. Gudang Packing Nusantara yang beralamat di Jl. Wahab Affan No.35, RT 02/RW 02, Medan Satria, Kecamatan Medan Satria, Kota Bekasi. Kami yang bertanda tangan dibawah ini:'
  );
  y = drawBaFormattedParagraph(pdf, p1Text, margin, y, pageW - 2 * margin, 4.3, 8.5);

  // Spasi setiap paragraf
  y += 5;

  // Block PIHAK PERTAMA: Titik dua sejajar, kata di samping kanan : dibuat BOLD
  const picInboundText = (doc.picInbound || []).join(', ') || '-';
  drawBaAlignedKeyValueRow(pdf, 'Nama', picInboundText, margin, 26, 29, y, 8.5);
  y += 4.5;
  drawBaAlignedKeyValueRow(pdf, 'Posisi', 'QC Inbound', margin, 26, 29, y, 8.5);

  // Spasi setiap paragraf
  y += 5;

  // Paragraf 2:
  const p2Text = highlightBaKeyTerms(
    'Dalam Berita Acara ini bertindak untuk dan atas nama PT. Gudang Packing Nusantara yang mana selanjutnya disebut PIHAK PERTAMA.'
  );
  y = drawBaFormattedParagraph(pdf, p2Text, margin, y, pageW - 2 * margin, 4.3, 8.5);

  // Spasi setiap paragraf
  y += 5;

  // Block PIHAK KEDUA: Titik dua sejajar, kata di samping kanan : dibuat BOLD
  const driverNames = vehicles.map(v => v.namaDriver).filter(Boolean).join(', ') || '-';
  const nopols = vehicles.map(v => v.noPolisi).filter(Boolean).join(', ') || '-';
  drawBaAlignedKeyValueRow(pdf, 'Nama', driverNames, margin, 26, 29, y, 8.5);
  y += 4.5;
  drawBaAlignedKeyValueRow(pdf, 'Posisi', 'Driver', margin, 26, 29, y, 8.5);
  y += 4.5;
  drawBaAlignedKeyValueRow(pdf, 'Nopol', nopols, margin, 26, 29, y, 8.5);

  // Spasi setiap paragraf
  y += 5;

  // Paragraf 3:
  const supplierName = supplier && supplier !== '-' ? supplier : 'PT. Tirta Makmur Gemilang';
  const p3Raw = `Dalam Berita Acara ini bertindak untuk dan atas nama ${supplierName} yang mana selanjutnya akan disebut PIHAK KEDUA. Saat ini telah dilakukan serah terima barang dari PIHAK KEDUA Kepada PIHAK PERTAMA dengan detail sebagai berikut:`;
  const p3Text = highlightBaKeyTerms(p3Raw, supplierName);
  y = drawBaFormattedParagraph(pdf, p3Text, margin, y, pageW - 2 * margin, 4.3, 8.5);

  // Spasi sebelum tabel
  y += 5.5;

  // ---------- TABEL DETAIL SKU (NOMOR SJ, KODE BARANG, DESKRIPSI, KATEGORI, QTY, KETERANGAN, FOTO) ----------
  // Kolom isi dan header dibuat rata tengah (center) dan capslock semua
  const body = rows.map(r => [
    String(r.noSj || '-').trim().toUpperCase(),
    String(r.sku || '-').trim().toUpperCase(),
    String(r.namaBarang || '-').trim().toUpperCase(),
    String(r.kategoriTolakan || '').trim().toUpperCase(),
    String(r.qtyPcs ?? '-').trim(),
    String(r.keterangan || '-').trim().toUpperCase(),
    '' // Foto diisi melalui hook didDrawCell
  ]);

  const photosByRow = rows.map(r => getBaLinePhotos(r));

  if (typeof pdf.autoTable === 'function') {
    pdf.autoTable({
      startY: y,
      head: [['NOMOR SJ', 'KODE BARANG', 'DESKRIPSI', 'KATEGORI', 'QTY', 'KETERANGAN', 'FOTO']],
      body,
      theme: 'grid',
      tableLineColor: [35, 78, 160],
      tableLineWidth: 0.3,
      styles: {
        font: 'Calibri',
        fontSize: 7,
        cellPadding: 2,
        overflow: 'linebreak',
        halign: 'center',
        valign: 'middle',
        lineColor: [195, 205, 220],
        lineWidth: 0.25,
        textColor: [30, 41, 59]
      },
      headStyles: {
        font: 'Calibri',
        fontStyle: 'bold',
        fillColor: [35, 78, 160],
        textColor: 255,
        fontSize: 7.5,
        halign: 'center',
        valign: 'middle',
        lineColor: [20, 50, 110],
        lineWidth: 0.3
      },
      alternateRowStyles: {
        fillColor: [248, 250, 253]
      },
      columnStyles: {
        0: { cellWidth: 26, halign: 'center', valign: 'middle' },
        1: { cellWidth: 22, halign: 'center', valign: 'middle' },
        2: { cellWidth: 48, halign: 'center', valign: 'middle' },
        3: { cellWidth: 26, halign: 'center', valign: 'middle' },
        4: { cellWidth: 16, halign: 'center', valign: 'middle' },
        5: { cellWidth: 28, halign: 'center', valign: 'middle' },
        6: { cellWidth: 24, halign: 'center', valign: 'middle' }
      },
      didParseCell: (data) => {
        // Kolom Foto: kosongkan teks & beri tinggi minimum agar foto muat.
        if (data.section === 'body' && data.column.index === 6) {
          data.cell.styles.minCellHeight = 16;
        }
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          const photos = photosByRow[data.row.index] || [];
          drawBaPhotoInCell(pdf, data.cell, photos);
        }
      },
      margin: { left: margin, right: margin }
    });
    y = pdf.lastAutoTable.finalY + 6;
  } else {
    // Fallback tanpa autoTable: cetak ringkas per baris.
    pdf.setFontSize(7);
    for (const row of body) {
      if (y > 250) { pdf.addPage(); y = 15; }
      pdf.text(row.join(' | ').substring(0, 160), margin, y);
      y += 5;
    }
  }

  // Spasi dan Paragraf Penutup
  if (y > 235) { pdf.addPage(); y = 20; }
  const p4Text = highlightBaKeyTerms(
    'Demikian berita acara ini dibuat dengan sebenar benarnya, setelah penandatangan berita acara ini, maka semua barang yang tertera diatas akan menjadi tanggung jawab PIHAK KEDUA, serta akan digunakan sesuai kebutuhan.'
  );
  y = drawBaFormattedParagraph(pdf, p4Text, margin, y, pageW - 2 * margin, 4.3, 8.5);

  // Tanggal lengkap sampai Nama Hari di atas tulisan Diserahkan Oleh
  const fullDateText = formatBaFullIndonesianDate(date);
  y += 12;
  setBaPdfFont(pdf, 'bold');
  pdf.setFontSize(8.5);
  pdf.text(fullDateText, 172, y, { align: 'center' });

  // Letak kolom tanda tangan tetap seperti yang sudah ada
  y += 5;
  setBaPdfFont(pdf, 'normal');
  pdf.setFontSize(8.5);
  pdf.text('Diterima Oleh,', 38, y, { align: 'center' });
  pdf.text('Mengetahui,', 105, y, { align: 'center' });
  pdf.text('Diserahkan Oleh,', 172, y, { align: 'center' });

  y += 24;
  setBaPdfFont(pdf, 'bold');
  pdf.text((doc.picInbound || []).join(', ') || '-', 38, y, { align: 'center', maxWidth: 55 });
  const leaderCaps = String(doc.leaderInbound || 'CHAIRUL HITAMI').trim().toUpperCase() || '-';
  pdf.text(leaderCaps, 105, y, { align: 'center' });
  pdf.text(driverNames, 172, y, { align: 'center', maxWidth: 55 });

  y += 5;
  setBaPdfFont(pdf, 'bold');
  const driverNopolStr = nopols && nopols !== '-' ? `Driver - ${nopols}` : 'Driver';
  pdf.text('PIC Inbound', 38, y, { align: 'center' });
  pdf.text('Leader Inbound', 105, y, { align: 'center' });
  pdf.text(driverNopolStr, 172, y, { align: 'center' });

  if (options && options.returnDoc) {
    return pdf;
  }
  pdf.save(`BA_Tolakan_${supplier.replace(/\W+/g, '_')}_${date}.pdf`);
  return pdf;
}

// Explicit window bindings for inline HTML handlers & modules
if (typeof window !== 'undefined') {
  window.toggleAllBaArmada = toggleAllBaArmada;
  window.handleBaArmadaSelectionChange = handleBaArmadaSelectionChange;
  window.handleBaKategoriSelectChange = handleBaKategoriSelectChange;
  window.syncBaKategoriDropdown = syncBaKategoriDropdown;
  window.addBaInboundLine = addBaInboundLine;
  window.openBaInboundFormModal = openBaInboundFormModal;
  window.closeBaInboundFormModal = closeBaInboundFormModal;
  window.saveCustomBaKategori = saveCustomBaKategori;
  window.getStoredCustomBaKategori = getStoredCustomBaKategori;
  window.handlePdfBaDateModeChange = handlePdfBaDateModeChange;
  window.handleDeleteBaDateModeChange = handleDeleteBaDateModeChange;
  window.handleDeleteModalDateModeChange = handleDeleteModalDateModeChange;
  window.triggerBaLineFileInput = triggerBaLineFileInput;
  window.handleBaLinePhotosSelected = handleBaLinePhotosSelected;
  window.removeBaLinePhoto = removeBaLinePhoto;
  // Kelola & Hapus Data - Antrian & BA & Schedule & PDF
  window.switchDeleteModalTab = switchDeleteModalTab;
  window.renderDeleteInboundDataTable = renderDeleteInboundDataTable;
  window.toggleSelectAllDeleteRecords = toggleSelectAllDeleteRecords;
  window.toggleSelectSingleDeleteRecord = toggleSelectSingleDeleteRecord;
  window.handleDeleteSingleRecord = handleDeleteSingleRecord;
  window.handleResetSingleUnloading = handleResetSingleUnloading;
  window.handleExecuteBulkDeleteClick = handleExecuteBulkDeleteClick;
  window.handleExecuteBulkResetUnloadingClick = handleExecuteBulkResetUnloadingClick;
  window.handleDeleteScheduleDateModeChange = handleDeleteScheduleDateModeChange;
  window.renderDeleteScheduleInboundTable = renderDeleteScheduleInboundTable;
  window.toggleSelectAllDeleteScheduleRecords = toggleSelectAllDeleteScheduleRecords;
  window.toggleSelectSingleDeleteScheduleRecord = toggleSelectSingleDeleteScheduleRecord;
  window.handleDeleteSingleScheduleInDeleteModal = handleDeleteSingleScheduleInDeleteModal;
  window.handleExecuteBulkDeleteScheduleClick = handleExecuteBulkDeleteScheduleClick;
  window.handleDeletePdfDateModeChange = handleDeletePdfDateModeChange;
  window.renderDeletePdfTable = renderDeletePdfTable;
  window.toggleSelectAllDeletePdfRecords = toggleSelectAllDeletePdfRecords;
  window.toggleSelectSingleDeletePdfRecord = toggleSelectSingleDeletePdfRecord;
  window.handleDeleteSinglePdfInDeleteModal = handleDeleteSinglePdfInDeleteModal;
  window.handleExecuteBulkDeletePdfClick = handleExecuteBulkDeletePdfClick;
  window.drawBaOxygenLogo = drawBaOxygenLogo;
  window.viewBaLinePhotoLazy = viewBaLinePhotoLazy;
  window.previewBaInboundPdf = previewBaInboundPdf;
  window.closeBaInboundPdfPreviewModal = closeBaInboundPdfPreviewModal;
  window.downloadCurrentPreviewBaInboundPdf = downloadCurrentPreviewBaInboundPdf;
  window.generateBaInboundPdfReportBySj = generateBaInboundPdfReportBySj;
}


