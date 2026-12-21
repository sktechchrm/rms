// ─────────────────────────────────────────────────────────────────────────────
// policyExcel.ts — Excel export AND import for the Policy Management module (same shape as employeeExcel.ts).
//   exportPolicyList      : the filtered Statement, one row per policy.
//   exportPolicyProfile   : one policy in full: Policy (Field / Label / Value) · Sections (one row per paragraph / clause / table row)
//                           · Review Log. The same layout the importer reads, so an exported file can be corrected and imported back.
//   downloadPolicyTemplate: the blank file to fill in.
//   parsePolicyWorkbook / readPolicyFile : Excel → form values (see IMPORT below).
// Every file written here has ENGLISH headers in the navy header style of the other modules (finalSettlement/excelKit.ts).
// Path: src/components/modules/policyManagement/policyExcel.ts
// ─────────────────────────────────────────────────────────────────────────────

import * as XLSX from 'xlsx';
import type { Workbook, Worksheet } from 'exceljs';
import type { PolicyFormData, PolicySection, PolicyItem } from './policy.types';
import { generateEntryId, STANDARDS } from './policy.types';
import type { PolicyRow, FieldKind } from './policyModel';
import { formatDMY, POLICY_STATUS_STYLE, FIELD_DEFS, ENTRY_DEFS, REQUIRED_FIELDS, REVIEW_STYLE, POLICY_STATUSES } from './policyModel';
import { TEMPLATES } from './policyTemplates';
import { newWorkbook, download, styleHeaderRow, thin, SOFT, NAVY } from '../finalSettlement/excelKit';

const dateOrDash = (iso?: string): string => (iso ? formatDMY(iso) : '—');

interface ListCol { head: string; width: number; value: (r: PolicyRow, i: number) => string | number }
const LIST_COLS: ListCol[] = [
  { head: 'SL', width: 5, value: (_r, i) => i + 1 }, { head: 'Policy No', width: 12, value: r => r.policyNo },
  { head: 'Title', width: 40, value: r => r.title }, { head: 'Title (English)', width: 36, value: r => r.titleEn },
  { head: 'Type', width: 30, value: r => r.categoryLabel }, { head: 'Revision', width: 10, value: r => r.revision },
  { head: 'Language', width: 10, value: r => r.language }, { head: 'Status', width: 14, value: r => POLICY_STATUS_STYLE[r.status].label },
  { head: 'Prepared By', width: 22, value: r => r.preparedBy }, { head: 'Approved By', width: 22, value: r => r.approvedBy },
  { head: 'Effective Date', width: 14, value: r => dateOrDash(r.effective) }, { head: 'Next Review', width: 14, value: r => dateOrDash(r.nextReview) },
  { head: 'Review State', width: 16, value: r => REVIEW_STYLE[r.reviewState].label }, { head: 'Days To Review', width: 14, value: r => (r.reviewDays === null ? '' : r.reviewDays) },
  { head: 'Sections', width: 10, value: r => r.sectionCount }, { head: 'Clauses', width: 10, value: r => r.clauseCount }, { head: 'Standards', width: 10, value: r => r.standardCount },
  { head: 'Completeness', width: 14, value: r => `${r.filled}/${r.total}` }, { head: 'Missing', width: 44, value: r => r.missing.join(', ') },
];

/** The filtered Statement: one row per policy. */
export async function exportPolicyList(rows: PolicyRow[], filename: string): Promise<void> {
  const wb = await newWorkbook();
  const ws = wb.addWorksheet('Policies', { views: [{ state: 'frozen', xSplit: 3, ySplit: 1 }] });
  LIST_COLS.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });
  styleHeaderRow(ws.addRow(LIST_COLS.map(c => c.head)));
  rows.forEach((r, i) => {
    const row = ws.addRow(LIST_COLS.map(c => c.value(r, i)));
    row.eachCell({ includeEmpty: true }, (cell) => { cell.border = { bottom: thin, right: thin }; cell.alignment = { vertical: 'middle', horizontal: typeof cell.value === 'number' ? 'right' : 'left' }; });
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, rows.length + 1), column: LIST_COLS.length } };
  ws.addRow([]);
  const tot = ws.addRow(LIST_COLS.map(c => (c.head === 'Title' ? `Total (${rows.length})` : '')));
  tot.eachCell({ includeEmpty: true }, cell => { cell.font = { bold: true }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } }; cell.border = { top: { style: 'medium', color: { argb: NAVY } } }; });
  await download(wb, filename);
}

