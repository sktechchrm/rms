// ─────────────────────────────────────────────────────────────────────────────
// disciplinaryExcel.ts — everything Excel for the Disciplinary Action module, in ONE file:
//   EXPORT  exportDisciplinaryList()      the filtered Statement, one row per case
//   IMPORT  downloadDisciplinaryTemplate() styled template (navy headers, filters, dropdowns, instructions)
//           parseDisciplinaryWorkbook()    reads the filled file → validated case records
// (merged from the old disciplinaryExcel.ts + disciplinaryExcelImport.ts)
//
// IMPORT rules — one Excel row = one case (all 6 steps on one line). Sheet "Disciplinary Import".
// Required: কর্মীর নাম, কার্ড নং, কারণ দর্শানোর তারিখ, অভিযোগ. Everything else is optional — fill only the steps the case reached.
// Cases already saved (same কার্ড নং + কারণ দর্শানোর তারিখ) are skipped by the Manager, never duplicated.
// Dates: dd-mm-yyyy / dd/mm/yyyy / yyyy-mm-dd or a real Excel date.
// কমিটির সদস্য: one member per line inside the cell — "নাম | কার্ড নং | পদবী | সেকশন".
// Long texts (অভিযোগ, সারাংশ, সুপারিশ, চূড়ান্ত সিদ্ধান্ত) are plain text; each line becomes a paragraph.
// Needs the `xlsx` package (export + reading) and `exceljs` (styled template) — npm i exceljs
// Path: src/components/modules/disciplinaryAction/disciplinaryExcel.ts
// ─────────────────────────────────────────────────────────────────────────────

import * as XLSX from 'xlsx';
import type { CaseRow } from './disciplinaryStatementModel';
import { STAGE_STYLE, PUNISHMENT_OPTIONS, formatDMY, summarize } from './disciplinaryStatementModel';
import { SUBJECT_OPTIONS } from './types';

// ═════════════════════════════════════════════════════════════════════════════
// EXPORT
// ═════════════════════════════════════════════════════════════════════════════

/** The filtered Statement: one row per case. Dates are dd-mm-yyyy; long texts are plain text (rich-text formatting removed). */
export function exportDisciplinaryList(rows: CaseRow[], filename: string): void {
  const head = ['SL', 'Ref No', 'Card No', 'Name', 'Designation', 'Section', 'Subject', 'Complaint',
    'Show-cause Date', 'Reply Due', 'Reply Date', 'Reply Status', 'Notice-2 Date', 'Committee (persons)', 'Committee Members', 'Notice-3 Date', 'Enquiry Limit',
    'Report Date', 'Report Summary', 'Recommendation', 'Final Decision', 'Punishment', 'Stage', 'Days Open', 'Alert'];
  const body = rows.map((r, i) => [
    i + 1, r.referenceNo, r.cardNo, r.name, r.designation, r.section, r.subject, r.complaint,
    formatDMY(r.showCause), formatDMY(r.replyDue.date), formatDMY(r.replyDate), r.replyStatus,
    formatDMY(r.notice2), r.memberCount || '', r.memberNames, formatDMY(r.notice3), formatDMY(r.enquiry.date),
    formatDMY(r.evaluationDate), r.reportSummary, r.recommendation, r.finalDecision, r.punishment,
    STAGE_STYLE[r.stage].label, r.daysOpen ?? '', r.overdue ? 'মেয়াদোত্তীর্ণ' : r.soon ? 'সময়সীমা ঘনিয়ে এসেছে' : '',
  ]);
  const s = summarize(rows);
  const foot: (string | number)[] = new Array(head.length).fill('');
  foot[3] = `Total ${s.count}`;
  foot[20] = `Decided: ${s.decided}`;
  foot[22] = `Closed: ${s.closed}`;
  foot[24] = `Overdue: ${s.overdue}`;
  const ws = XLSX.utils.aoa_to_sheet([head, ...body, [], foot]);
  ws['!cols'] = [5, 24, 10, 22, 18, 16, 26, 44, 13, 13, 13, 13, 13, 10, 30, 13, 13, 13, 44, 36, 36, 26, 22, 9, 22].map(wch => ({ wch }));
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: body.length, c: head.length - 1 } }) };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Disciplinary');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

