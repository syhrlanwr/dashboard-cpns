const numberFormatter = new Intl.NumberFormat('id-ID');
const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatNumber(value) {
  return numberFormatter.format(Number(value) || 0);
}

export function formatSalaryRange(min, max) {
  if (!min && !max) return 'Tidak dicantumkan';
  if (min && max && min !== max) {
    return `${currencyFormatter.format(min)} – ${currencyFormatter.format(max)}`;
  }
  return currencyFormatter.format(min || max);
}

export function formatTimestamp(ts) {
  if (!ts) return '-';
  return new Date(ts).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/**
 * Split multi-education strings separated by "|" (e.g. "S-1 AKUNTANSI | D-IV AKUNTANSI").
 */
export function splitEducationList(rawEducation) {
  if (!rawEducation) return [];
  return String(rawEducation)
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function extractEducationOptions(items) {
  const set = new Set();
  for (const item of items) {
    for (const edu of splitEducationList(item.nama_pendidikan)) {
      set.add(edu);
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'id'));
}

export function matchesEducation(rawEducation, selected, maxOtherMajors = null) {
  if (!selected) return true;
  const list = splitEducationList(rawEducation);
  if (!list.includes(selected)) return false;
  if (maxOtherMajors !== null && maxOtherMajors !== '' && !Number.isNaN(Number(maxOtherMajors))) {
    const limit = Math.max(0, Number(maxOtherMajors));
    return list.length <= 1 + limit;
  }
  return true;
}

function escapeCsvCell(value) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportFormasiCsv(items) {
  const headers = [
    'ID',
    'Kode Jabatan',
    'Nama Jabatan',
    'Instansi',
    'Jenis Pengadaan',
    'Jenis Formasi',
    'Kuota',
    'Lokasi Formasi',
    'Kualifikasi Pendidikan',
    'Usia Min',
    'Usia Max',
    'Penghasilan Min',
    'Penghasilan Max',
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.jabatan_kode,
      item.nama_jabatan,
      item.instansi,
      item.jenis_pengadaan,
      item.jenis_formasi,
      item.jumlah,
      item.lokasi_formasi,
      item.nama_pendidikan,
      item.usia_min,
      item.usia_max,
      item.penghasilan_min,
      item.penghasilan_max,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `formasi-casn-nasional-2026-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