// ─── Template + profile export ───────────────────────────────────────────────

const REQUIRED = new Set(REQUIRED_FIELDS.map(f => f.key));
const FIELD_HEAD = ['Field', 'Label', 'Value', 'Note', 'Section'];
const headOf = (d: { key: string; en: string }): string => (REQUIRED.has(d.key) ? `${d.en} *` : d.en);
const noteOf = (d: typeof FIELD_DEFS[number]): string =>
  [d.en, REQUIRED.has(d.key) ? 'Required' : '', d.kind === 'date' ? 'Date: dd-mm-yyyy or yyyy-mm-dd' : '', d.note ?? ''].filter(Boolean).join(' · ');

type Cell = string | number;
function sheetOf(wb: Workbook, name: string, head: string[], rows: Cell[][], widths: number[]): Worksheet {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  styleHeaderRow(ws.addRow(head));
  rows.forEach(r => { const row = ws.addRow(r); row.eachCell({ includeEmpty: true }, (cell, n) => { if (n <= head.length) cell.border = { bottom: thin, right: thin }; }); });
  return ws;
}
const fieldSheet = (wb: Workbook, values: Record<string, string>) =>
  sheetOf(wb, 'Policy', FIELD_HEAD, FIELD_DEFS.map(d => [d.key, d.en, values[d.key] ?? '', noteOf(d), d.section]), [22, 34, 40, 60, 18]);

const SECTION_HEAD = ['Policy No', 'Section', 'Type', 'Marker', 'Text'];
/** Sections → rows: Paragraph / Clause / Table (cells joined with " | "). `policyNo` fills the first column (blank for a one-policy file). */
export function sectionsToRows(sections: PolicySection[], policyNo = ''): string[][] {
  const rows: string[][] = [];
  for (const s of sections) {
    if (!s.items.length) rows.push([policyNo, s.title, 'Paragraph', '', '']);
    for (const it of s.items) {
      if (it.kind === 'p') rows.push([policyNo, s.title, 'Paragraph', '', it.text]);
      else if (it.kind === 'c') rows.push([policyNo, s.title, 'Clause', it.marker, it.text]);
      else {
        // marker 'head' = header row of a new table, 'first' = first row of a new table without header, '' = next row of the same table
        if (it.head) rows.push([policyNo, s.title, 'Table', 'head', it.head.join(' | ')]);
        it.rows.forEach((r, i) => rows.push([policyNo, s.title, 'Table', !it.head && i === 0 ? 'first' : '', r.join(' | ')]));
      }
    }
  }
  return rows;
}
/** The reverse: rows of one policy → sections (a new section starts whenever the Section column changes). */
export function rowsToSections(rows: { section: string; type: string; marker: string; text: string }[]): PolicySection[] {
  const out: PolicySection[] = [];
  let cur: PolicySection | null = null, table: Extract<PolicyItem, { kind: 'table' }> | null = null;
  for (const r of rows) {
    if (!cur || cur.title !== r.section) {
      cur = { id: generateEntryId(), key: `s${out.length + 1}`, title: r.section, auto: false, enabled: true, breakBefore: false, items: [] };
      out.push(cur); table = null;
    }
    const type = r.type.trim().toLowerCase();
    if (type === 'clause') { cur.items.push({ id: generateEntryId(), kind: 'c', marker: r.marker, text: r.text }); table = null; }
    else if (type === 'table') {
      const cells = r.text.split('|').map(c => c.trim());
      const mk = r.marker.trim().toLowerCase();
      if (!table || mk === 'head' || mk === 'first') { table = { id: generateEntryId(), kind: 'table', widths: cells.map(() => Math.round(100 / cells.length)), head: null, rows: [] }; cur.items.push(table); }
      if (mk === 'head') table.head = cells; else table.rows.push(cells);
    } else if (r.text.trim()) { cur.items.push({ id: generateEntryId(), kind: 'p', text: r.text }); table = null; }
  }
  return out;
}