// ═════════════════════════════════════════════════════════════════════════════
// IMPORT — template + parser
// ═════════════════════════════════════════════════════════════════════════════

export const IMPORT_SHEET = 'Disciplinary Import';
const REPLY_OPTIONS = ['সন্তোষজনক', 'অসন্তোষজনক'];

type Kind = 'text' | 'date' | 'long' | 'reply' | 'subject' | 'punishment' | 'count' | 'members';

interface FieldDef {
  key: string;
  header: string;
  /** Normalised header fragments that identify this column. */
  tokens: string[];
  kind: Kind;
  required?: boolean;
  width: number;
  /** Example for the two sample rows. */
  ex: [unknown, unknown];
}

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

const FIELDS: FieldDef[] = [
  { key: 'employeeName',  header: 'কর্মীর নাম *',            tokens: ['কর্মীরনাম', 'employeename'],            kind: 'text', required: true, width: 20, ex: ['রহিম উদ্দিন', 'করিম হোসেন'] },
  { key: 'cardNo',        header: 'কার্ড নং *',              tokens: ['কার্ডনং', 'cardno'],                    kind: 'text', required: true, width: 12, ex: ['1052', '2210'] },
  { key: 'designation',   header: 'পদবী',                    tokens: ['পদবী', 'designation'],                  kind: 'text', width: 16, ex: ['অপারেটর', 'ইস্ত্রিম্যান'] },
  { key: 'section',       header: 'সেকশন',                   tokens: ['সেকশন', 'section', 'বিভাগ'],            kind: 'text', width: 16, ex: ['সেলাই', 'ফিনিশিং'] },
  { key: 'joiningDate',   header: 'যোগদানের তারিখ',          tokens: ['যোগদান', 'joining'],                    kind: 'date', width: 16, ex: [d('2022-03-15'), d('2021-08-01')] },
  { key: 'showCauseDate', header: 'কারণ দর্শানোর তারিখ *',   tokens: ['কারণদর্শানোরতারিখ', 'showcausedate'],   kind: 'date', required: true, width: 20, ex: [d('2027-01-05'), d('2027-01-10')] },
  { key: 'subject',       header: 'বিষয়',                   tokens: ['বিষয়', 'subject'],                     kind: 'subject', width: 30, ex: [SUBJECT_OPTIONS[0], SUBJECT_OPTIONS[0]] },
  { key: 'complaint',     header: 'অভিযোগ *',                tokens: ['অভিযোগ', 'complaint'],                  kind: 'long', required: true, width: 46, ex: ['অনুমতি ছাড়া ০২ জানুয়ারি ২০২৭ ইং তারিখে কর্মস্থল ত্যাগ করেছেন।', 'কাজের সময় সহকর্মীর সাথে অসদাচরণ ও মারামারি করেছেন।'] },
  { key: 'replyDate',     header: 'জবাবের তারিখ',            tokens: ['জবাবেরতারিখ', 'replydate'],             kind: 'date', width: 16, ex: [d('2027-01-08'), d('2027-01-13')] },
  { key: 'replyStatus',   header: 'জবাবের অবস্থা',           tokens: ['জবাবেরঅবস্থা', 'replystatus'],          kind: 'reply', width: 16, ex: ['সন্তোষজনক', 'অসন্তোষজনক'] },
  { key: 'numberOfCommitteeMembers', header: 'কমিটি সদস্য সংখ্যা', tokens: ['কমিটিসদস্যসংখ্যা', 'সদস্যসংখ্যা'],  kind: 'count', width: 14, ex: ['', 3] },
  { key: 'notice2Date',   header: 'নোটিশ ২ তারিখ',           tokens: ['নোটিশ2তারিখ', 'notice2'],               kind: 'date', width: 16, ex: ['', d('2027-01-14')] },
  { key: 'committeeMembers', header: 'কমিটির সদস্য (প্রতি লাইনে একজন: নাম | কার্ড নং | পদবী | সেকশন)', tokens: ['কমিটিরসদস্য', 'committeemembers'], kind: 'members', width: 44,
    ex: ['', 'মাহবুব আলম | 3001 | এইচআর অফিসার | এইচআর\nসালমা খাতুন | 3002 | সুপারভাইজার | সেলাই\nজাহিদ হাসান | 3003 | ম্যানেজার | কোয়ালিটি'] },
  { key: 'notice3Date',   header: 'নোটিশ ৩ তারিখ',           tokens: ['নোটিশ3তারিখ', 'notice3'],               kind: 'date', width: 16, ex: ['', d('2027-01-20')] },
  { key: 'evaluationDate', header: 'প্রতিবেদনের তারিখ',      tokens: ['প্রতিবেদনেরতারিখ', 'evaluationdate', 'reportdate'], kind: 'date', width: 18, ex: ['', d('2027-03-10')] },
  { key: 'investigationReportSummary', header: 'সারাংশ (তদন্ত প্রতিবেদন)', tokens: ['সারাংশ', 'summary'],         kind: 'long', width: 46, ex: ['', 'সাক্ষীদের জবানবন্দি ও সিসিটিভি ফুটেজ পর্যালোচনায় অভিযোগ প্রমাণিত হয়েছে।'] },
  { key: 'recommendation', header: 'সুপারিশ',                tokens: ['সুপারিশ', 'recommendation'],            kind: 'long', width: 40, ex: ['', 'তদন্ত কমিটি চাকরি থেকে বরখাস্তের সুপারিশ করছে।'] },
  { key: 'finalDecision', header: 'চূড়ান্ত সিদ্ধান্ত',      tokens: ['চূড়ান্তসিদ্ধান্ত', 'finaldecision'],   kind: 'long', width: 40, ex: ['', 'কমিটির সুপারিশ অনুযায়ী অভিযুক্তকে চাকরি থেকে বরখাস্ত করা হলো।'] },
  { key: 'punishmentType', header: 'শাস্তি / দণ্ড',          tokens: ['শাস্তি', 'punishment'],                 kind: 'punishment', width: 30, ex: ['', PUNISHMENT_OPTIONS[0]] },
  { key: 'referenceNo',   header: 'সূত্র নং (ফাঁকা রাখলে স্বয়ংক্রিয়)', tokens: ['সূত্রনং', 'referenceno', 'refno'], kind: 'text', width: 22, ex: ['', ''] },
];

