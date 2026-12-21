// ─────────────────────────────────────────────────────────────────────────────
// policyModel.ts — Policy Management: record ↔ form helpers and the saved-row list engine
// (rows / file completeness / review tracking / filters / sort / summary) for the Statement — same shape as employeeModel.ts.
// Saved data format: buildRecord in PolicyFileSystem.tsx (flat fields + sectionsJson / standardsJson / reviewLogJson).
// Path: src/components/modules/policyManagement/policyModel.ts
// ─────────────────────────────────────────────────────────────────────────────

import type { DbRecord } from '../../../database/DatabaseFactory';
import { toDateInput } from '../../../utils/dateUtils';
import type { PolicySection, PolicyStatusId } from './policy.types';
import { categoryTitle } from './policyTemplates';

// ─── Small helpers ───────────────────────────────────────────────────────────

const pad2 = (x: number) => String(x).padStart(2, '0');
/** Safe text of any stored value: objects without a usable toString (and null) never throw — they become ''. */
export const text = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') { try { return v instanceof Date ? v.toISOString() : ''; } catch { return ''; } }
  return String(v);
};
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
export function formatDMY(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? `${m[3]}-${m[2]}-${m[1]}` : (iso ?? '');
}
/** Whole days from one ISO date to another (negative when `to` is earlier). */
export function daysBetween(fromIso: string, toIso: string): number | null {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(fromIso ?? ''), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(toIso ?? '');
  if (!a || !b) return null;
  return Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000);
}
/** ISO date + N months (day clamped to the end of a shorter month). */
export function addMonthsIso(iso: string, months: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m || !Number.isFinite(months)) return '';
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + months;
  const y = Math.floor(total / 12), mo = total % 12;
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return `${y}-${pad2(mo + 1)}-${pad2(Math.min(Number(m[3]), last))}`;
}
export function parseJson<T>(v: unknown, fallback: T): T {
  try { const x = JSON.parse(text(v) || 'null'); return (x ?? fallback) as T; } catch { return fallback; }
}

// ─── Lifecycle + review styles ───────────────────────────────────────────────

export const POLICY_STATUSES: PolicyStatusId[] = ['Draft', 'Under Review', 'Approved', 'Published', 'Retired'];
export const POLICY_STATUS_STYLE: Record<PolicyStatusId, { bg: string; color: string; label: string; dot: string }> = {
  'Draft':        { bg: '#fef3c7', color: '#92400e', label: 'খসড়া',          dot: '#f59e0b' },
  'Under Review': { bg: '#dbeafe', color: '#1d4ed8', label: 'পর্যালোচনাধীন',  dot: '#2563eb' },
  'Approved':     { bg: '#ede9fe', color: '#5b21b6', label: 'অনুমোদিত',       dot: '#7c3aed' },
  'Published':    { bg: '#dcfce7', color: '#166534', label: 'প্রকাশিত',       dot: '#16a34a' },
  'Retired':      { bg: '#f1f5f9', color: '#475569', label: 'বাতিল',          dot: '#94a3b8' },
};
export type ReviewState = 'Overdue' | 'DueSoon' | 'OK' | 'None';
export const REVIEW_STYLE: Record<ReviewState, { bg: string; color: string; label: string }> = {
  Overdue: { bg: '#fee2e2', color: '#991b1b', label: 'মেয়াদোত্তীর্ণ' },
  DueSoon: { bg: '#ffedd5', color: '#9a3412', label: 'শীঘ্রই পর্যালোচনা' },
  OK:      { bg: '#dcfce7', color: '#166534', label: 'হালনাগাদ' },
  None:    { bg: '#f1f5f9', color: '#475569', label: 'তারিখ নেই' },
};
/** A policy is "due soon" this many days before its review date. */
export const DUE_SOON_DAYS = 60;
export function reviewStateOf(nextReview: string, status: string, today: string = todayIso()): { state: ReviewState; days: number | null } {
  if (!nextReview || status === 'Retired') return { state: 'None', days: null };
  const d = daysBetween(today, nextReview);
  if (d === null) return { state: 'None', days: null };
  return { state: d < 0 ? 'Overdue' : d <= DUE_SOON_DAYS ? 'DueSoon' : 'OK', days: d };
}