const reviewSheet = (wb: Workbook, rows: Record<string, string>[]) =>
  sheetOf(wb, 'Review Log', ['Policy No', ...ENTRY_DEFS.map(d => d.en)], rows.map(r => [r.policyNo ?? '', ...ENTRY_DEFS.map(d => r[d.key] ?? '')]), [14, ...ENTRY_DEFS.map(() => 26)]);

/** The blank file: Policy (one policy) · Sections · Review Log · Table (many policies, one row each). */
export async function downloadPolicyTemplate(filename = 'Policy_Import_Template'): Promise<void> {
  const wb = await newWorkbook();
  fieldSheet(wb, {});
  sheetOf(wb, 'Sections', SECTION_HEAD, [], [14, 34, 12, 10, 90]);
  reviewSheet(wb, []);
  sheetOf(wb, 'Table', FIELD_DEFS.map(headOf), [], FIELD_DEFS.map(d => Math.max(14, headOf(d).length + 4)));
  await download(wb, filename);
}

/** One policy in the layout the importer reads. */
export async function exportPolicyProfile(f: PolicyFormData, filename: string): Promise<void> {
  const flat = f as unknown as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const d of FIELD_DEFS) { const v = flat[d.key]; if (v !== null && v !== undefined && typeof v !== 'object') values[d.key] = String(v); }
  values.standardsList = f.standards.join(', ');
  const wb = await newWorkbook();
  fieldSheet(wb, values);
  sheetOf(wb, 'Sections', SECTION_HEAD, sectionsToRows(f.sections), [14, 34, 12, 10, 90]);
  reviewSheet(wb, f.reviewLog as unknown as Record<string, string>[]);
  await download(wb, filename);
}

// ─── IMPORT ──────────────────────────────────────────────────────────────────
// Two layouts are understood (any sheet, the first one that has data wins):
//   Field / Value : columns "Field" (or "Label") and "Value", one field per row  → ONE policy   (the template, the export)
//   Table         : a header row of field names, one policy per row               → MANY policies
// Column names may be the field key, the Bangla caption or the English caption — spacing and case do not matter.
// Sheets "Sections" and "Review Log" fill the content: ONE policy → all rows belong to it; MANY → the first column is its Policy No.
// A policy WITHOUT sections gets the content of its template (Policy Type column) when it is saved — so one Excel row can
// generate a complete policy.