const NAVY = 'FF1E3A5F';
const ROWS_PREPARED = 500;

// ─── Template (styled with exceljs, loaded only when the button is clicked) ──

export async function downloadDisciplinaryTemplate(): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Disciplinary Action';
  wb.created = new Date();

  const ws = wb.addWorksheet(IMPORT_SHEET, {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 1, showGridLines: false }],
    properties: { tabColor: { argb: NAVY } },
  });
  ws.columns = FIELDS.map(f => ({ header: f.header, key: f.key, width: f.width + 4 }));

  const hair = { style: 'thin' as const, color: { argb: 'FFCBD5E1' } };
  const box  = { top: hair, left: hair, bottom: hair, right: hair };
  const navy = { style: 'thin' as const, color: { argb: NAVY } };

  const head = ws.getRow(1);
  head.height = 48;
  FIELDS.forEach((_f, i) => {
    const c = head.getCell(i + 1);
    c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = { top: navy, left: navy, bottom: navy, right: navy };
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: FIELDS.length } };

  // Two grey example rows (delete before filling in).
  [0, 1].forEach(n => {
    const row = ws.addRow(FIELDS.map(f => f.ex[n]));
    row.eachCell({ includeEmpty: true }, c => { c.font = { name: 'Calibri', size: 10.5, italic: true, color: { argb: 'FF94A3B8' } }; });
  });

  // Hidden list sheet feeding the dropdowns (the punishment texts are too long for an inline list).
  const lists = wb.addWorksheet('Lists', { state: 'hidden' });
  REPLY_OPTIONS.forEach((v, i) => { lists.getCell(i + 1, 1).value = v; });
  SUBJECT_OPTIONS.forEach((v, i) => { lists.getCell(i + 1, 2).value = v; });
  PUNISHMENT_OPTIONS.forEach((v, i) => { lists.getCell(i + 1, 3).value = v; });
  const ref = (col: string, n: number) => [`Lists!$${col}$1:$${col}$${n}`];

  const colOf = (key: string) => FIELDS.findIndex(f => f.key === key) + 1;
  for (let r = 2; r <= ROWS_PREPARED; r++) {
    const row = ws.getRow(r);
    FIELDS.forEach((f, i) => {
      const c = row.getCell(i + 1);
      c.border = box;
      c.alignment = { vertical: 'top', wrapText: true, horizontal: f.kind === 'date' || f.kind === 'count' ? 'center' : 'left' };
      if (r > 3) c.font = { name: 'Calibri', size: 10.5 };
      if (f.kind === 'date') {
        c.numFmt = 'dd-mm-yyyy';
        c.dataValidation = {
          type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(Date.UTC(2000, 0, 1))],
          showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid date', error: 'Enter a valid date as dd-mm-yyyy.',
        };
      }
    });
    const list = (key: string, formulae: string[], title: string) => {
      row.getCell(colOf(key)).dataValidation = {
        type: 'list', allowBlank: true, formulae, showErrorMessage: true, errorStyle: 'stop', errorTitle: title, error: 'Please pick a value from the list.',
      };
    };
    list('replyStatus', ref('A', REPLY_OPTIONS.length), 'জবাবের অবস্থা');
    list('subject', ref('B', SUBJECT_OPTIONS.length), 'বিষয়');
    list('punishmentType', ref('C', PUNISHMENT_OPTIONS.length), 'শাস্তি / দণ্ড');
    row.getCell(colOf('numberOfCommitteeMembers')).dataValidation = {
      type: 'whole', operator: 'between', allowBlank: true, formulae: [0, 99],
      showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid number', error: 'Enter a whole number.',
    };
  }
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

  // Instructions sheet
  const hs = wb.addWorksheet('Instructions', { views: [{ showGridLines: false }], properties: { tabColor: { argb: 'FF64748B' } } });
  hs.columns = [{ width: 4 }, { width: 28 }, { width: 100 }];
  const title = hs.getCell('B2');
  title.value = 'শৃঙ্খলামূলক ব্যবস্থা — Excel import guide';
  title.font = { name: 'Calibri', size: 16, bold: true, color: { argb: NAVY } };
  hs.getRow(2).height = 26;
  const put = (r: number, label: string, text: string, navyLabel = false) => {
    const a = hs.getCell(r, 2), b = hs.getCell(r, 3);
    a.value = label; b.value = text;
    a.font = { name: 'Calibri', size: 11, bold: true, color: { argb: navyLabel ? 'FFFFFFFF' : 'FF0F172A' } };
    if (navyLabel) a.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    b.font = { name: 'Calibri', size: 11, color: { argb: 'FF334155' } };
    a.alignment = { vertical: 'middle', horizontal: navyLabel ? 'center' : 'left', wrapText: true };
    b.alignment = { vertical: 'middle', wrapText: true };
    a.border = box; b.border = box;
  };
  put(4,  'হেডার *',            'যে কলামের নামে * আছে সেগুলো আবশ্যক: কর্মীর নাম, কার্ড নং, কারণ দর্শানোর তারিখ, অভিযোগ।', true);
  put(5,  'কীভাবে পূরণ করবেন', 'এক সারি = একটি কেস। ধূসর দুটি নমুনা সারি মুছে নিজের তথ্য দিন। কেস যতদূর এগিয়েছে ততটুকু ধাপের ঘরই পূরণ করুন।');
  put(6,  'তারিখ',               'dd-mm-yyyy (অথবা সাধারণ Excel তারিখ)।');
  put(7,  'জবাবের অবস্থা',       'তালিকা থেকে নির্বাচন করুন: সন্তোষজনক (কেস এখানেই সমাপ্ত) / অসন্তোষজনক (তদন্তে যাবে)।');
  put(8,  'কমিটির সদস্য',        'একই ঘরে প্রতি লাইনে একজন (Alt+Enter দিয়ে নতুন লাইন): নাম | কার্ড নং | পদবী | সেকশন। সদস্য সংখ্যা ফাঁকা থাকলে লাইন গুনে বসবে।');
  put(9,  'শাস্তি / দণ্ড',       'তালিকা থেকে নির্বাচন করুন — নোটিশ ৪-এ এই শাস্তিই ছাপা হবে।');
  put(10, 'সূত্র নং',            'ফাঁকা রাখলে সিস্টেম নিজে তৈরি করবে।');
  put(11, 'ডুপ্লিকেট',           'একই কার্ড নং ও কারণ দর্শানোর তারিখের কেস আগে থেকে থাকলে সেটি বাদ যাবে (নতুন করে যোগ হবে না)।');

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'Disciplinary_Import_Template.xlsx';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Parsing ─────────────────────────────────────────────────────────────────