// ─── File completeness ───────────────────────────────────────────────────────
// The fields a policy needs before it can be approved and printed. ONE list, two users: PolicyForm.tsx marks exactly these as
// required, and the Statement's "তথ্য সম্পূর্ণতা" counts them. 'sections' and 'standards' are checked from the saved lists.
export type SectionId = 'identity' | 'header' | 'params' | 'channels' | 'content';
export const REQUIRED_FIELDS: { key: string; label: string; section: SectionId }[] = [
  { key: 'title', label: 'শিরোনাম (ইংরেজি)', section: 'identity' }, { key: 'titleBn', label: 'শিরোনাম (বাংলা)', section: 'identity' },
  { key: 'policyNo', label: 'নীতি নং', section: 'identity' }, { key: 'category', label: 'ধরন', section: 'identity' }, { key: 'revision', label: 'সংস্করণ', section: 'identity' },
  { key: 'preparedBy', label: 'প্রস্তুতকারী', section: 'header' }, { key: 'preparedByDesignation', label: 'প্রস্তুতকারীর পদবি', section: 'header' },
  { key: 'approvedBy', label: 'অনুমোদনকারী', section: 'header' }, { key: 'approvedByDesignation', label: 'অনুমোদনকারীর পদবি', section: 'header' },
  { key: 'effectiveDate', label: 'কার্যকরী তারিখ', section: 'header' }, { key: 'nextReviewDate', label: 'পরবর্তী পর্যালোচনার তারিখ', section: 'header' },
  { key: 'distribution', label: 'বিতরণ', section: 'header' },
  { key: 'ackDays', label: 'প্রাপ্তি স্বীকারের দিন', section: 'params' }, { key: 'resolveDays', label: 'নিষ্পত্তির দিন', section: 'params' },
  { key: 'feedbackDays', label: 'ফিডব্যাকের দিন', section: 'params' }, { key: 'retentionYears', label: 'নথি সংরক্ষণের বছর', section: 'params' },
  { key: 'hotline', label: 'হটলাইন', section: 'channels' }, { key: 'email', label: 'ই-মেইল', section: 'channels' },
  { key: 'complaintBox', label: 'অভিযোগ বাক্সের স্থান', section: 'channels' }, { key: 'committeeName', label: 'দায়িত্বপ্রাপ্ত কমিটি / ব্যক্তি', section: 'channels' },
  { key: 'sections', label: 'নীতির বিষয়বস্তু (অন্তত একটি ধারা)', section: 'content' }, { key: 'standards', label: 'অনুসৃত মানদণ্ড', section: 'content' },
];

// ─── Saved rows ──────────────────────────────────────────────────────────────

export type FileStatus = 'Complete' | 'Partial' | 'Incomplete';
export const STATUS_STYLE: Record<FileStatus, { bg: string; color: string; label: string }> = {
  Complete:   { bg: '#dcfce7', color: '#166534', label: 'সম্পূর্ণ' },
  Partial:    { bg: '#dbeafe', color: '#1d4ed8', label: 'আংশিক' },
  Incomplete: { bg: '#fef3c7', color: '#92400e', label: 'অসম্পূর্ণ' },
};

export interface PolicyRow {
  id: string; savedAt: string; policyNo: string; title: string; titleEn: string; category: string; categoryLabel: string; templateId: string;
  status: PolicyStatusId; revision: string; language: string; preparedBy: string; approvedBy: string;
  effective: string; nextReview: string; reviewState: ReviewState; reviewDays: number | null;
  standardCount: number; sectionCount: number; clauseCount: number;
  filled: number; total: number; pct: number; missing: string[]; fileStatus: FileStatus;
}

