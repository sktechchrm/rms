// ─────────────────────────────────────────────────────────────────────────────
// maternityImport.ts — Excel import of MANY maternity records (the "Upload data by Excel" dialog: template → file → import).
// Path: src/components/modules/maternityBenefit/maternityImport.ts
//
//   · MAT_FIELDS        the columns that can be imported (Bangla + English caption, section, type)
//   · readMaternityFile                     the filled file → rows of cleaned values (header names: key, Bangla or English,
//                                           spaces / case / the * of a required column do not matter)
//   · importedForm / buildImportedRecord    one row → the form → the SAME saved record the form's Save writes
//   · downloadMaternityTemplate             the template: English navy header, 2 example rows (never imported), dropdowns
//
// Installments: a "1st / 2nd Inst. Paid Date" turns that installment into a PAID one (its amounts are calculated exactly as the
// form's Save does, from the row's wage and the installment's own month / days / earned-leave / others). Without a date the
// installment is not marked paid, but its inputs are kept as the draft.
// Cleaning of dates and numbers is the Employee import's normalizeCell (one rule everywhere).
// ─────────────────────────────────────────────────────────────────────────────

import * as XLSX from 'xlsx';
import type { AuthorizationState } from '../../common/AuthorizationBlock';
import type { MaternityFormData, MaternityInstallment } from './MaternityBenefitTypes';
import { STATIC_DATA, blankInstallmentDraft } from './MaternityBenefitTypes';
import { blankMaternity, computeMaternity, resolveMaternity, commitInstallment, todayIso } from './maternityModel';
import { buildMaternityRecord } from './maternityRecord';
import { normalizeCell } from '../employeePersonalFile/employeeExcel';
import { newWorkbook, download, styleHeaderRow, thin } from '../finalSettlement/excelKit';

export type MatKind = 'text' | 'date' | 'number' | 'month' | 'year' | 'unit';
export interface MatField { key: string; bn: string; en: string; section: string; kind: MatKind; note?: string }

const INST = (p: 'i1' | 'i2', bnN: string, enN: string): MatField[] => {
  const section = `${bnN} কিস্তি`;
  return [
    { key: `${p}Date`,        bn: `${bnN} কিস্তি — পরিশোধের তারিখ`,      en: `${enN} Inst. Paid Date`,         section, kind: 'date',   note: 'তারিখ দিলে কিস্তিটি পরিশোধিত ধরা হবে' },
    { key: `${p}Month`,       bn: `${bnN} কিস্তি — বর্তমান মাস`,         en: `${enN} Inst. Current Month`,     section, kind: 'month' },
    { key: `${p}Year`,        bn: `${bnN} কিস্তি — বর্তমান মাসের বছর`,   en: `${enN} Inst. Current Year`,      section, kind: 'year' },
    { key: `${p}WageDays`,    bn: `${bnN} কিস্তি — মজুরির দিন`,           en: `${enN} Inst. Wage Days`,         section, kind: 'number' },
    { key: `${p}ElDays`,      bn: `${bnN} কিস্তি — অর্জিত ছুটির দিন`,    en: `${enN} Inst. Earned Leave Days`, section, kind: 'number' },
    { key: `${p}OthersLabel`, bn: `${bnN} কিস্তি — অন্যান্যের বিবরণ`,     en: `${enN} Inst. Others Detail`,     section, kind: 'text' },
    { key: `${p}OthersValue`, bn: `${bnN} কিস্তি — অন্যান্যের সংখ্যা`,    en: `${enN} Inst. Others Value`,      section, kind: 'number' },
    { key: `${p}OthersType`,  bn: `${bnN} কিস্তি — অন্যান্যের ধরন`,       en: `${enN} Inst. Others Type`,       section, kind: 'unit',   note: 'দিন / টাকা' },
  ];
};