export interface ImportIssue { key: string; text: string }
export interface SectionRow { section: string; type: string; marker: string; text: string }
export interface ImportedPolicy {
  label: string;
  values: Record<string, string>;
  issues: ImportIssue[];
  standards: string[];
  sectionRows: SectionRow[];
  reviewLog: Record<string, string>[];
}
export interface ImportResult { policies: ImportedPolicy[]; unknown: string[]; sheet: string; layout: 'field' | 'table'; notes: string[]; entrySheets: { sections: boolean; review: boolean } }

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const asciiDigits = (s: string) => s.replace(/[০-৯]/g, d => String(BN_DIGITS.indexOf(d)));
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\s_\-().,:;'’"*/]+/g, '');
const pad2 = (x: number) => String(x).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => (y > 1900 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad2(m)}-${pad2(d)}` : '');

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
function cellText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : '';
  if (raw instanceof Date) return toIsoDate(raw);
  return String(raw).trim();
}

const STATUS_MAP: Record<string, string> = {};
POLICY_STATUSES.forEach(s => { STATUS_MAP[norm(s)] = s; STATUS_MAP[norm(POLICY_STATUS_STYLE[s].label)] = s; });
const LANG_MAP: Record<string, string> = { bn: 'bn', bangla: 'bn', bengali: 'bn', বাংলা: 'bn', en: 'en', english: 'en', ইংরেজি: 'en' };
const CATEGORY_MAP: Record<string, string> = {};
TEMPLATES.forEach(t => { CATEGORY_MAP[norm(t.id)] = t.id; CATEGORY_MAP[norm(t.en.title)] = t.id; CATEGORY_MAP[norm(t.bn.title)] = t.id; });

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
    case 'status': { const s = STATUS_MAP[norm(t)]; return s ? { value: s } : { value: '', warn: `অবস্থা বোঝা যায়নি: ${t}` }; }
    case 'lang': { const l = LANG_MAP[norm(t)]; return l ? { value: l } : { value: '', warn: `ভাষা বোঝা যায়নি: ${t}` }; }
    case 'category': { const c = CATEGORY_MAP[norm(t)]; return c ? { value: c } : { value: '', warn: `নীতির ধরন বোঝা যায়নি: ${t}` }; }
    case 'number': { const x = parseFloat(asciiDigits(t).replace(/,/g, '')); return Number.isFinite(x) ? { value: String(x) } : { value: '', warn: `সংখ্যা বোঝা যায়নি: ${t}` }; }
    case 'email': return t.includes('@') ? { value: t } : { value: t, warn: 'ই-মেইল ঠিকানা সঠিক নয়' };
    default: return { value: t };
  }
}

const ALIASES: Record<string, string> = {
  type: 'category', policytype: 'category', name: 'title', policyname: 'title', no: 'policyNo', policynumber: 'policyNo', number: 'policyNo', rev: 'revision', version: 'revision',
  effective: 'effectiveDate', review: 'nextReviewDate', owner: 'preparedBy', approver: 'approvedBy', phone: 'hotline', standards: 'standardsList',
};
const fieldIndex = (() => {
  const m = new Map<string, typeof FIELD_DEFS[number]>();
  for (const d of FIELD_DEFS) for (const k of [d.key, d.bn, d.en]) m.set(norm(k), d);
  for (const [a, key] of Object.entries(ALIASES)) { const d = FIELD_DEFS.find(x => x.key === key); if (d && !m.has(norm(a))) m.set(norm(a), d); }
  return m;
})();
const reviewIndex = new Map(ENTRY_DEFS.flatMap(d => [d.key, d.bn, d.en].map(k => [norm(k), d] as const)));

type Grid = unknown[][];
const sheetRows = (ws: XLSX.WorkSheet): Grid => XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
const blankRow = (r: unknown[]) => r.every(c => cellText(c) === '');
const LINK_HEADERS = new Set(['policyno', 'নীতিনং', 'no', 'policynumber']);

function parseSectionSheet(rows: Grid): { items: { link: string; row: SectionRow }[]; hasLink: boolean } {
  const hi = rows.slice(0, 10).findIndex(r => r.some(c => norm(c) === 'section') && r.some(c => norm(c) === 'text'));
  if (hi < 0) return { items: [], hasLink: false };
  const head = rows[hi].map(norm), at = (n: string) => head.indexOf(n), link = head.findIndex(h => LINK_HEADERS.has(h));
  const items: { link: string; row: SectionRow }[] = [];
  for (const r of rows.slice(hi + 1)) {
    if (blankRow(r)) continue;
    items.push({ link: link >= 0 ? cellText(r[link]) : '', row: { section: cellText(r[at('section')]), type: cellText(r[at('type')]) || 'Paragraph', marker: cellText(r[at('marker')]), text: cellText(r[at('text')]) } });
  }
  return { items, hasLink: link >= 0 };
}
function parseReviewSheet(rows: Grid): { items: { link: string; data: Record<string, string> }[]; hasLink: boolean } {
  const hi = rows.slice(0, 10).findIndex(r => r.filter(c => reviewIndex.has(norm(c))).length >= 2);
  if (hi < 0) return { items: [], hasLink: false };
  const cols = rows[hi].map(c => reviewIndex.get(norm(c))), link = rows[hi].findIndex(c => LINK_HEADERS.has(norm(c)));
  const items: { link: string; data: Record<string, string> }[] = [];
  for (const r of rows.slice(hi + 1)) {
    if (blankRow(r)) continue;
    const data: Record<string, string> = {};
    cols.forEach((d, i) => { if (d) { const v = d.kind === 'date' ? normalizeCell('date', r[i]).value : cellText(r[i]); if (v) data[d.key] = v; } });
    if (Object.keys(data).length) items.push({ link: link >= 0 ? cellText(r[link]) : '', data });
  }
  return { items, hasLink: link >= 0 };
}

/** "iso37002, EU Directive …" → standard ids (ids or any part of a label match). */
function standardIds(list: string): string[] {
  return list.split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map(x => STANDARDS.find(s => norm(s.id) === norm(x) || norm(s.label).includes(norm(x)))?.id).filter((x): x is string => Boolean(x));
}
function finish(values: Record<string, string>, issues: ImportIssue[], fallback: string): ImportedPolicy {
  const standards = standardIds(values.standardsList ?? '');
  delete values.standardsList;
  return { label: [values.titleBn || values.title || fallback, values.policyNo].filter(Boolean).join(' · '), values, issues, standards, sectionRows: [], reviewLog: [] };
}

function parseFieldSheet(rows: Grid): { p: ImportedPolicy; unknown: string[] } | null {
  const hi = rows.slice(0, 10).findIndex(r => r.some(c => ['field', 'key', 'ঘর'].includes(norm(c))) && r.some(c => ['value', 'মান'].includes(norm(c))));
  if (hi < 0) return null;
  const head = rows[hi].map(norm);
  const kc = head.findIndex(h => h === 'field' || h === 'key' || h === 'ঘর'), vc = head.findIndex(h => h === 'value' || h === 'মান'), lc = head.findIndex(h => h === 'label');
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
  return { p: finish(values, issues, 'নীতি'), unknown };
}
function parseTableSheet(rows: Grid): { ps: ImportedPolicy[]; unknown: string[] } | null {
  const hi = rows.slice(0, 10).findIndex(r => r.filter(c => fieldIndex.has(norm(c))).length >= 2);
  if (hi < 0) return null;
  const cols = rows[hi].map(c => fieldIndex.get(norm(c)));
  const unknown = rows[hi].filter((c, i) => cellText(c) !== '' && !cols[i]).map(cellText);
  const ps: ImportedPolicy[] = [];
  rows.slice(hi + 1).forEach((r, ri) => {
    if (blankRow(r)) return;
    const values: Record<string, string> = {}, issues: ImportIssue[] = [];
    cols.forEach((d, i) => { if (!d) return; const n = normalizeCell(d.kind, r[i]); if (n.warn) issues.push({ key: d.key, text: n.warn }); if (n.value !== '' && values[d.key] === undefined) values[d.key] = n.value; });
    if (Object.keys(values).length) ps.push(finish(values, issues, `সারি ${hi + ri + 2}`));
  });
  return { ps, unknown };
}

/** Pure: a workbook → what to put into the form. Throws a readable message when nothing usable is found. */
export function parsePolicyWorkbook(wb: XLSX.WorkBook): ImportResult {
  const isSec = (n: string) => /section|ধারা/i.test(n), isRev = (n: string) => /review|log|সংস্করণ/i.test(n);
  let result: ImportResult | null = null;
  for (const name of wb.SheetNames.filter(n => !isSec(n) && !isRev(n))) {
    const rows = sheetRows(wb.Sheets[name]);
    const fv = parseFieldSheet(rows);
    if (fv) {
      if (Object.keys(fv.p.values).length) { result = { policies: [fv.p], unknown: fv.unknown, sheet: name, layout: 'field', notes: [], entrySheets: { sections: false, review: false } }; break; }
      continue;
    }
    const tb = parseTableSheet(rows);
    if (tb && tb.ps.length) { result = { policies: tb.ps, unknown: tb.unknown, sheet: name, layout: 'table', notes: [], entrySheets: { sections: false, review: false } }; break; }
  }
  if (!result) throw new Error('কোনো চেনা কলাম বা ঘর পাওয়া যায়নি — টেমপ্লেট ডাউনলোড করে সেটিতে তথ্য দিন।');
  const res = result;
  const secName = wb.SheetNames.find(isSec), revName = wb.SheetNames.find(isRev);
  res.entrySheets = { sections: Boolean(secName), review: Boolean(revName) };
  const lookup = new Map<string, ImportedPolicy>();
  for (const p of res.policies) if (p.values.policyNo && !lookup.has(norm(p.values.policyNo))) lookup.set(norm(p.values.policyNo), p);
  const single = res.policies.length === 1;
  if (secName) {
    const sh = parseSectionSheet(sheetRows(wb.Sheets[secName]));
    if (!single && sh.items.length && !sh.hasLink) res.notes.push('Sections শিটে Policy No কলাম নেই — শিটটি বাদ দেওয়া হয়েছে।');
    else { let lost = 0; for (const it of sh.items) { const p = single ? res.policies[0] : lookup.get(norm(it.link)); if (p) p.sectionRows.push(it.row); else lost += 1; } if (lost) res.notes.push(`Sections শিটের ${lost}টি সারি কোনো নীতির নম্বরের সাথে মেলেনি (বাদ গেছে)।`); }
  }
  if (revName) {
    const sh = parseReviewSheet(sheetRows(wb.Sheets[revName]));
    if (!single && sh.items.length && !sh.hasLink) res.notes.push('Review Log শিটে Policy No কলাম নেই — শিটটি বাদ দেওয়া হয়েছে।');
    else { let lost = 0; for (const it of sh.items) { const p = single ? res.policies[0] : lookup.get(norm(it.link)); if (p) p.reviewLog.push(it.data); else lost += 1; } if (lost) res.notes.push(`Review Log শিটের ${lost}টি সারি কোনো নীতির নম্বরের সাথে মেলেনি (বাদ গেছে)।`); }
  }
  return res;
}
export async function readPolicyFile(file: File): Promise<ImportResult> {
  return parsePolicyWorkbook(XLSX.read(await file.arrayBuffer(), { type: 'array' }));
}

// ─── Column-by-column import (the bulk import page) ──────────────────────────

const defOf = (key: string) => FIELD_DEFS.find(d => d.key === key);
/** Blank template with only the chosen columns, in the chosen order (English navy header). */
export async function downloadColumnTemplate(keys: string[], filename = 'Policy_Import_Columns'): Promise<void> {
  const defs = keys.map(defOf).filter((d): d is typeof FIELD_DEFS[number] => !!d);
  const wb = await newWorkbook();
  sheetOf(wb, 'Table', defs.map(headOf), [], defs.map(d => Math.max(16, headOf(d).length + 4)));
  sheetOf(wb, 'Sections', SECTION_HEAD, [], [14, 34, 12, 10, 90]);
  reviewSheet(wb, []);
  await download(wb, filename);
}
/** Pasted cells (tab separated, as copied from Excel; comma separated is accepted too) → one policy per line, by column position. */
export function parsePastedRows(textIn: string, keys: string[]): { policies: ImportedPolicy[]; headerSkipped: boolean } {
  const lines = textIn.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
  const delim = lines.some(l => l.includes('\t')) ? '\t' : ',';
  let grid = lines.map(l => l.split(delim));
  const defs = keys.map(defOf);
  const labels = defs.map(d => (d ? new Set([norm(d.bn), norm(d.en), norm(d.key)]) : new Set<string>()));
  const first = grid[0] ?? [];
  const headerSkipped = first.length > 0 && first.filter((c, i) => labels[i]?.has(norm(c))).length >= Math.max(1, Math.ceil(keys.length / 2));
  if (headerSkipped) grid = grid.slice(1);
  const policies: ImportedPolicy[] = [];
  grid.forEach((cells, ri) => {
    const values: Record<string, string> = {}, issues: ImportIssue[] = [];
    defs.forEach((d, i) => { if (!d) return; const n = normalizeCell(d.kind, (cells[i] ?? '').trim()); if (n.warn) issues.push({ key: d.key, text: n.warn }); if (n.value !== '') values[d.key] = n.value; });
    policies.push(finish(values, issues, `সারি ${ri + 1 + (headerSkipped ? 1 : 0)}`));
  });
  return { policies, headerSkipped };
}
