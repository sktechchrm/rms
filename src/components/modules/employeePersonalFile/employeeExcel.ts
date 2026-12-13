// ─────────────────────────────────────────────────────────────────────────────
// employeeExcel.ts — Excel export AND import for the Employee Personal File module (same shape as maternityExcel.ts).
//   exportEmployeeList      : the filtered Statement, one row per record + a totals row.
//   exportEmployeeProfile   : one employee's full file as a Field / Label / Value sheet + Education + Previous Jobs sheets.
//                             (the same layout the importer reads, so an exported file can be corrected and imported back)
//   downloadEmployeeTemplate: the blank file to fill in.
//   Every file written here has ENGLISH headers in the same navy header style as the other modules (see finalSettlement/excelKit.ts;
//   needs `npm i exceljs`). The importer still understands Bangla, English and key names, with or without the * of a required column.
//   parseEmployeeWorkbook / readEmployeeFile : Excel → form values (see the IMPORT section below).
// Path: src/components/modules/employeePersonalFile/employeeExcel.ts
// ─────────────────────────────────────────────────────────────────────────────

import * as XLSX from 'xlsx';
import type { Workbook, Worksheet } from 'exceljs';
import type { EmployeeFormData } from './employee.types';
import type { EmployeeRow, FieldKind } from './employeeModel';
import { formatDMY, STATUS_STYLE, FIELD_DEFS, ENTRY_DEFS, REQUIRED_FIELDS } from './employeeModel';
import { newWorkbook, download, styleHeaderRow, thin, SOFT, NAVY, MONEY } from '../finalSettlement/excelKit';

const round2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;
const dateOrDash = (iso?: string): string => (iso ? formatDMY(iso) : '—');

/** One Statement column: header, width, how to read it from a row, and whether the totals row sums it. */
interface ListCol { head: string; width: number; value: (r: EmployeeRow, i: number) => string | number; sum?: boolean }

// The order here IS the column order of the sheet; headers, widths, rows and the totals row all come from this one list.
const LIST_COLS: ListCol[] = [
  { head: 'SL',                width: 5,  value: (_r, i) => i + 1 },
  { head: 'Card No',           width: 10, value: r => r.cardNo },
  { head: 'Name',              width: 24, value: r => r.name },
  { head: 'Name (English)',    width: 24, value: r => r.nameEn },
  { head: 'Designation',       width: 18, value: r => r.designation },
  { head: 'Section / Line',    width: 16, value: r => r.section },
  { head: 'Department',        width: 16, value: r => r.department },
  { head: 'Grade',             width: 8,  value: r => r.grade },
  { head: 'Father',            width: 20, value: r => r.father },
  { head: 'Mother',            width: 20, value: r => r.mother },
  { head: 'Date of Birth',     width: 13, value: r => dateOrDash(r.dob) },
  { head: 'Age',               width: 10, value: r => r.age },
  { head: 'Gender',            width: 9,  value: r => r.gender },
  { head: 'Blood Group',       width: 10, value: r => r.bloodGroup },
  { head: 'NID',               width: 18, value: r => r.nid },
  { head: 'Mobile',            width: 14, value: r => r.mobile },
  { head: 'Present District',  width: 16, value: r => r.presentDistrict },
  { head: 'Permanent District', width: 16, value: r => r.permanentDistrict },
  { head: 'Joining Date',      width: 13, value: r => dateOrDash(r.joining) },
  { head: 'Service',           width: 20, value: r => r.service },
  { head: 'Gross Salary',      width: 14, value: r => r.gross, sum: true },
  { head: 'File Status',       width: 12, value: r => STATUS_STYLE[r.status].label },
  { head: 'Fields Filled',     width: 12, value: r => `${r.filled}/${r.total}` },
  { head: 'Photo',             width: 8,  value: r => (r.hasPhoto ? 'Yes' : 'No') },
  { head: 'Missing',           width: 40, value: r => r.missing.join(', ') },
];