export const MAT_FIELDS: MatField[] = [
  { key: 'employeeName', bn: 'নাম', en: 'Name', section: 'কর্মীর তথ্য', kind: 'text' },
  { key: 'cardNo', bn: 'কার্ড নং', en: 'Card No', section: 'কর্মীর তথ্য', kind: 'text' },
  { key: 'designation', bn: 'পদবী / ক্যাটাগরি', en: 'Designation', section: 'কর্মীর তথ্য', kind: 'text' },
  { key: 'section', bn: 'সেকশন', en: 'Section', section: 'কর্মীর তথ্য', kind: 'text' },
  { key: 'aliveChildren', bn: 'জীবিত সন্তান সংখ্যা', en: 'Alive Children', section: 'কর্মীর তথ্য', kind: 'number' },
  { key: 'joiningDate', bn: 'যোগদানের তারিখ', en: 'Joining Date', section: 'তারিখ', kind: 'date', note: 'dd-mm-yyyy' },
  { key: 'maternityLeavenoticedDate', bn: 'নোটিশের তারিখ', en: 'Notice Date', section: 'তারিখ', kind: 'date' },
  { key: 'maternitySymptomDate', bn: 'প্রসূতি লক্ষণের তারিখ', en: 'Symptom Date', section: 'তারিখ', kind: 'date' },
  { key: 'possibleDeliveryDate', bn: 'সম্ভাব্য প্রসবের তারিখ', en: 'Expected Delivery Date', section: 'তারিখ', kind: 'date' },
  { key: 'totalMonthlyWage', bn: 'মোট মজুরি', en: 'Monthly Wage', section: 'মজুরি', kind: 'number' },
  { key: 'latestMonth', bn: 'সর্বশেষ মজুরির মাস', en: 'Wage Month', section: 'মজুরি', kind: 'month' },
  { key: 'latestYear', bn: 'সর্বশেষ মজুরির বছর', en: 'Wage Year', section: 'মজুরি', kind: 'year' },
  ...INST('i1', '১ম', '1st'),
  ...INST('i2', '২য়', '2nd'),
];
export const MAT_REQUIRED = new Set(['employeeName', 'joiningDate', 'possibleDeliveryDate', 'totalMonthlyWage']);
const DEF = new Map(MAT_FIELDS.map(d => [d.key, d]));

export interface ImportedMaternity { label: string; values: Record<string, string>; issues: { key: string; text: string }[] }
export interface MaternityImportResult { employees: ImportedMaternity[]; unknown: string[]; sheet: string }

// ─── cleaning ────────────────────────────────────────────────────────────────

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\s_\-().,:;'’"*/]+/g, '');
const BN = '০১২৩৪৫৬৭৮৯';
const ascii = (s: string) => s.replace(/[০-৯]/g, d => String(BN.indexOf(d)));
const plain = (raw: unknown): string => (raw === null || raw === undefined ? '' : raw instanceof Date ? '' : String(raw).trim());

const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthOf = (raw: unknown): string => {
  const t = norm(ascii(plain(raw)));
  if (!t) return '';
  const bn = STATIC_DATA.bengaliMonths.find(m => norm(m) === t); if (bn) return bn;
  const num = parseInt(t, 10);
  if (/^\d{1,2}$/.test(t) && num >= 1 && num <= 12) return STATIC_DATA.bengaliMonths[num - 1];
  const i = EN_MONTHS.findIndex(m => t.startsWith(m));
  return i >= 0 ? STATIC_DATA.bengaliMonths[i] : '';
};

export function cleanMatCell(kind: MatKind, raw: unknown): { value: string; warn?: string } {
  if (kind === 'date' || kind === 'number') return normalizeCell(kind, raw);
  const t = plain(raw);
  if (t === '') return { value: '' };
  if (kind === 'month') { const m = monthOf(t); return m ? { value: m } : { value: '', warn: `মাস বোঝা যায়নি: ${t}` }; }
  if (kind === 'year') { const y = ascii(t).replace(/\D/g, ''); return /^(19|20)\d{2}$/.test(y) ? { value: y } : { value: '', warn: `বছর বোঝা যায়নি: ${t}` }; }
  if (kind === 'unit') {
    const u = norm(t);
    if (['দিন', 'day', 'days', 'd'].includes(u)) return { value: 'দিন' };
    if (['টাকা', 'taka', 'tk', 'bdt', 'amount'].includes(u)) return { value: 'টাকা' };
    return { value: '', warn: `ধরন বোঝা যায়নি: ${t} (দিন / টাকা)` };
  }
  return { value: t };
}

// ─── reading ─────────────────────────────────────────────────────────────────

const ALIASES: Record<string, string> = {
  name: 'employeeName', fullname: 'employeeName', employeename: 'employeeName', নাম: 'employeeName', card: 'cardNo', cardnumber: 'cardNo', কার্ড: 'cardNo',
  joining: 'joiningDate', doj: 'joiningDate', dateofjoining: 'joiningDate', delivery: 'possibleDeliveryDate', deliverydate: 'possibleDeliveryDate', edd: 'possibleDeliveryDate',
  notice: 'maternityLeavenoticedDate', wage: 'totalMonthlyWage', salary: 'totalMonthlyWage', gross: 'totalMonthlyWage', children: 'aliveChildren', symptom: 'maternitySymptomDate',
};
const fieldIndex = (() => {
  const m = new Map<string, MatField>();
  for (const d of MAT_FIELDS) for (const k of [d.key, d.bn, d.en]) m.set(norm(k), d);
  for (const [a, key] of Object.entries(ALIASES)) { const d = DEF.get(key); if (d && !m.has(norm(a))) m.set(norm(a), d); }
  return m;
})();

