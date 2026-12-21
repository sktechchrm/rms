// ─────────────────────────────────────────────────────────────────────────────
// riskExcelImport.ts — Excel template download + parsing for "Upload data by Excel".
// Path: src/components/modules/riskAssessment/riskExcelImport.ts
//
// One Excel row = one risk entry. Sheet "Risk Import".
// Required: Section, Identified Hazard, Likelihood (1–5), Severity (1–5).
// Section may be left blank on following rows → it repeats the row above.
// Likelihood / Severity accept 3, ৩ or "3 = Medium" / "৩ = মাঝারি".
// Dates accept dd-mm-yyyy, dd/mm/yyyy, yyyy-mm-dd or a real Excel date.
// Score and level are calculated here exactly as when saving from the form.
// ─────────────────────────────────────────────────────────────────────────────

import * as XLSX from 'xlsx';
import { parseScale, levelFromScore } from './types';

export const IMPORT_SHEET = 'Risk Import';

interface FieldDef {
  key: string;
  header: string;
  /** Normalised header fragments that identify this column. */
  tokens: string[];
  required?: boolean;
  width: number;
  example: [string | number, string | number];
}

const FIELDS: FieldDef[] = [
  { key: 'section',                      header: 'বিভাগ / ক্ষেত্র *',           tokens: ['বিভাগ', 'section', 'সেকশন'],            required: true, width: 16, example: ['সেলাই', ''] },
  { key: 'source',                       header: 'Risk Source / Activity',     tokens: ['source', 'activity', 'উৎস'],                    width: 24, example: ['সেলাই মেশিন পরিচালনা', 'কাপড় কাটার মেশিন পরিচালনা'] },
  { key: 'riskIdentification',           header: 'Identified Hazard *',        tokens: ['hazard', 'বিপদ'],             required: true, width: 28, example: ['সুঁই ফুটে আঙুল আহত হওয়া', 'ব্লেডে হাত কাটা'] },
  { key: 'impact',                       header: 'Possible Impact',            tokens: ['impact', 'প্রভাব'],                              width: 24, example: ['ছোটখাটো আঘাত', 'গুরুতর আঘাত'] },
  { key: 'remedy',                       header: 'Existing Controls',          tokens: ['existingcontrol', 'control', 'নিয়ন্ত্রণ'],        width: 26, example: ['নিডল গার্ড', 'ব্লেড গার্ড'] },
  { key: 'causeInvestigation',           header: 'Root Cause',                 tokens: ['rootcause', 'cause', 'মূলকারণ'],                  width: 24, example: ['গার্ড ব্যবহার না করা', 'প্রশিক্ষণের অভাব'] },
  { key: 'likelihood',                   header: 'Likelihood (1-5) *',         tokens: ['likelihood', 'সম্ভাবনা'],     required: true, width: 12, example: [3, 4] },
  { key: 'severity',                     header: 'Severity (1-5) *',           tokens: ['severity', 'তীব্রতা'],        required: true, width: 12, example: [2, 4] },
  { key: 'correctiveAction',             header: 'Corrective / Preventive Action', tokens: ['correctiveaction', 'preventive', 'সংশোধনমূলক'], width: 30, example: ['গার্ড বাধ্যতামূলক করা', 'সেফটি গ্লাভস সরবরাহ'] },
  { key: 'correctiveActionDate',         header: 'Action Date (dd-mm-yyyy)',   tokens: ['actiondate', 'তারিখ'],                           width: 16, example: ['31-01-2027', '15-02-2027'] },
  { key: 'responsiblePersonName',        header: 'Responsible Person',         tokens: ['responsiblename', 'responsibleperson', 'দায়িত্বপ্রাপ্ত'], width: 20, example: ['রহিম উদ্দিন', 'করিম হোসেন'] },
  { key: 'responsiblePersonDesignation', header: 'Designation',                tokens: ['designation', 'পদবি'],                           width: 16, example: ['সুপারভাইজার', 'প্রোডাকশন ম্যানেজার'] },
  { key: 'remarks',                      header: 'Remarks',                    tokens: ['remark', 'মন্তব্য'],                             width: 20, example: ['', ''] },
];