/** The filtered Statement: one row per record + a totals row. */
export async function exportEmployeeList(rows: EmployeeRow[], filename: string): Promise<void> {
  const wb = await newWorkbook();
  const ws = wb.addWorksheet('Employee Files', { views: [{ state: 'frozen', xSplit: 3, ySplit: 1 }] });
  LIST_COLS.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });
  styleHeaderRow(ws.addRow(LIST_COLS.map(c => c.head)));
  rows.forEach((r, i) => {
    const row = ws.addRow(LIST_COLS.map(c => c.value(r, i)));
    row.eachCell({ includeEmpty: true }, (cell, n) => {
      cell.border = { bottom: thin, right: thin };
      cell.alignment = { vertical: 'middle', horizontal: typeof cell.value === 'number' ? 'right' : 'left' };
      if (LIST_COLS[n - 1]?.sum) cell.numFmt = MONEY;
    });
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, rows.length + 1), column: LIST_COLS.length } };

  ws.addRow([]);
  const totals = ws.addRow(LIST_COLS.map(c =>
    c.head === 'Name' ? 'Total'
    : c.sum ? round2(rows.reduce((s, r, i) => s + (Number(c.value(r, i)) || 0), 0))
    : ''));
  totals.eachCell({ includeEmpty: true }, (cell, n) => {
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
    cell.border = { top: { style: 'medium', color: { argb: NAVY } } };
    if (LIST_COLS[n - 1]?.sum) { cell.numFmt = MONEY; cell.alignment = { horizontal: 'right' }; }
  });
  await download(wb, filename);
}

// ─── Template + profile export ───────────────────────────────────────────────

const REQUIRED = new Set(REQUIRED_FIELDS.map(f => f.key));
const FIELD_HEAD = ['Field', 'Label', 'Value', 'Note', 'Section'];
/** English header text of a field; a required one ends with * (the importer ignores the star). */
const headOf = (d: { key: string; en: string }): string => (REQUIRED.has(d.key) ? `${d.en} *` : d.en);
const noteOf = (d: typeof FIELD_DEFS[number]): string =>
  [d.en, REQUIRED.has(d.key) ? 'Required' : '', d.kind === 'date' ? 'Date: dd-mm-yyyy or yyyy-mm-dd' : d.kind === 'mobile' ? '11 digits' : '', d.note ?? '']
    .filter(Boolean).join(' · ');

type Cell = string | number;
/** One sheet: navy English header row (frozen), thin lines, given column widths. */
function sheetOf(wb: Workbook, name: string, head: string[], rows: Cell[][], widths: number[]): Worksheet {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  styleHeaderRow(ws.addRow(head));
  rows.forEach(r => {
    const row = ws.addRow(r);
    row.eachCell({ includeEmpty: true }, (cell, n) => { if (n <= head.length) cell.border = { bottom: thin, right: thin }; });
  });
  return ws;
}

/** Field / Label / Value sheet: `values` fills the Value column (empty for the template). */
const fieldSheet = (wb: Workbook, values: Record<string, string>): Worksheet =>
  sheetOf(wb, 'Employee', FIELD_HEAD, FIELD_DEFS.map(d => [d.key, d.en, values[d.key] ?? '', noteOf(d), d.section]), [22, 34, 34, 60, 18]);
const entrySheet = (wb: Workbook, name: string, kind: 'education' | 'previous', rows: Record<string, string>[]): Worksheet => {
  const defs = ENTRY_DEFS[kind];
  return sheetOf(wb, name, defs.map(d => d.en), rows.map(r => defs.map(d => r[d.key] ?? '')), defs.map(() => 22));
};
const tableSheet = (wb: Workbook): Worksheet =>
  sheetOf(wb, 'Table', FIELD_DEFS.map(headOf), [], FIELD_DEFS.map(d => Math.max(14, headOf(d).length + 4)));

/** The blank file: Employee (one person) · Education · Previous Jobs · Table (many people, one row each). */
export async function downloadEmployeeTemplate(filename = 'Employee_Import_Template'): Promise<void> {
  const wb = await newWorkbook();
  fieldSheet(wb, {});
  entrySheet(wb, 'Education', 'education', []);
  entrySheet(wb, 'Previous Jobs', 'previous', []);
  tableSheet(wb);
  await download(wb, filename);
}