export interface ImportError { row: number; message: string }

export interface ParsedDisciplinaryImport {
  /** Records ready to save (same keys as the form's saved record, before prepared-by / date). */
  rows: Record<string, string>[];
  errors: ImportError[];
  /** Non-empty data rows found (valid + invalid). */
  totalRows: number;
}

const BN = '০১২৩৪৫৬৭৮৯';
const toEn = (s: string) => s.replace(/[০-৯]/g, ch => String(BN.indexOf(ch)));
const norm = (s: unknown) => toEn(String(s ?? '').toLowerCase()).replace(/[\s*()/_.:|×=,।-]/g, '');
const text = (v: unknown) => String(v ?? '').trim();
const label = (f: FieldDef) => f.header.split('(')[0].replace('*', '').trim();

const pad = (n: number) => String(n).padStart(2, '0');
function validIso(y: number, m: number, dd: number): string | null {
  const dt = new Date(y, m - 1, dd);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== dd) return null;
  return `${y}-${pad(m)}-${pad(dd)}`;
}
/** → ISO yyyy-mm-dd, '' for blank, null when unreadable. */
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

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Plain multi-line text → the editor's HTML (one <div> per line). */
function toHtml(v: unknown): string {
  const t = text(v);
  if (!t) return '';
  return t.split(/\r?\n/).map(l => (l.trim() ? `<div>${esc(l.trim())}</div>` : '<div><br></div>')).join('');
}