const finish = (values: Record<string, string>, issues: { key: string; text: string }[], fallback: string): ImportedMaternity =>
  ({ label: [values.employeeName || fallback, values.cardNo].filter(Boolean).join(' · '), values, issues });

/** A sheet (rows of cells) with a header row → one record per row. null when no header row is recognised. */
export function parseMatGrid(rows: unknown[][]): { employees: ImportedMaternity[]; unknown: string[] } | null {
  const hi = rows.slice(0, 10).findIndex(r => r.filter(c => fieldIndex.has(norm(c))).length >= 2);
  if (hi < 0) return null;
  const cols = rows[hi].map(c => fieldIndex.get(norm(c)));
  const unknown = rows[hi].filter((c, i) => plain(c) !== '' && !cols[i]).map(plain);
  const employees: ImportedMaternity[] = [];
  rows.slice(hi + 1).forEach((r, ri) => {
    if (r.every(c => plain(c) === '')) return;
    const values: Record<string, string> = {}, issues: { key: string; text: string }[] = [];
    cols.forEach((d, i) => {
      if (!d) return;
      const n = cleanMatCell(d.kind, r[i]);
      if (n.warn) issues.push({ key: d.key, text: n.warn });
      if (n.value !== '' && values[d.key] === undefined) values[d.key] = n.value;
    });
    if (/^\s*\((উদাহরণ|example)\)/i.test(values.employeeName ?? '')) return;        // the template's example rows are never imported
    if (Object.keys(values).length) employees.push(finish(values, issues, `সারি ${hi + ri + 2}`));
  });
  return { employees, unknown };
}

export const TEMPLATE_SHEET = 'Maternity Import';

export async function readMaternityFile(file: File): Promise<MaternityImportResult> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const ordered = [...wb.SheetNames].sort((x, y) => Number(norm(y) === norm(TEMPLATE_SHEET)) - Number(norm(x) === norm(TEMPLATE_SHEET)));
  for (const name of ordered) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: true, defval: '' });
    const r = parseMatGrid(rows);
    if (r && r.employees.length) return { ...r, sheet: name };
  }
  throw new Error('কোনো চেনা কলাম পাওয়া যায়নি — টেমপ্লেট ডাউনলোড করে সেটিতে তথ্য দিন।');
}

// ─── one row → form → saved record ───────────────────────────────────────────

const FIRST = 'প্রথম কিস্তি', SECOND = 'দ্বিতীয় কিস্তি';

/** The form a row describes; the 1st / 2nd installments are PAID where a paid date was given. */
export function importedForm(v: Record<string, string>): MaternityFormData {
  const base: MaternityFormData = {
    ...blankMaternity(),
    employeeName: v.employeeName ?? '', cardNo: v.cardNo ?? '', designation: v.designation ?? '', section: v.section ?? '', aliveChildren: v.aliveChildren ?? '',
    joiningDate: v.joiningDate ?? '', maternityLeavenoticedDate: v.maternityLeavenoticedDate ?? '', maternitySymptomDate: v.maternitySymptomDate ?? '',
    possibleDeliveryDate: v.possibleDeliveryDate ?? '', totalMonthlyWage: v.totalMonthlyWage ?? '', latestMonth: v.latestMonth ?? '', latestYear: v.latestYear ?? '',
  };
  const draftOf = (p: 'i1' | 'i2', type: string): MaternityInstallment | null => {
    const g = (k: string) => v[`${p}${k}`] ?? '';
    if (!['Date', 'Month', 'Year', 'WageDays', 'ElDays', 'OthersLabel', 'OthersValue'].some(k => g(k))) return null;
    return {
      ...blankInstallmentDraft(type), status: 'pending', date: g('Date'), currentMonth: g('Month'), currentYear: g('Year'),
      earnedLeaveDays: g('WageDays'), payableEarnedLeaveDays: g('ElDays'), othersLabel: g('OthersLabel'), otherBenefitsValue: g('OthersValue'), otherBenefitsType: g('OthersType') || 'দিন',
    };
  };
  let f: MaternityFormData = { ...base, installments: [draftOf('i1', FIRST), draftOf('i2', SECOND)].filter((d): d is MaternityInstallment => d !== null) };
  // a paid date → compute the installment exactly as the form's Save does and mark it paid
  for (const [p, type] of [['i1', FIRST], ['i2', SECOND]] as const) {
    const paidDate = v[`${p}Date`];
    if (!paidDate) continue;
    const at: MaternityFormData = { ...f, activeInstallmentType: type, formDate: paidDate };
    f = { ...f, installments: commitInstallment(at, computeMaternity(at)) };
  }
  return { ...f, activeInstallmentType: '', formDate: todayIso() };
}

