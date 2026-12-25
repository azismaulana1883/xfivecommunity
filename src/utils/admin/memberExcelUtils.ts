import type { Member } from '@/composables/admin/useAdminMembers';
import { getTesterDisplayName } from '@/data/testers';

export interface MemberFieldDefinition {
  key: string;
  label: string;
  aliases: string[];
  exportable?: boolean;
  importable?: boolean;
  defaultExport?: boolean;
  hint?: string;
}

export const MEMBER_FIELD_DEFINITIONS: MemberFieldDefinition[] = [
  {
    key: 'member_code',
    label: 'Kode Member (member_code)',
    aliases: ['kode member', 'member code', 'member_code', 'kode'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'Matching key utama; DB existing tetap dipertahankan',
  },
  {
    key: 'unique_code_edit',
    label: 'XFIVE Edit Key (unique_code_edit)',
    aliases: ['xfive edit', 'edit key', 'unique edit code', 'unique_code_edit', 'kode edit'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'Auto-generate X5-EDIT-XXXXXXXX jika kosong',
  },
  {
    key: 'name',
    label: 'Nama Lengkap (name)',
    aliases: ['nama', 'name', 'nama lengkap'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'nickname',
    label: 'Nickname AyoDance (nickname)',
    aliases: ['nickname', 'nick', 'nickname ayodance'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'Matching key #2 (UNI)',
  },
  {
    key: 'dob',
    label: 'Tanggal Lahir (dob)',
    aliases: ['tanggal lahir', 'dob', 'tgl lahir', 'birth date', 'ttl'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'email',
    label: 'Email Member (email)',
    aliases: ['email', 'email member', 'e-mail', 'alamat email', 'mail'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'Digunakan untuk pengiriman E-KTP Digital & E-Passport',
  },
  {
    key: 'whatsapp',
    label: 'Nomor WhatsApp (whatsapp)',
    aliases: ['nomor wa', 'nomor whatsapp', 'no wa', 'whatsapp', 'wa', 'no hp', 'hp', 'telepon', 'no telp'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'Format 628xxx (otomatis dinormalisasi dari 08xxx)',
  },
  {
    key: 'domisili',
    label: 'Domisili / Kota (domisili)',
    aliases: ['domisili', 'kota', 'asal', 'alamat'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'provinsi',
    label: 'Provinsi (provinsi)',
    aliases: ['provinsi', 'province'],
    exportable: true,
    importable: true,
    defaultExport: false,
  },
  {
    key: 'kabupaten_kota',
    label: 'Kabupaten / Kota (kabupaten_kota)',
    aliases: ['kabupaten_kota', 'kabupaten/kota', 'kabupaten', 'kota_kab'],
    exportable: true,
    importable: true,
    defaultExport: false,
  },
  {
    key: 'kecamatan',
    label: 'Kecamatan (kecamatan)',
    aliases: ['kecamatan'],
    exportable: true,
    importable: true,
    defaultExport: false,
  },
  {
    key: 'kelurahan_desa',
    label: 'Kelurahan / Desa (kelurahan_desa)',
    aliases: ['kelurahan_desa', 'kelurahan', 'desa'],
    exportable: true,
    importable: true,
    defaultExport: false,
  },
  {
    key: 'tester',
    label: 'Tester (tester)',
    aliases: ['tester', 'nama tester'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'Otomatis dikonversi ke kode tester',
  },
  {
    key: 'title',
    label: 'Jabatan / Title (title)',
    aliases: ['title', 'jabatan'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'category',
    label: 'Kategori Role (category)',
    aliases: ['category', 'kategori', 'role'],
    exportable: true,
    importable: true,
    defaultExport: true,
    hint: 'dewan staff / core member / member / alumni',
  },
  {
    key: 'gender',
    label: 'Gender (gender)',
    aliases: ['gender', 'jenis kelamin'],
    exportable: true,
    importable: true,
    defaultExport: false,
    hint: 'male / female / -',
  },
  {
    key: 'social_auto',
    label: 'Sosmed Auto-Deteksi (FB / IG)',
    aliases: ['username (fb/ig)', 'username fb/ig', 'fb/ig', 'sosmed', 'social'],
    exportable: false,
    importable: true,
    defaultExport: false,
    hint: 'Otomatis arahkan ke Facebook atau Instagram',
  },
  {
    key: 'instagram',
    label: 'Instagram (instagram)',
    aliases: ['instagram', 'ig'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'facebook',
    label: 'Facebook (facebook)',
    aliases: ['facebook', 'fb'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'twitter',
    label: 'Twitter / X (twitter)',
    aliases: ['twitter', 'x'],
    exportable: true,
    importable: true,
    defaultExport: false,
  },
  {
    key: 'quote',
    label: 'Quote (quote)',
    aliases: ['quote', 'quotes', 'motto'],
    exportable: true,
    importable: true,
    defaultExport: true,
  },
  {
    key: 'description',
    label: 'Deskripsi / Bio (description)',
    aliases: ['description', 'deskripsi', 'bio'],
    exportable: true,
    importable: true,
    defaultExport: false,
  },
  {
    key: 'slug',
    label: 'Slug Profil (slug)',
    aliases: ['slug'],
    exportable: true,
    importable: false,
    defaultExport: false,
  },
  {
    key: 'verified',
    label: 'Status Terverifikasi (verified)',
    aliases: ['verified', 'status'],
    exportable: true,
    importable: false,
    defaultExport: false,
  },
  {
    key: 'can_edit_full',
    label: 'Izin Edit Full (can_edit_full)',
    aliases: ['can_edit_full', 'izin edit'],
    exportable: true,
    importable: false,
    defaultExport: false,
  },
];

export const EXPORTABLE_MEMBER_FIELDS = MEMBER_FIELD_DEFINITIONS.filter((f) => f.exportable);
export const IMPORTABLE_MEMBER_FIELDS = MEMBER_FIELD_DEFINITIONS.filter((f) => f.importable);

export interface ParsedExcelCellRow {
  rowNumber: number;
  values: Record<string, string>;
  hasRedFill: boolean;
  hasOrangeMarker: boolean;
  skipReason: string;
  detectedFills: string[];
}

export interface ParsedMemberExcelResult {
  sheetName: string;
  headers: string[];
  sampleRow: Record<string, string>;
  rows: ParsedExcelCellRow[];
  redSkippedCount: number;
}

function normalizeHeaderName(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function autoDetectImportMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const usedTargets = new Set<string>();

  for (const h of headers) {
    const norm = normalizeHeaderName(h);
    if (!norm) {
      mapping[h] = '';
      continue;
    }

    const found = IMPORTABLE_MEMBER_FIELDS.find((def) => {
      if (usedTargets.has(def.key)) return false;
      return def.aliases.some((alias) => norm === alias || norm === def.key);
    });

    if (found) {
      mapping[h] = found.key;
      usedTargets.add(found.key);
    } else {
      mapping[h] = ''; // Abaikan kolom yg tidak ada di DB members (Timestamp, Nomor WA, Divisi, Email, dll.)
    }
  }

  return mapping;
}

function extractExcelCellText(rawValue: any): string {
  if (rawValue === null || rawValue === undefined) return '';
  if (rawValue instanceof Date && !Number.isNaN(rawValue.getTime())) {
    const y = rawValue.getUTCFullYear();
    const m = String(rawValue.getUTCMonth() + 1).padStart(2, '0');
    const d = String(rawValue.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof rawValue === 'object') {
    if (Array.isArray(rawValue.richText)) {
      return rawValue.richText.map((part: any) => part?.text || '').join('').trim();
    }
    if (rawValue.result !== undefined) {
      return extractExcelCellText(rawValue.result);
    }
    if (rawValue.text !== undefined) {
      return String(rawValue.text).trim();
    }
    if (rawValue.hyperlink !== undefined) {
      return String(rawValue.hyperlink).trim();
    }
  }
  return String(rawValue).trim();
}

function parseArgbToRgb(argb?: string): { r: number; g: number; b: number; hex: string } | null {
  if (!argb) return null;
  const cleaned = String(argb).replace('#', '').toUpperCase().trim();
  const hex6 = cleaned.length === 8 ? cleaned.slice(2) : cleaned.length === 6 ? cleaned : '';
  if (!/^[0-9A-F]{6}$/.test(hex6)) return null;
  return {
    r: parseInt(hex6.slice(0, 2), 16),
    g: parseInt(hex6.slice(2, 4), 16),
    b: parseInt(hex6.slice(4, 6), 16),
    hex: `#${hex6}`,
  };
}

function classifyCellFill(cell: any): { isRed: boolean; isOrangeMarker: boolean; hex: string | null } {
  const fill = cell?.fill;
  if (!fill || fill.type !== 'pattern' || fill.pattern === 'none') {
    return { isRed: false, isOrangeMarker: false, hex: null };
  }
  const argb = fill.fgColor?.argb || fill.bgColor?.argb;
  const rgb = parseArgbToRgb(argb);
  if (!rgb) return { isRed: false, isOrangeMarker: false, hex: null };

  // Merah tegas (contoh #FF0000)
  const isRed = rgb.r >= 200 && rgb.g <= 90 && rgb.b <= 90;
  // Oranye penanda Kode Member pada baris merah (contoh #EE822F), dibedakan dari kuning (#F2BA02)
  const isOrangeMarker = rgb.r >= 215 && rgb.g >= 95 && rgb.g <= 165 && rgb.b <= 85;
  return { isRed, isOrangeMarker, hex: rgb.hex };
}

export async function parseMemberExcelWithColors(file: File): Promise<ParsedMemberExcelResult> {
  const ExcelJSMod: any = await import('exceljs');
  const ExcelJS = ExcelJSMod.default || ExcelJSMod;

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const headerRow = worksheet.getRow(1);
  const colIndexToHeader = new Map<number, string>();
  const headers: string[] = [];

  headerRow.eachCell({ includeEmpty: false }, (cell: any, colNumber: number) => {
    const label = extractExcelCellText(cell.value);
    if (label) {
      colIndexToHeader.set(colNumber, label);
      headers.push(label);
    }
  });

  if (headers.length === 0) {
    throw new Error('Header pada baris 1 Excel kosong atau tidak terbaca.');
  }

  const rows: ParsedExcelCellRow[] = [];
  let sampleRow: Record<string, string> = {};
  let redSkippedCount = 0;

  worksheet.eachRow({ includeEmpty: false }, (row: any, rowNumber: number) => {
    if (rowNumber === 1) return;

    const values: Record<string, string> = {};
    let hasAnyValue = false;
    let hasRedFill = false;
    let hasOrangeMarker = false;
    const detectedFills = new Set<string>();

    for (const [colIdx, headerName] of colIndexToHeader.entries()) {
      const cell = row.getCell(colIdx);
      const val = extractExcelCellText(cell.value);
      values[headerName] = val;
      if (val) hasAnyValue = true;

      const fillInfo = classifyCellFill(cell);
      if (fillInfo.isRed) {
        hasRedFill = true;
        if (fillInfo.hex) detectedFills.add(fillInfo.hex);
      } else if (fillInfo.isOrangeMarker) {
        hasOrangeMarker = true;
        if (fillInfo.hex) detectedFills.add(fillInfo.hex);
      }
    }

    if (!hasAnyValue) return;

    const fillArr = Array.from(detectedFills);
    const isRedRow = hasRedFill || hasOrangeMarker;
    if (isRedRow) redSkippedCount++;

    if (Object.keys(sampleRow).length === 0) {
      sampleRow = values;
    }

    rows.push({
      rowNumber,
      values,
      hasRedFill,
      hasOrangeMarker,
      skipReason: isRedRow ? `Warna baris terdeteksi (${fillArr.join(', ')})` : '',
      detectedFills: fillArr,
    });
  });

  return {
    sheetName: worksheet.name || 'Sheet1',
    headers,
    sampleRow,
    rows,
    redSkippedCount,
  };
}

export interface ExportColumnSelection {
  key: string;
  headerLabel: string;
}

export async function exportMembersToExcel(
  membersList: Member[],
  columns: ExportColumnSelection[],
  filename: string
): Promise<void> {
  const ExcelJSMod: any = await import('exceljs');
  const ExcelJS = ExcelJSMod.default || ExcelJSMod;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'XFIVE Community Admin';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Data Members');

  sheet.columns = columns.map((c) => ({
    header: c.headerLabel,
    key: c.key,
    width: Math.max(16, Math.min(40, c.headerLabel.length + 6)),
  }));

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell: any) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F6FEB' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  for (const m of membersList) {
    const rowData: Record<string, any> = {};
    for (const col of columns) {
      let val: any = (m as any)[col.key];
      if (col.key === 'tester') {
        val = val ? getTesterDisplayName(val) : '-';
      } else if (col.key === 'verified' || col.key === 'can_edit_full') {
        val = val ? 'YA' : 'TIDAK';
      } else if (val === null || val === undefined || val === '') {
        val = '-';
      }
      rowData[col.key] = String(val);
    }

    const addedRow = sheet.addRow(rowData);
    addedRow.eachCell((cell: any) => {
      cell.numFmt = '@';
    });
  }

  // Sesuaikan lebar kolom berdasar isi data
  sheet.columns.forEach((col: any) => {
    let maxLen = String(col.header || '').length + 4;
    col.eachCell({ includeEmpty: false }, (cell: any, rowNum: number) => {
      if (rowNum === 1) return;
      const len = String(cell.value || '').length + 2;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(48, Math.max(14, maxLen));
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