// ─── Template (styled with exceljs — loaded only when the button is clicked) ──

const NAVY = 'FF1E3A5F';    // required columns
const SLATE = 'FF64748B';   // optional columns
const ROWS_PREPARED = 500;  // rows that get dropdowns / date format

export async function downloadRiskTemplate(): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Risk Assessment';
  wb.created = new Date();

  // ── Sheet 1: Risk Import ──
  const ws = wb.addWorksheet(IMPORT_SHEET, {
    views: [{ state: 'frozen', ySplit: 1, showGridLines: false }],
    properties: { tabColor: { argb: NAVY } },
  });
  ws.columns = FIELDS.map(f => ({ header: f.header, key: f.key, width: f.width + 4 }));

  const hair = { style: 'thin' as const, color: { argb: 'FFCBD5E1' } };
  const box  = { top: hair, left: hair, bottom: hair, right: hair };

  // Header row: every column dark navy, white bold text (required columns carry a * in the title).
  const head = ws.getRow(1);
  head.height = 34;
  FIELDS.forEach((f, i) => {
    const c = head.getCell(i + 1);
    c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    const edge = { style: 'thin' as const, color: { argb: NAVY } };   // same colour as the fill → no white lines
    c.border = { top: edge, left: edge, bottom: edge, right: edge };
  });

  // Filter arrows on every header.
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: FIELDS.length } };

  // Two example rows (delete before filling in).
  const colOf = (key: string) => FIELDS.findIndex(f => f.key === key) + 1;
  const dateCol = colOf('correctiveActionDate');
  [0, 1].forEach(n => {
    const row = ws.addRow(FIELDS.map(f => f.example[n]));
    const d = row.getCell(dateCol);
    const [dd, mm, yyyy] = String(FIELDS[dateCol - 1].example[n]).split('-').map(Number);
    d.value = new Date(Date.UTC(yyyy, mm - 1, dd));
    row.eachCell({ includeEmpty: true }, c => {
      c.font = { name: 'Calibri', size: 10.5, italic: true, color: { argb: 'FF94A3B8' } };
    });
  });

  // Body look: light borders, wrapped text, date format, dropdowns.
  for (let r = 2; r <= ROWS_PREPARED; r++) {
    const row = ws.getRow(r);
    FIELDS.forEach((f, i) => {
      const c = row.getCell(i + 1);
      c.border = box;
      c.alignment = { vertical: 'top', wrapText: true, horizontal: f.key === 'likelihood' || f.key === 'severity' ? 'center' : 'left' };
      if (r > 3) c.font = { name: 'Calibri', size: 10.5 };
    });
    row.getCell(dateCol).numFmt = 'dd-mm-yyyy';
    row.getCell(dateCol).alignment = { vertical: 'top', horizontal: 'center' };
    for (const key of ['likelihood', 'severity']) {
      row.getCell(colOf(key)).dataValidation = {
        type: 'list', allowBlank: true, formulae: ['"1,2,3,4,5"'],
        showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid value', error: 'Choose a number from 1 to 5.',
      };
    }
    row.getCell(dateCol).dataValidation = {
      type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(Date.UTC(2000, 0, 1))],
      showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid date', error: 'Enter a valid date as dd-mm-yyyy.',
    };
  }

  // Hover notes on the scale columns.
  ws.getCell(1, colOf('likelihood')).note = '1 = অত্যন্ত কম\n2 = কম\n3 = মাঝারি\n4 = বেশি\n5 = অত্যন্ত বেশি';
  ws.getCell(1, colOf('severity')).note =
    '1 = সামান্য\n2 = ছোটখাটো আঘাত\n3 = চিকিৎসার প্রয়োজন\n4 = গুরুতর আঘাত\n5 = মৃত্যু বা একাধিক প্রাণহানির সম্ভাবনা';

  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

  // ── Sheet 2: Instructions ──
  const hs = wb.addWorksheet('Instructions', { views: [{ showGridLines: false }], properties: { tabColor: { argb: SLATE } } });
  hs.columns = [{ width: 4 }, { width: 24 }, { width: 100 }];
  const title = hs.getCell('B2');
  title.value = 'Risk Assessment — Excel import guide';
  title.font = { name: 'Calibri', size: 16, bold: true, color: { argb: NAVY } };
  hs.getRow(2).height = 26;

  const put = (r: number, label: string, textVal: string, fill?: { bg: string; fg: string }) => {
    const a = hs.getCell(r, 2); const b = hs.getCell(r, 3);
    a.value = label; b.value = textVal;
    a.font = { name: 'Calibri', size: 11, bold: true, color: { argb: fill?.fg ?? 'FF0F172A' } };
    if (fill) a.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill.bg } };
    b.font = { name: 'Calibri', size: 11, color: { argb: 'FF334155' } };
    a.alignment = { vertical: 'middle', horizontal: fill ? 'center' : 'left' };
    b.alignment = { vertical: 'middle', wrapText: true };
    a.border = box; b.border = box;
  };
  put(4,  'Header *',      'Columns marked with * are required — বিভাগ / ক্ষেত্র, Identified Hazard, Likelihood, Severity.', { bg: NAVY, fg: 'FFFFFFFF' });
  put(5,  'Header',        'Columns without * are optional.', { bg: NAVY, fg: 'FFFFFFFF' });
  put(6,  'How to fill',   'One row = one risk entry. Delete the two grey example rows first.');
  put(7,  'বিভাগ / ক্ষেত্র', 'May be left blank — it then repeats the বিভাগ / ক্ষেত্র of the row above.');
  put(8,  'Likelihood',    'Pick 1–5: 1 অত্যন্ত কম · 2 কম · 3 মাঝারি · 4 বেশি · 5 অত্যন্ত বেশি');
  put(9,  'Severity',      'Pick 1–5: 1 সামান্য · 2 ছোটখাটো আঘাত · 3 চিকিৎসার প্রয়োজন · 4 গুরুতর আঘাত · 5 মৃত্যু/প্রাণহানি');
  put(10, 'Action Date',   'dd-mm-yyyy (or a normal Excel date).');
  hs.getCell('B12').value = 'Risk level (calculated automatically = Likelihood × Severity)';
  hs.getCell('B12').font = { name: 'Calibri', size: 12, bold: true, color: { argb: NAVY } };
  put(13, 'নিম্ন',         'Score 1 – 4',   { bg: 'FF15803D', fg: 'FFFFFFFF' });
  put(14, 'মাঝারি',       'Score 5 – 9',   { bg: 'FFF59E0B', fg: 'FF1F2937' });
  put(15, 'উচ্চ',          'Score 10 – 16', { bg: 'FFDC2626', fg: 'FFFFFFFF' });
  put(16, 'অত্যন্ত উচ্চ', 'Score 17 – 25', { bg: 'FF7F1D1D', fg: 'FFFFFFFF' });

  // ── Download ──
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'RiskAssessment_Import_Template.xlsx';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Parsing ─────────────────────────────────────────────────────────────────