/** The saved row of an imported record — the same shape the form's Save writes. */
export function buildImportedRecord(v: Record<string, string>, auth: Pick<AuthorizationState, 'preparedBy' | 'preparedByDesignation'>) {
  const f = importedForm(v);
  const c = computeMaternity(f);
  const paidTotal = f.installments.filter(i => i.status === 'paid').reduce((s, i) => {
    const at: MaternityFormData = { ...f, activeInstallmentType: i.type };
    return s + computeMaternity(at).total;
  }, 0);
  return buildMaternityRecord(f, resolveMaternity(f, c), { ...c, total: paidTotal }, auth);
}

// ─── template ────────────────────────────────────────────────────────────────

const ROWS_WITH_DROPDOWN = 500;

/** The template: every column, English navy header (required ones end with *), two grey example rows, dropdowns for month / unit. */
export async function downloadMaternityTemplate(filename = 'Maternity_Import_Template'): Promise<void> {
  const wb = await newWorkbook();
  const ws = wb.addWorksheet(TEMPLATE_SHEET, { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
  const head = MAT_FIELDS.map(d => (MAT_REQUIRED.has(d.key) ? `${d.en} *` : d.en));
  MAT_FIELDS.forEach((d, i) => { ws.getColumn(i + 1).width = Math.max(15, head[i].length + 4); if (d.kind === 'date') ws.getColumn(i + 1).numFmt = '@'; });
  styleHeaderRow(ws.addRow(head));

  const sample = (v: Record<string, string | number>) => MAT_FIELDS.map(d => v[d.key] ?? '');
  const examples = [
    sample({ employeeName: '(উদাহরণ) Rahima Begum', cardNo: '1001', designation: 'Operator', section: 'Sewing', aliveChildren: 0, joiningDate: '01-01-2024', maternityLeavenoticedDate: '01-09-2026', possibleDeliveryDate: '15-11-2026', totalMonthlyWage: 15476, i1Date: '05-09-2026', i1Month: 'সেপ্টেম্বর', i1Year: 2026, i1WageDays: 10, i1ElDays: 0 }),
    sample({ employeeName: '(উদাহরণ) Sumi Akter', cardNo: '1002', designation: 'Helper', section: 'Finishing', aliveChildren: 1, joiningDate: '15-03-2023', possibleDeliveryDate: '20-12-2026', totalMonthlyWage: 14000 }),
  ];
  for (const r of examples) {
    const row = ws.addRow(r);
    row.eachCell({ includeEmpty: true }, cell => { cell.font = { italic: true, color: { argb: 'FF6B7280' } }; cell.border = { bottom: thin, right: thin }; });
  }
  // dropdowns: month columns (Bangla names) and the others-type columns
  const col = (key: string) => MAT_FIELDS.findIndex(d => d.key === key) + 1;
  const months = `"${STATIC_DATA.bengaliMonths.join(',')}"`;
  for (let r = 2; r <= ROWS_WITH_DROPDOWN + 1; r++) {
    for (const k of ['latestMonth', 'i1Month', 'i2Month']) ws.getCell(r, col(k)).dataValidation = { type: 'list', allowBlank: true, formulae: [months], showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Month', error: 'Choose a month from the list.' };
    for (const k of ['i1OthersType', 'i2OthersType']) ws.getCell(r, col(k)).dataValidation = { type: 'list', allowBlank: true, formulae: ['"দিন,টাকা"'], showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Type', error: 'Choose দিন (days) or টাকা (taka).' };
  }

  const help = wb.addWorksheet('Instructions');
  help.columns = [{ width: 130 }];
  help.addRow(['Instructions']).font = { bold: true, size: 13 };
  [
    `Fill the "${TEMPLATE_SHEET}" sheet: one row = one maternity record. * = required. The grey italic example rows are never imported — delete them or overwrite them.`,
    'Dates: dd-mm-yyyy. Months: choose from the list (Bangla names; English names and 1-12 also work). Others Type: দিন (days) or টাকা (taka).',
    'A "1st / 2nd Inst. Paid Date" marks that installment as PAID; its amounts are calculated from the monthly wage and that installment\'s own month, wage days, earned-leave days and others.',
    'Eligibility is worked out for you (6 months of service, at most one living child). A row with a problem is shown for review and is not imported.',
    'A row is skipped when the same Card No + Expected Delivery Date is already saved, or repeats earlier in the file.',
  ].forEach(t => { const r = help.addRow([t]); r.eachCell(c => { c.border = { bottom: thin }; }); });
  await download(wb, filename);
}