export function buildPolicyRows(records: DbRecord[], today: string = todayIso()): PolicyRow[] {
  return records.map(rc => {
    const r = rc as unknown as Record<string, unknown>;
    const s = (k: string) => text(r[k]).trim();
    const dt = (k: string) => (r[k] ? toDateInput(r[k]) || '' : '');
    const sections = parseJson<PolicySection[]>(r.sectionsJson, []);
    const standards = parseJson<string[]>(r.standardsJson, []);
    const has = (k: string) => (k === 'sections' ? sections.length > 0 : k === 'standards' ? standards.length > 0 : s(k) !== '');
    const missing = REQUIRED_FIELDS.filter(f => !has(f.key)).map(f => f.label);
    const total = REQUIRED_FIELDS.length, filled = total - missing.length;
    const pct = Math.round((filled / total) * 100);
    const fileStatus: FileStatus = missing.length === 0 ? 'Complete' : pct >= 50 ? 'Partial' : 'Incomplete';
    const status = (POLICY_STATUSES.includes(s('status') as PolicyStatusId) ? s('status') : 'Draft') as PolicyStatusId;
    const nextReview = dt('nextReviewDate');
    const rv = reviewStateOf(nextReview, status, today);
    const category = s('category') || s('templateId');
    return {
      id: s('id'), savedAt: s('savedAt'), policyNo: s('policyNo'), title: s('titleBn') || s('title') || '—', titleEn: s('title'),
      category, categoryLabel: category ? categoryTitle(category, 'bn') : '', templateId: s('templateId'),
      status, revision: s('revision'), language: s('language') === 'en' ? 'English' : 'বাংলা', preparedBy: s('preparedBy'), approvedBy: s('approvedBy'),
      effective: dt('effectiveDate'), nextReview, reviewState: rv.state, reviewDays: rv.days,
      standardCount: standards.length, sectionCount: sections.filter(x => x.enabled).length,
      clauseCount: sections.reduce((n, x) => n + x.items.filter(i => i.kind === 'c').length, 0),
      filled, total, pct, missing, fileStatus,
    };
  }).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

// ─── Filters / sort / summary ────────────────────────────────────────────────

export type PolicySortField = 'title' | 'policyNo' | 'effective' | 'review' | 'complete' | 'status' | '';
/** What the Month-Year filter looks at: effective date, next review date, or the day the record was saved. */
export type MonthBasis = 'effective' | 'review' | 'saved';
export interface PolicyFilters {
  search: string;
  status: string[];                        // lifecycle ids; [] = all
  basis: MonthBasis;
  year: string; month: string;
  columns: Record<string, string[]>;       // policyNo / category / owner / approver / language / revision / effective / review / reviewState
  sort: { field: PolicySortField; dir: 'asc' | 'desc' };
}
export const EMPTY_POLICY_FILTERS: PolicyFilters = { search: '', status: [], basis: 'effective', year: '', month: '', columns: {}, sort: { field: '', dir: 'asc' } };
export const BLANK_VALUE = '(Blank)';

export function columnValue(r: PolicyRow, field: string): string {
  const v = field === 'policyNo' ? r.policyNo : field === 'category' ? r.categoryLabel : field === 'owner' ? r.preparedBy : field === 'approver' ? r.approvedBy
    : field === 'language' ? r.language : field === 'revision' ? r.revision : field === 'effective' ? formatDMY(r.effective) : field === 'review' ? formatDMY(r.nextReview)
    : field === 'reviewState' ? REVIEW_STYLE[r.reviewState].label : '';
  return v.trim() || BLANK_VALUE;
}
/** First and last day (ISO) of a year, or of one month of it. */
export function monthRange(year: string, month: string): { from: string; to: string } {
  const y = Number(year), m = Number(month);
  if (!month || !m) return { from: `${year}-01-01`, to: `${year}-12-31` };
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${year}-${pad2(m)}-01`, to: `${year}-${pad2(m)}-${pad2(last)}` };
}
export function countActiveFilters(f: PolicyFilters): number {
  return [f.search.trim(), f.status.length > 0, f.year, f.year && f.month].filter(Boolean).length + Object.values(f.columns ?? {}).filter(a => a.length > 0).length;
}
const basisDate = (r: PolicyRow, b: MonthBasis): string => (b === 'saved' ? (toDateInput(r.savedAt) || '') : b === 'review' ? r.nextReview : r.effective);

export function filterRows(rows: PolicyRow[], f: PolicyFilters): PolicyRow[] {
  const words = f.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = rows.filter(r => {
    if (f.year) {
      const { from, to } = monthRange(f.year, f.month);
      const d = basisDate(r, f.basis);
      if (!d || d < from || d > to) return false;
    }
    if (f.status.length && !f.status.includes(r.status)) return false;
    for (const [field, sel] of Object.entries(f.columns ?? {})) if (sel.length && !sel.includes(columnValue(r, field))) return false;
    if (words.length) {
      const hay = `${r.title} ${r.titleEn} ${r.policyNo} ${r.categoryLabel} ${r.preparedBy} ${r.approvedBy} ${r.revision}`.toLowerCase();
      if (!words.every(w => hay.includes(w))) return false;
    }
    return true;
  });
  const { field, dir } = f.sort ?? { field: '', dir: 'asc' };
  if (!field) return out;
  const m = dir === 'asc' ? 1 : -1;
  const order = (s: PolicyStatusId) => POLICY_STATUSES.indexOf(s);
  return [...out].sort((a, b) => {
    if (field === 'complete') return m * (a.pct - b.pct);
    if (field === 'status') return m * (order(a.status) - order(b.status));
    const x = field === 'title' ? a.title : field === 'policyNo' ? a.policyNo : field === 'review' ? a.nextReview : a.effective;
    const y = field === 'title' ? b.title : field === 'policyNo' ? b.policyNo : field === 'review' ? b.nextReview : b.effective;
    if (!x && !y) return 0;
    if (!x) return 1;                       // blanks always last
    if (!y) return -1;
    return m * x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export function summarize(rows: PolicyRow[]) {
  return {
    count: rows.length,
    published: rows.filter(r => r.status === 'Published').length,
    draft: rows.filter(r => r.status === 'Draft' || r.status === 'Under Review').length,
    overdue: rows.filter(r => r.reviewState === 'Overdue').length,
    dueSoon: rows.filter(r => r.reviewState === 'DueSoon').length,
    complete: rows.filter(r => r.fileStatus === 'Complete').length,
    incomplete: rows.filter(r => r.fileStatus !== 'Complete').length,
  };
}

// ─── Field catalogue (Excel template / import) ───────────────────────────────
// Every value the form collects as a single cell, with its Bangla and English caption and how an Excel cell is cleaned on import.
// ONE list: the template download, the profile export and the importer all read it.
export type FieldKind = 'text' | 'date' | 'number' | 'email' | 'status' | 'lang' | 'category';
export interface FieldDef { key: string; bn: string; en: string; kind: FieldKind; section: string; note?: string }
const sectionFields = (section: string, rows: [string, string, string, FieldKind?, string?][]): FieldDef[] =>
  rows.map(([key, bn, en, kind, note]) => ({ key, bn, en, kind: kind ?? 'text', section, note }));

export const FIELD_DEFS: FieldDef[] = [
  ...sectionFields('পরিচিতি', [
    ['category', 'নীতির ধরন', 'Policy Type', 'category', 'whistleblowing / anti-forced-labour / anti-bribery / anti-harassment / child-labour / non-discrimination / grievance / data-privacy / ohs / custom'],
    ['title', 'শিরোনাম (ইংরেজি)', 'Title'], ['titleBn', 'শিরোনাম (বাংলা)', 'Title (Bangla)'], ['policyNo', 'নীতি নং', 'Policy No'], ['revision', 'সংস্করণ', 'Revision'],
    ['language', 'ভাষা', 'Language', 'lang', 'Bangla / English (বাংলা / ইংরেজি)'], ['status', 'অবস্থা', 'Status', 'status', 'Draft / Under Review / Approved / Published / Retired'],
  ]),
  ...sectionFields('হেডার ও অনুমোদন', [
    ['preparedBy', 'প্রস্তুতকারী', 'Prepared By'], ['preparedByDesignation', 'প্রস্তুতকারীর পদবি', 'Prepared By Designation'],
    ['approvedBy', 'অনুমোদনকারী', 'Approved By'], ['approvedByDesignation', 'অনুমোদনকারীর পদবি', 'Approved By Designation'],
    ['effectiveDate', 'কার্যকরী তারিখ', 'Effective Date', 'date'], ['nextReviewDate', 'পরবর্তী পর্যালোচনার তারিখ', 'Next Review Date', 'date'],
    ['reviewCycleMonths', 'পর্যালোচনার চক্র (মাস)', 'Review Cycle (months)', 'number'], ['distribution', 'বিতরণ', 'Distribution'],
    ['companyName', 'প্রতিষ্ঠানের নাম', 'Company Name'], ['companyAddress', 'প্রতিষ্ঠানের ঠিকানা', 'Company Address'],
  ]),
  ...sectionFields('প্যারামিটার', [
    ['ackDays', 'প্রাপ্তি স্বীকারের দিন', 'Acknowledge Within (days)', 'number'], ['resolveDays', 'নিষ্পত্তির কর্মদিবস', 'Resolve Within (working days)', 'number'],
    ['feedbackDays', 'ফিডব্যাকের দিন', 'Feedback Within (days)', 'number'], ['retentionYears', 'নথি সংরক্ষণের বছর', 'Records Kept (years)', 'number'],
    ['escalationHours', 'জরুরি জানানোর ঘণ্টা', 'Escalate Within (hours)', 'number'],
  ]),
  ...sectionFields('যোগাযোগ মাধ্যম', [
    ['hotline', 'হটলাইন', 'Hotline'], ['email', 'ই-মেইল', 'Email', 'email'], ['complaintBox', 'অভিযোগ বাক্সের স্থান', 'Complaint Box Location'],
    ['committeeName', 'দায়িত্বপ্রাপ্ত কমিটি / ব্যক্তি', 'Committee / Responsible Person'], ['commitmentBy', 'অঙ্গীকারে স্বাক্ষরকারী', 'Commitment Signatory'],
    ['extraClause', 'অতিরিক্ত শর্ত', 'Extra Clause'],
  ]),
  ...sectionFields('মানদণ্ড', [['standardsList', 'মানদণ্ড (কমা দিয়ে)', 'Standards (comma separated ids)', 'text', 'যেমন: iso37002, eu1937, bd-labour']]),
];

/** The review-log table of the form (one row per version). */
export const ENTRY_DEFS: { key: string; bn: string; en: string; kind?: FieldKind }[] = [
  { key: 'version', bn: 'সংস্করণ', en: 'Version' }, { key: 'date', bn: 'তারিখ', en: 'Date', kind: 'date' },
  { key: 'change', bn: 'পরিবর্তনের বিবরণ', en: 'Change' }, { key: 'approver', bn: 'অনুমোদনকারী', en: 'Approver' },
];

// ─── What each printed document needs (import readiness) ─────────────────────
// `any` = a need met by ANY of its keys. 'sections' / 'standards' are checked from the lists (counts passed in `extra`).
export type DocId = 'policy_doc' | 'worker_notice' | 'ack_sheet' | 'review_record' | 'standards_check';
export interface DocNeed { label: string; any: string[] }
export interface DocDef { id: DocId; label: string; short: string; needs: DocNeed[] }
const N = (label: string, ...any: string[]): DocNeed => ({ label, any });
const TITLE = N('শিরোনাম', 'titleBn', 'title');

export const DOC_DEFS: DocDef[] = [
  { id: 'policy_doc', label: 'নীতিমালা', short: 'নীতি', needs: [TITLE, N('নীতি নং', 'policyNo'), N('সংস্করণ', 'revision'), N('প্রস্তুতকারী', 'preparedBy'), N('অনুমোদনকারী', 'approvedBy'),
    N('কার্যকরী তারিখ', 'effectiveDate'), N('পরবর্তী পর্যালোচনা', 'nextReviewDate'), N('বিতরণ', 'distribution'), N('বিষয়বস্তু', 'sections'), N('মানদণ্ড', 'standards')] },
  { id: 'worker_notice', label: 'শ্রমিক নির্দেশিকা (নোটিশ)', short: 'নোটিশ', needs: [TITLE, N('যোগাযোগ মাধ্যম', 'hotline', 'email', 'complaintBox'), N('প্রাপ্তি স্বীকারের দিন', 'ackDays'),
    N('নিষ্পত্তির দিন', 'resolveDays'), N('ফিডব্যাকের দিন', 'feedbackDays')] },
  { id: 'ack_sheet', label: 'অবগতি ও প্রশিক্ষণ রেজিস্টার', short: 'রেজিস্টার', needs: [TITLE, N('নীতি নং', 'policyNo'), N('কার্যকরী তারিখ', 'effectiveDate')] },
  { id: 'review_record', label: 'পর্যালোচনা ও সংস্করণ রেকর্ড', short: 'রেকর্ড', needs: [TITLE, N('নীতি নং', 'policyNo'), N('সংস্করণ', 'revision'), N('পরবর্তী পর্যালোচনা', 'nextReviewDate'), N('অনুমোদনকারী', 'approvedBy')] },
  { id: 'standards_check', label: 'মানদণ্ড সামঞ্জস্য যাচাই', short: 'মানদণ্ড', needs: [TITLE, N('মানদণ্ড', 'standards'), N('বিষয়বস্তু', 'sections')] },
];

/** For ONE policy (form values incl. defaults): which needs of each document are still empty. */
export function documentReadiness(values: Record<string, string>, extra?: { sections?: number; standards?: number }): { id: DocId; label: string; short: string; missing: string[]; total: number }[] {
  const filled = (k: string): boolean => (k === 'sections' ? (extra?.sections ?? 0) > 0 : k === 'standards' ? (extra?.standards ?? 0) > 0 : text(values[k]).trim() !== '');
  return DOC_DEFS.map(d => ({ id: d.id, label: d.label, short: d.short, total: d.needs.length, missing: d.needs.filter(nd => !nd.any.some(filled)).map(nd => nd.label) }));
}
/** The import columns the chosen documents need (all documents when `ids` is omitted), in catalogue order. */
export function docColumnKeys(ids?: DocId[]): string[] {
  const set = new Set<string>();
  DOC_DEFS.filter(d => !ids || ids.includes(d.id)).forEach(d => d.needs.forEach(nd => nd.any.forEach(k => set.add(k))));
  return FIELD_DEFS.map(f => f.key).filter(k => set.has(k));
}

/** Values a saved record gets automatically when the form is typed into but not when a row is imported (same rule as the form). */
export function derivePolicyValues<T extends object>(v: T): T {
  const out: Record<string, unknown> = { ...(v as Record<string, unknown>) };
  if (!text(out.nextReviewDate).trim() && text(out.effectiveDate).trim()) {
    const cycle = parseInt(text(out.reviewCycleMonths) || '12', 10);
    out.nextReviewDate = addMonthsIso(text(out.effectiveDate), Number.isFinite(cycle) ? cycle : 12);
  }
  if (!text(out.commitmentBy).trim()) out.commitmentBy = text(out.approvedBy);
  return out as T;
}