export interface ImportError { row: number; message: string }

export interface ParsedRiskImport {
  /** Records ready to save (same shape as the form's record, without prepared-by / date). */
  rows: Record<string, string>[];
  errors: ImportError[];
  /** Non-empty data rows found (valid + invalid). */
  totalRows: number;
}

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\s*()/_.:×=,-]/g, '');
const toEn = (s: string) => s.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
const text = (v: unknown) => String(v ?? '').trim();

function scaleFromCell(v: unknown): number | null {
  if (typeof v === 'number') return parseScale(v);
  const m = /^\s*([1-5])(?!\d)/.exec(toEn(text(v)));
  return m ? Number(m[1]) : null;
}

const pad = (n: number) => String(n).padStart(2, '0');
function validIso(y: number, m: number, d: number): string | null {
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** → ISO yyyy-mm-dd, '' for blank, or null when unreadable. */
function dateFromCell(v: unknown): string | null {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') {
    const p = XLSX.SSF.parse_date_code(v);
    return p ? validIso(p.y, p.m, p.d) : null;
  }
  const s = toEn(text(v));
  let m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return validIso(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return validIso(Number(m[1]), Number(m[2]), Number(m[3]));
  return null;
}

export async function parseRiskWorkbook(file: File): Promise<ParsedRiskImport> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames.includes(IMPORT_SHEET) ? IMPORT_SHEET : wb.SheetNames[0];
  const ws = sheetName ? wb.Sheets[sheetName] : undefined;
  if (!ws) throw new Error('The file has no sheets.');

  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
  if (grid.length === 0) throw new Error('The sheet is empty.');

  // Map each field to its column by header text.
  const headerRow = grid[0].map(norm);
  const col: Record<string, number> = {};
  for (const f of FIELDS) {
    const idx = headerRow.findIndex((h, i) => h && !Object.values(col).includes(i) && f.tokens.some(t => h.includes(norm(t))));
    if (idx >= 0) col[f.key] = idx;
  }
  const missing = FIELDS.filter(f => f.required && col[f.key] === undefined).map(f => f.header.replace(' *', ''));
  if (missing.length) {
    throw new Error(`Column(s) not found: ${missing.join(', ')}. Please use the downloaded template.`);
  }

  const cell = (r: unknown[], key: string) => (col[key] === undefined ? '' : r[col[key]]);

  const rows: Record<string, string>[] = [];
  const errors: ImportError[] = [];
  let totalRows = 0;
  let lastSection = '';

  for (let i = 1; i < grid.length; i++) {
    const r = grid[i];
    if (r.every(c => text(c) === '')) continue;
    totalRows += 1;
    const rowNo = i + 1;

    const section = text(cell(r, 'section')) || lastSection;
    if (text(cell(r, 'section'))) lastSection = section;

    const hazard = text(cell(r, 'riskIdentification'));
    const l = scaleFromCell(cell(r, 'likelihood'));
    const s = scaleFromCell(cell(r, 'severity'));
    const date = dateFromCell(cell(r, 'correctiveActionDate'));

    const problems: string[] = [];
    if (!section) problems.push('বিভাগ / ক্ষেত্র is missing');
    if (!hazard) problems.push('Identified Hazard is missing');
    if (!l) problems.push('Likelihood must be 1–5');
    if (!s) problems.push('Severity must be 1–5');
    if (date === null) problems.push('Action Date is not a valid date (use dd-mm-yyyy)');
    if (problems.length) { errors.push({ row: rowNo, message: problems.join('; ') }); continue; }

    const score = l! * s!;
    rows.push({
      section,
      source:                       text(cell(r, 'source')),
      riskIdentification:           hazard,
      impact:                       text(cell(r, 'impact')),
      remedy:                       text(cell(r, 'remedy')),
      causeInvestigation:           text(cell(r, 'causeInvestigation')),
      likelihood:                   String(l),
      severity:                     String(s),
      riskScore:                    String(score),
      riskLevel:                    levelFromScore(score),
      correctiveAction:             text(cell(r, 'correctiveAction')),
      correctiveActionDate:         date ?? '',
      responsiblePersonName:        text(cell(r, 'responsiblePersonName')),
      responsiblePersonDesignation: text(cell(r, 'responsiblePersonDesignation')),
      remarks:                      text(cell(r, 'remarks')),
    });
  }

  return { rows, errors, totalRows };
}