function replyFrom(v: unknown): string | null {
  const s = text(v);
  if (!s) return '';
  const n = norm(s);
  if (n === norm('সন্তোষজনক') || n === 'satisfactory') return 'সন্তোষজনক';
  if (n === norm('অসন্তোষজনক') || n === 'unsatisfactory') return 'অসন্তোষজনক';
  return null;
}

export async function parseDisciplinaryWorkbook(file: File): Promise<ParsedDisciplinaryImport> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheetName = wb.SheetNames.includes(IMPORT_SHEET) ? IMPORT_SHEET : wb.SheetNames[0];
  const ws = sheetName ? wb.Sheets[sheetName] : undefined;
  if (!ws) throw new Error('The file has no sheets.');

  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
  if (grid.length === 0) throw new Error('The sheet is empty.');

  const headerRow = grid[0].map(norm);
  const col: Record<string, number> = {};
  for (const f of FIELDS) {
    const idx = headerRow.findIndex((h, i) => h && !Object.values(col).includes(i) && f.tokens.some(t => h.includes(norm(t))));
    if (idx >= 0) col[f.key] = idx;
  }
  const missing = FIELDS.filter(f => f.required && col[f.key] === undefined).map(label);
  if (missing.length) throw new Error(`Column(s) not found: ${missing.join(', ')}. Please use the downloaded template.`);

  const cell = (r: unknown[], key: string) => (col[key] === undefined ? '' : r[col[key]]);

  const rows: Record<string, string>[] = [];
  const errors: ImportError[] = [];
  const seenCase = new Map<string, number>();
  let totalRows = 0;

  for (let i = 1; i < grid.length; i++) {
    const r = grid[i];
    if (r.every(c => text(c) === '')) continue;
    totalRows += 1;
    const rowNo = i + 1;
    const problems: string[] = [];
    const out: Record<string, string> = {};

    for (const f of FIELDS) {
      const raw = cell(r, f.key);
      const v = text(raw);
      if (f.required && !v) { problems.push(`${label(f)} is missing`); continue; }
      switch (f.kind) {
        case 'date': {
          const iso = dateFromCell(raw);
          if (iso === null) problems.push(`${label(f)} is not a valid date (use dd-mm-yyyy)`); else out[f.key] = iso;
          break;
        }
        case 'long': out[f.key] = toHtml(raw); break;
        case 'reply': {
          const s = replyFrom(raw);
          if (s === null) problems.push(`${label(f)} must be সন্তোষজনক or অসন্তোষজনক`); else out[f.key] = s;
          break;
        }
        case 'subject': {
          if (!v) { out[f.key] = SUBJECT_OPTIONS[0]; break; }
          const hit = SUBJECT_OPTIONS.find(o => norm(o) === norm(v));
          if (hit) out[f.key] = hit; else problems.push(`${label(f)} is not one of the listed subjects`);
          break;
        }
        case 'punishment': {
          if (!v) { out[f.key] = ''; break; }
          const hit = PUNISHMENT_OPTIONS.find(o => norm(o) === norm(v));
          if (hit) out[f.key] = hit; else problems.push(`${label(f)} is not one of the listed options`);
          break;
        }
        case 'count': {
          const n = v === '' ? 0 : Number(toEn(v));
          if (!Number.isInteger(n) || n < 0 || n > 99) problems.push(`${label(f)} must be a whole number`); else out[f.key] = n ? String(n) : '';
          break;
        }
        case 'members': break; // handled below (needs the count)
        default: out[f.key] = v;
      }
    }

    // Committee members: one per line → JSON; the count follows the list when it is blank or too small.
    const lines = text(cell(r, 'committeeMembers')).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const members = lines.map((l, k) => {
      const p = l.split('|').map(x => x.trim());
      if (!p[0]) problems.push(`কমিটির সদস্য line ${k + 1} has no name`);
      return { slNo: k + 1, name: p[0] ?? '', cardNo: p[1] ?? '', designation: p[2] ?? '', section: p[3] ?? '' };
    });
    const count = Math.max(Number(out.numberOfCommitteeMembers) || 0, members.length);
    while (members.length < count) members.push({ slNo: members.length + 1, name: '', cardNo: '', designation: '', section: '' });
    out.numberOfCommitteeMembers = count ? String(count) : '';
    out.committeeMembersJson = JSON.stringify(members);

    // The same case twice in one file.
    if (!problems.length) {
      const key = `${out.cardNo}|${out.showCauseDate}`;
      const first = seenCase.get(key);
      if (first) problems.push(`same কার্ড নং and কারণ দর্শানোর তারিখ as row ${first}`);
      else seenCase.set(key, rowNo);
    }

    if (problems.length) { errors.push({ row: rowNo, message: problems.join('; ') }); continue; }
    rows.push(out);
  }

  return { rows, errors, totalRows };
}