/** One employee's file (photo data is left out) in the same layout the importer reads. */
export async function exportEmployeeProfile(f: EmployeeFormData, filename: string): Promise<void> {
  const flat = f as unknown as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const d of FIELD_DEFS) { const v = flat[d.key]; if (v !== null && v !== undefined && typeof v !== 'object') values[d.key] = String(v); }
  const wb = await newWorkbook();
  fieldSheet(wb, values);
  entrySheet(wb, 'Education', 'education', (f.educationHistory ?? []) as unknown as Record<string, string>[]);
  entrySheet(wb, 'Previous Jobs', 'previous', (f.previousJobs ?? []) as unknown as Record<string, string>[]);
  await download(wb, filename);
}

// ─── IMPORT ──────────────────────────────────────────────────────────────────
// Reads an Excel file into form values. Two layouts are understood (any sheet, the first one that has data wins):
//   Field / Value : a column "Field" (or "Label") and a column "Value", one field per row  → ONE employee   (the template, the export)
//   Table         : a header row of field names, one employee per row                       → MANY employees (the user picks one)
// Column names may be the field key (fullName), the Bangla caption or the English caption — spacing and case do not matter.
// Sheets called Education / শিক্ষা and Previous Jobs / অভিজ্ঞতা fill the two tables:
//   · a file with ONE employee: every row of those sheets belongs to that employee;
//   · a file with MANY employees: each row carries the employee's Card No (or ID No) in its first column, so any number
//     of entries per employee works. Rows whose Card No matches nobody are reported in `notes`.
// Cells are cleaned up per field type (dates from Excel serials or dd-mm-yyyy, Bangla digits, gender / blood group words,
// mobile numbers that lost their leading 0 …). A cell that cannot be understood is NOT applied and is reported instead.

export interface ImportIssue { key: string; text: string }
export interface ImportedEmployee {
  label: string;                          // what the picker shows (name · card no)
  values: Record<string, string>;         // form key → cleaned value (blank cells are left out)
  issues: ImportIssue[];                  // cells skipped or worth a second look
  education: Record<string, string>[];
  previous: Record<string, string>[];
}
export interface ImportResult {
  employees: ImportedEmployee[];
  unknown: string[];                      // column / field names that matched nothing
  sheet: string;
  layout: 'field' | 'table';
  notes: string[];
  entrySheets: { education: boolean; previous: boolean };   // does the file have an Education / Previous Jobs sheet
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const asciiDigits = (s: string) => s.replace(/[০-৯]/g, d => String(BN_DIGITS.indexOf(d)));
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\s_\-().,:;'’"*/]+/g, '');
const pad2 = (x: number) => String(x).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => (y > 1900 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad2(m)}-${pad2(d)}` : '');

/** Excel serial / Date / text → yyyy-mm-dd ('' when it is not a date). */
function toIsoDate(raw: unknown): string {
  if (raw instanceof Date) return ymd(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  if (typeof raw === 'number') { const p = XLSX.SSF.parse_date_code(raw); return p ? ymd(p.y, p.m, p.d) : ''; }
  const t = asciiDigits(String(raw ?? '').trim());
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t);
  if (m) return ymd(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t);
  if (m) return ymd(Number(m[3]), Number(m[2]), Number(m[1]));
  return '';
}
/** A cell as plain text — big numbers (NID, account no) never turn into 1.2E+12. */
function cellText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') return Number.isFinite(raw) ? (Math.abs(raw) >= 1e15 ? raw.toLocaleString('fullwide', { useGrouping: false }) : String(raw)) : '';
  if (raw instanceof Date) return toIsoDate(raw);
  return String(raw).trim();
}

const GENDER: Record<string, string> = { male: 'Male', m: 'Male', পুরুষ: 'Male', ছেলে: 'Male', female: 'Female', f: 'Female', নারী: 'Female', মহিলা: 'Female', মেয়ে: 'Female', other: 'Other', তৃতীয়লিঙ্গ: 'Other', hijra: 'Other' };
const MARITAL: Record<string, string> = { single: 'Single', unmarried: 'Single', অবিবাহিত: 'Single', married: 'Married', বিবাহিত: 'Married', divorced: 'Divorced', তালাকপ্রাপ্ত: 'Divorced', তালাকপ্রাপ্তা: 'Divorced' };

// The two choices of the form that drive the appointment letter — only the EXACT option values work there, so words are mapped to them.
const OT: Record<string, string> = {
  'elegible': 'Elegible', 'eligible': 'Elegible', 'ot': 'Elegible', 'overtime': 'Elegible', 'ওভারটাইম': 'Elegible', 'yes': 'Elegible', 'হ্যাঁ': 'Elegible', 'হ্যা': 'Elegible',
  'ননওভারটাইম': 'নন ওভারটাইম', 'nonot': 'নন ওভারটাইম', 'nonovertime': 'নন ওভারটাইম', 'notot': 'নন ওভারটাইম', 'no': 'নন ওভারটাইম', 'না': 'নন ওভারটাইম',
};
const SCHEDULE: Record<string, string> = {
  'তফসিলক': 'তফসিল-ক', 'ক': 'তফসিল-ক', 'ka': 'তফসিল-ক', 'schedulek': 'তফসিল-ক', 'scheduleka': 'তফসিল-ক',
  'তফসিলখ': 'তফসিল-খ', 'খ': 'তফসিল-খ', 'kha': 'তফসিল-খ', 'schedulekha': 'তফসিল-খ',
  'তফসিলবহির্ভূত': 'তফসিল-বহির্ভূত', 'বহির্ভূত': 'তফসিল-বহির্ভূত', 'other': 'তফসিল-বহির্ভূত', 'others': 'তফসিল-বহির্ভূত', 'none': 'তফসিল-বহির্ভূত', 'scheduleother': 'তফসিল-বহির্ভূত', 'outside': 'তফসিল-বহির্ভূত',
};

/** Cleans ONE cell for its field type. `value` is '' when the cell cannot be used (then `warn` says why). */
export function normalizeCell(kind: FieldKind, raw: unknown): { value: string; warn?: string } {
  if (kind === 'date') {
    if (cellText(raw) === '') return { value: '' };
    const iso = toIsoDate(raw);
    return iso ? { value: iso } : { value: '', warn: 'তারিখ বোঝা যায়নি (dd-mm-yyyy ব্যবহার করুন)' };
  }
  const t = cellText(raw);
  if (t === '') return { value: '' };
  switch (kind) {
    case 'gender': { const g = GENDER[norm(t)]; return g ? { value: g } : { value: '', warn: `লিঙ্গ বোঝা যায়নি: ${t}` }; }
    case 'ot': { const o = OT[norm(t)]; return o ? { value: o } : { value: '', warn: `ওভারটাইম ক্যাটাগরি বোঝা যায়নি: ${t} (Elegible / নন ওভারটাইম)` }; }
    case 'schedule': { const c = SCHEDULE[norm(t)]; return c ? { value: c } : { value: '', warn: `মজুরি তফসিল বোঝা যায়নি: ${t} (তফসিল-ক / তফসিল-খ / তফসিল-বহির্ভূত)` }; }
    case 'marital': { const m = MARITAL[norm(t)]; return m ? { value: m } : { value: '', warn: `বৈবাহিক অবস্থা বোঝা যায়নি: ${t}` }; }
    case 'blood': {
      const b = t.toUpperCase().replace(/\s/g, '').replace(/POSITIVE|\+VE|পজিটিভ/g, '+').replace(/NEGATIVE|-VE|নেগেটিভ/g, '-').replace(/[()]/g, '');
      return /^(A|B|AB|O)[+-]$/.test(b) ? { value: b } : { value: '', warn: `রক্তের গ্রুপ বোঝা যায়নি: ${t}` };
    }
    case 'mobile': {
      const d = asciiDigits(t).replace(/\D/g, '');
      const v = d.length === 10 && d.startsWith('1') ? `0${d}` : d;       // the spreadsheet dropped the leading 0
      return v.length === 11 ? { value: v } : { value: v || t, warn: 'মোবাইল নম্বর ১১ ডিজিটের নয়' };
    }
    case 'number': { const x = parseFloat(asciiDigits(t).replace(/,/g, '')); return Number.isFinite(x) ? { value: String(x) } : { value: '', warn: `সংখ্যা বোঝা যায়নি: ${t}` }; }
    case 'email': return t.includes('@') ? { value: t } : { value: t, warn: 'ইমেইল ঠিকানা সঠিক নয়' };
    default: return { value: t };
  }
}

// header text → field definition (key, Bangla and English captions, plus a few common short names)
const ALIASES: Record<string, string> = {
  name: 'fullName', employeename: 'fullName', নাম: 'fullName', card: 'cardNo', cardnumber: 'cardNo', কার্ড: 'cardNo', id: 'idNo',
  phone: 'mobile', mobileno: 'mobile', মোবাইল: 'mobile', dob: 'dateOfBirth', birthdate: 'dateOfBirth', joining: 'joiningDate', doj: 'joiningDate',
  dateofjoining: 'joiningDate', salary: 'grossSalary', gross: 'grossSalary', section: 'sectionLine', line: 'sectionLine',
};
const fieldIndex = (() => {
  const m = new Map<string, typeof FIELD_DEFS[number]>();
  for (const d of FIELD_DEFS) for (const k of [d.key, d.bn, d.en]) m.set(norm(k), d);
  for (const [a, key] of Object.entries(ALIASES)) { const d = FIELD_DEFS.find(x => x.key === key); if (d && !m.has(norm(a))) m.set(norm(a), d); }
  return m;
})();
const entryIndex = (kind: 'education' | 'previous') => {
  const m = new Map<string, typeof ENTRY_DEFS.education[number]>();
  for (const d of ENTRY_DEFS[kind]) for (const k of [d.key, d.bn, d.en]) m.set(norm(k), d);
  return m;
};

type Grid = unknown[][];
const sheetRows = (ws: XLSX.WorkSheet): Grid => XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
const blankRow = (r: unknown[]) => r.every(c => cellText(c) === '');

/** Header names that mark the column linking an entry row to its employee (many-employee files). */
const LINK_HEADERS = new Set(['cardno', 'card', 'কার্ডনং', 'কার্ড', 'idno', 'id', 'আইডিনং', 'আইডি']);

/** One Education / Previous Jobs sheet → its rows (each with the Card No / ID No it belongs to, when the sheet has that column). */
function parseEntrySheet(rows: Grid, kind: 'education' | 'previous'): { entries: { link: string; data: Record<string, string> }[]; hasLink: boolean } {
  const idx = entryIndex(kind);
  const hi = rows.slice(0, 10).findIndex(r => r.filter(c => idx.has(norm(c))).length >= 2);
  if (hi < 0) return { entries: [], hasLink: false };
  const cols = rows[hi].map(c => idx.get(norm(c)));
  const linkAt = rows[hi].findIndex(c => LINK_HEADERS.has(norm(c)));
  const entries: { link: string; data: Record<string, string> }[] = [];
  for (const r of rows.slice(hi + 1)) {
    if (blankRow(r)) continue;
    const data: Record<string, string> = {};
    cols.forEach((d, i) => { if (d) { const v = d.kind === 'date' ? normalizeCell('date', r[i]).value : cellText(r[i]); if (v) data[d.key] = v; } });
    if (Object.keys(data).length) entries.push({ link: linkAt >= 0 ? cellText(r[linkAt]) : '', data });
  }
  return { entries, hasLink: linkAt >= 0 };
}
const parseEntries = (rows: Grid, kind: 'education' | 'previous'): Record<string, string>[] => parseEntrySheet(rows, kind).entries.map(e => e.data);

function finish(values: Record<string, string>, issues: ImportIssue[], fallback: string): ImportedEmployee {
  const name = values.fullNameBengali || values.fullName || '';
  return { label: [name || fallback, values.cardNo].filter(Boolean).join(' · '), values, issues, education: [], previous: [] };
}

/** Field / Value layout → one employee. */
function parseFieldSheet(rows: Grid): { emp: ImportedEmployee; unknown: string[] } | null {
  const hi = rows.slice(0, 10).findIndex(r => r.some(c => ['field', 'key', 'ঘর'].includes(norm(c))) && r.some(c => ['value', 'মান'].includes(norm(c))));
  if (hi < 0) return null;
  const head = rows[hi].map(norm);
  const kc = head.findIndex(h => h === 'field' || h === 'key' || h === 'ঘর'), vc = head.findIndex(h => h === 'value' || h === 'মান');
  const lc = head.findIndex(h => h === 'label');
  const values: Record<string, string> = {}, issues: ImportIssue[] = [], unknown: string[] = [];
  for (const r of rows.slice(hi + 1)) {
    const name = cellText(r[kc]) || (lc >= 0 ? cellText(r[lc]) : '');
    if (!name || cellText(r[vc]) === '') continue;
    const d = fieldIndex.get(norm(name)) ?? (lc >= 0 ? fieldIndex.get(norm(r[lc])) : undefined);
    if (!d) { unknown.push(name); continue; }
    const n = normalizeCell(d.kind, r[vc]);
    if (n.warn) issues.push({ key: d.key, text: n.warn });
    if (n.value !== '') values[d.key] = n.value;
  }
  return { emp: finish(values, issues, 'কর্মী'), unknown };
}

/** Table layout → one employee per row. */
function parseTableSheet(rows: Grid): { emps: ImportedEmployee[]; unknown: string[] } | null {
  const hi = rows.slice(0, 10).findIndex(r => r.filter(c => fieldIndex.has(norm(c))).length >= 2);
  if (hi < 0) return null;
  const cols = rows[hi].map(c => fieldIndex.get(norm(c)));
  const unknown = rows[hi].filter((c, i) => cellText(c) !== '' && !cols[i]).map(cellText);
  const emps: ImportedEmployee[] = [];
  rows.slice(hi + 1).forEach((r, ri) => {
    if (blankRow(r)) return;
    const values: Record<string, string> = {}, issues: ImportIssue[] = [];
    cols.forEach((d, i) => {
      if (!d) return;
      const n = normalizeCell(d.kind, r[i]);
      if (n.warn) issues.push({ key: d.key, text: n.warn });
      if (n.value !== '' && values[d.key] === undefined) values[d.key] = n.value;
    });
    if (Object.keys(values).length) emps.push(finish(values, issues, `সারি ${hi + ri + 2}`));
  });
  return { emps, unknown };
}

/** Pure: a workbook → what to put into the form. Throws a readable message when nothing usable is found. */
export function parseEmployeeWorkbook(wb: XLSX.WorkBook): ImportResult {
  const isEdu = (n: string) => /education|শিক্ষা/i.test(n), isPrev = (n: string) => /previous|experience|অভিজ্ঞতা/i.test(n);
  let result: ImportResult | null = null;
  for (const name of wb.SheetNames.filter(n => !isEdu(n) && !isPrev(n))) {
    const rows = sheetRows(wb.Sheets[name]);
    const fv = parseFieldSheet(rows);
    if (fv) {                                   // a Field / Value sheet: use it, or skip it when still blank (never read it as a table)
      if (Object.keys(fv.emp.values).length) { result = { employees: [fv.emp], unknown: fv.unknown, sheet: name, layout: 'field', notes: [], entrySheets: { education: false, previous: false } }; break; }
      continue;
    }
    const tb = parseTableSheet(rows);
    if (tb && tb.emps.length) { result = { employees: tb.emps, unknown: tb.unknown, sheet: name, layout: 'table', notes: [], entrySheets: { education: false, previous: false } }; break; }
  }
  if (!result) throw new Error('কোনো চেনা কলাম বা ঘর পাওয়া যায়নি — টেমপ্লেট ডাউনলোড করে সেটিতে তথ্য দিন।');

  const eduName = wb.SheetNames.find(isEdu), prevName = wb.SheetNames.find(isPrev);
  result.entrySheets = { education: Boolean(eduName), previous: Boolean(prevName) };
  if (result.employees.length === 1) {
    if (eduName) result.employees[0].education = parseEntries(sheetRows(wb.Sheets[eduName]), 'education');
    if (prevName) result.employees[0].previous = parseEntries(sheetRows(wb.Sheets[prevName]), 'previous');
  } else {
    // many employees: link every row to its employee by Card No (or ID No)
    const lookup = new Map<string, ImportedEmployee>();
    for (const e of result.employees) for (const k of [e.values.cardNo, e.values.idNo]) if (k && !lookup.has(norm(k))) lookup.set(norm(k), e);
    const attach = (name: string | undefined, kind: 'education' | 'previous', caption: string) => {
      if (!name) return;
      const sh = parseEntrySheet(sheetRows(wb.Sheets[name]), kind);
      if (sh.entries.length && !sh.hasLink) { result!.notes.push(`${caption} শিটে Card No কলাম নেই — কোন সারি কোন কর্মীর বোঝা যায়নি, শিটটি বাদ দেওয়া হয়েছে।`); return; }
      let lost = 0;
      for (const en of sh.entries) {
        const emp = en.link ? lookup.get(norm(en.link)) : undefined;
        if (!emp) { lost += 1; continue; }
        (kind === 'education' ? emp.education : emp.previous).push(en.data);
      }
      if (lost) result!.notes.push(`${caption} শিটের ${lost}টি সারি কোনো কর্মীর কার্ড নং / আইডি নং-এর সাথে মেলেনি (বাদ গেছে)।`);
    };
    attach(eduName, 'education', 'শিক্ষা (Education)');
    attach(prevName, 'previous', 'অভিজ্ঞতা (Previous Jobs)');
  }
  return result;
}

/** Reads an uploaded .xlsx / .xls / .csv file. */
export async function readEmployeeFile(file: File): Promise<ImportResult> {
  const buf = await file.arrayBuffer();
  return parseEmployeeWorkbook(XLSX.read(buf, { type: 'array' }));
}

// ─── Column-by-column import (the bulk import page) ──────────────────────────
// The user picks the columns and their order; the template / copied header row / pasted data all follow that order.

const defOf = (key: string) => FIELD_DEFS.find(d => d.key === key);

/** Blank template with only the chosen columns, in the chosen order (English navy header). */
export async function downloadColumnTemplate(keys: string[], filename = 'Employee_Import_Columns'): Promise<void> {
  const defs = keys.map(defOf).filter((d): d is typeof FIELD_DEFS[number] => !!d);
  const wb = await newWorkbook();
  sheetOf(wb, 'Table', defs.map(headOf), [], defs.map(d => Math.max(16, headOf(d).length + 4)));
  // one row per qualification / job, linked to the employee by Card No (the same number as in the Table sheet)
  for (const [name, kind] of [['Education', 'education'], ['Previous Jobs', 'previous']] as const) {
    const e = ENTRY_DEFS[kind];
    sheetOf(wb, name, ['Card No *', ...e.map(d => d.en)], [], [14, ...e.map(() => 22)]);
  }
  await download(wb, filename);
}

/** Pasted cells (tab separated, as copied from Excel; comma separated is accepted too) → one employee per line, by column position. */
export function parsePastedRows(text: string, keys: string[]): { employees: ImportedEmployee[]; headerSkipped: boolean } {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
  const delim = lines.some(l => l.includes('\t')) ? '\t' : ',';
  let grid = lines.map(l => l.split(delim));
  const defs = keys.map(defOf);
  const labels = defs.map(d => (d ? new Set([norm(d.bn), norm(d.en), norm(d.key)]) : new Set<string>()));
  const first = grid[0] ?? [];
  const headerSkipped = first.length > 0 && first.filter((c, i) => labels[i]?.has(norm(c))).length >= Math.max(1, Math.ceil(keys.length / 2));
  if (headerSkipped) grid = grid.slice(1);
  const employees: ImportedEmployee[] = [];
  grid.forEach((cells, ri) => {
    const values: Record<string, string> = {}, issues: ImportIssue[] = [];
    defs.forEach((d, i) => {
      if (!d) return;
      const n = normalizeCell(d.kind, (cells[i] ?? '').trim());
      if (n.warn) issues.push({ key: d.key, text: n.warn });
      if (n.value !== '') values[d.key] = n.value;
    });
    employees.push(finish(values, issues, `সারি ${ri + 1 + (headerSkipped ? 1 : 0)}`));
  });
  return { employees, headerSkipped };
}