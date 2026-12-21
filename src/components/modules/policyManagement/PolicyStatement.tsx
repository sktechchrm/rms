// ─────────────────────────────────────────────────────────────────────────────
// PolicyStatement.tsx — every saved policy, built like the Employee statement:
// KPI cards · search / Month-Year calendar / "+ New policy" · lifecycle chips with live counts (খসড়া … প্রকাশিত) ·
// column funnels (Select all / Deselect all) with ▲▼ sort stacked under them · coloured row bar · review-due badge ·
// row actions (documents · new version · edit · delete with inline confirm) · totals footer.
// Filters are owned by the Manager so Print, PDF and Excel follow what you see.
//
// SCREEN FIT: exactly 8 rows at a glance; the PAGE never scrolls — only the table scrolls (header + totals stay pinned).
// Path: src/components/modules/policyManagement/PolicyStatement.tsx
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react';
import type { CSSProperties } from 'react';
import type { PolicyRow, PolicyFilters, PolicySortField } from './policyModel';
import {
  EMPTY_POLICY_FILTERS, POLICY_STATUS_STYLE, POLICY_STATUSES, REVIEW_STYLE, STATUS_STYLE, filterRows, summarize, columnValue, countActiveFilters, formatDMY,
} from './policyModel';
import { ColumnFilter, MonthYearPicker, NAVY, NONE, STACK_BTN } from './PolicyFilterUi';
import { font, CONTROL_H, inputStyle, th, td, mini } from '../livingWage/ui';

interface Col {
  key: string; label: string; w: number; sub?: string; sort?: PolicySortField; field?: string;
  fields?: { label: string; field: string }[];
}
const COLS: Col[] = [
  { key: 'sl',      label: 'SL', w: 3 },
  { key: 'no',      label: 'নীতি নং', w: 8, sort: 'policyNo', field: 'policyNo' },
  { key: 'info',    label: 'নীতিমালা', sub: 'শিরোনাম · ধরন', w: 21, sort: 'title', fields: [{ label: 'Type', field: 'category' }] },
  { key: 'owner',   label: 'দায়িত্ব', sub: 'প্রস্তুতকারী · অনুমোদনকারী', w: 14, fields: [{ label: 'Prepared by', field: 'owner' }, { label: 'Approved by', field: 'approver' }] },
  { key: 'version', label: 'সংস্করণ', sub: 'সংস্করণ · ভাষা', w: 8, fields: [{ label: 'Revision', field: 'revision' }, { label: 'Language', field: 'language' }] },
  { key: 'eff',     label: 'কার্যকরী', w: 9, sort: 'effective', field: 'effective' },
  { key: 'review',  label: 'পরবর্তী পর্যালোচনা', w: 12, sort: 'review', fields: [{ label: 'Review date', field: 'review' }, { label: 'Review state', field: 'reviewState' }] },
  { key: 'content', label: 'বিষয়বস্তু', sub: 'ধারা · মানদণ্ড', w: 9 },
  { key: 'status',  label: 'অবস্থা', sub: 'তথ্য সম্পূর্ণতা', w: 11, sort: 'status' },
  { key: 'actions', label: '', w: 5 },
];

const NARROW_PX = 900, TABLE_MIN_W = 900, COMPACT_PX = 1250, TABLE_MIN_H = 240, BOTTOM_GAP = 2, VISIBLE_ROWS = 8, ROW_MIN_H = 50;
const PREVENT_PAGE_SCROLL = true;
const wrap: CSSProperties = { wordBreak: 'break-word', overflowWrap: 'anywhere' };
const subStyle: CSSProperties = { fontSize: 10.5, color: '#64748b', fontWeight: 400, lineHeight: 1.3 };
const headBox: CSSProperties = { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 4, margin: 0, padding: 0 };
const headWrap: CSSProperties = { whiteSpace: 'normal', wordBreak: 'normal', overflowWrap: 'normal', lineHeight: 1.4 };

/** Locks every scrollable ancestor at the top so no second scrollbar runs the full height; returns the restore function. */
function lockScrollParents(start: HTMLElement | null): () => void {
  if (!PREVENT_PAGE_SCROLL) return () => {};
  const saved: { el: HTMLElement; y: string; top: number }[] = [];
  let el: HTMLElement | null = start?.parentElement ?? null;
  while (el && el !== document.documentElement) {
    const oy = getComputedStyle(el).overflowY;
    if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') { saved.push({ el, y: el.style.overflowY, top: el.scrollTop }); el.scrollTop = 0; el.style.overflowY = 'hidden'; }
    el = el.parentElement;
  }
  return () => saved.forEach(s => { s.el.style.overflowY = s.y; s.el.scrollTop = s.top; });
}
/** The lowest really visible y-position for the table: window bottom or the nearest clipping ancestor's bottom. */
function visibleBottom(start: HTMLElement | null): number {
  let bottom = window.visualViewport?.height ?? window.innerHeight;
  let el: HTMLElement | null = start?.parentElement ?? null;
  while (el && el !== document.documentElement) {
    const cs = getComputedStyle(el);
    if (['hidden', 'clip', 'auto', 'scroll', 'overlay'].includes(cs.overflowY)) bottom = Math.min(bottom, el.getBoundingClientRect().bottom - (parseFloat(cs.paddingBottom) || 0));
    el = el.parentElement;
  }
  return bottom;
}

interface Props {
  rows: PolicyRow[];
  filters: PolicyFilters;
  onFiltersChange: (f: PolicyFilters) => void;
  onEdit: (id: string) => void;
  onOpen: (id: string) => void;
  onClone: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
}

export default function PolicyStatement({ rows, filters, onFiltersChange, onEdit, onOpen, onClone, onDelete, onAdd }: Props) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [viewH, setViewH] = useState(520);
  const [narrow, setNarrow] = useState(false);
  const [compact, setCompact] = useState(false);
  const [headH, setHeadH] = useState(64);
  const [footH, setFootH] = useState(44);
  const rootRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const theadRef = useRef<HTMLTableSectionElement>(null);
  const tfootRef = useRef<HTMLTableSectionElement>(null);
  const setFilter = (p: Partial<PolicyFilters>) => onFiltersChange({ ...filters, ...p });

  const filtered = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const sum = useMemo(() => summarize(filtered), [filtered]);
  const statusCounts = useMemo(() => {
    const base = filterRows(rows, { ...filters, status: [] });
    const c: Record<string, number> = {};
    POLICY_STATUSES.forEach(s => { c[s] = 0; });
    base.forEach(r => { c[r.status]++; });
    return { total: base.length, c };
  }, [rows, filters]);

  const columnOptions = (field: string) => {
    const cols = { ...(filters.columns ?? {}) }; delete cols[field];
    const values = Array.from(new Set(filterRows(rows, { ...filters, columns: cols }).map(r => columnValue(r, field))));
    const dmy = (v: string) => v.split('-').reverse().join('-');
    if (field === 'effective' || field === 'review') return values.sort((a, b) => dmy(a).localeCompare(dmy(b)));
    return values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  };
  const setColumn = (field: string, sel: string[]) => setFilter({ columns: { ...(filters.columns ?? {}), [field]: sel } });
  const cycleSort = (field: PolicySortField) => {
    const cur = filters.sort;
    if (cur.field !== field) setFilter({ sort: { field, dir: 'asc' } });
    else if (cur.dir === 'asc') setFilter({ sort: { field, dir: 'desc' } });
    else setFilter({ sort: { field: '', dir: 'asc' } });
  };

  useLayoutEffect(() => {
    const unlock = lockScrollParents(rootRef.current);
    const measure = () => {
      const el = scrollRef.current;
      if (el) setViewH(Math.max(TABLE_MIN_H, Math.floor(visibleBottom(rootRef.current) - el.getBoundingClientRect().top - BOTTOM_GAP)));
      const w = rootRef.current?.clientWidth ?? COMPACT_PX;
      setNarrow(w < NARROW_PX); setCompact(w < COMPACT_PX);
      if (theadRef.current) setHeadH(theadRef.current.offsetHeight);
      if (tfootRef.current) setFootH(tfootRef.current.offsetHeight);
    };
    measure();
    const raf = requestAnimationFrame(measure), late = window.setTimeout(measure, 300);
    void document.fonts?.ready.then(measure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) { if (rootRef.current) ro.observe(rootRef.current); if (topRef.current) ro.observe(topRef.current); }
    window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(late); ro?.disconnect(); window.removeEventListener('resize', measure); unlock(); };
  }, []);
  useEffect(() => {
    if (!PREVENT_PAGE_SCROLL) return;
    const html = document.documentElement, body = document.body;
    const prev = { h: html.style.overflow, b: body.style.overflow };
    window.scrollTo(0, 0); html.style.overflow = 'hidden'; body.style.overflow = 'hidden';
    return () => { html.style.overflow = prev.h; body.style.overflow = prev.b; };
  }, []);

  const active = countActiveFilters(filters);
  const rowH = Math.max(ROW_MIN_H, Math.floor((viewH - headH - footH) / VISIBLE_ROWS));
  const thS: CSSProperties = { ...th, whiteSpace: 'normal', height: 'auto', minHeight: 64, paddingTop: 12, paddingBottom: 12, verticalAlign: 'top', textAlign: 'left', lineHeight: 1.4, position: 'sticky', top: 0, zIndex: 3, background: '#f1f5f9', borderBottom: `2px solid ${NAVY}`, color: NAVY, fontSize: 11.5, fontWeight: 700 };
  const lbl: CSSProperties = { fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 3 };
  const chip = (on: boolean, fg: string, bg: string): CSSProperties => ({ padding: '4px 11px', borderRadius: 16, fontSize: 12, fontWeight: 600, fontFamily: font, cursor: 'pointer', border: `1px solid ${on ? fg : '#e2e8f0'}`, background: on ? bg : '#fff', color: on ? fg : '#475569' });
  const kpi = (label: string, value: string, color = NAVY) => (
    <div style={{ background: '#fff', border: '1px solid #b4c0d0', padding: '7px 12px', flex: 1, minWidth: 140 }}>
      <div style={{ fontSize: 11, color: '#64748b', fontFamily: font, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 800, color, fontFamily: font, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  );
  const toggleStatus = (v: string) => setFilter({ status: filters.status.includes(v) ? filters.status.filter(x => x !== v) : [...filters.status, v] });

  const headCell = (c: Col) => {
    const caption = (
      <span style={headWrap} title={c.label}>{c.label}{c.sub && <span style={{ display: 'block', fontSize: 9.5, fontWeight: 400, color: '#64748b' }}>{c.sub}</span>}</span>
    );
    if (!c.sort && !c.field && !c.fields) return <div style={headBox}>{caption}</div>;
    const sorted = c.sort && filters.sort.field === c.sort;
    const group = c.fields;
    const tag = (label: string) => `${label}: `;
    const groupOptions = () => (group ?? []).flatMap(f => columnOptions(f.field).map(v => tag(f.label) + v));
    const groupSelected = (group ?? []).flatMap(f => (filters.columns?.[f.field] ?? []).map(v => (v === NONE ? NONE : tag(f.label) + v)));
    const groupChange = (sel: string[]) => {
      const cols = { ...(filters.columns ?? {}) };
      if (sel.includes(NONE)) (group ?? []).forEach(f => { cols[f.field] = [NONE]; });
      else (group ?? []).forEach(f => { cols[f.field] = sel.filter(x => x.startsWith(tag(f.label))).map(x => x.slice(tag(f.label).length)); });
      setFilter({ columns: cols });
    };
    return (
      <div style={headBox}>
        {caption}
        <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
          {c.field && <ColumnFilter label={c.label} selected={filters.columns?.[c.field] ?? []} getOptions={() => columnOptions(c.field!)} onChange={sel => setColumn(c.field!, sel)} />}
          {group && <ColumnFilter label={group.map(f => f.label).join(' / ')} selected={groupSelected} getOptions={groupOptions} onChange={groupChange} />}
          {c.sort && <button type="button" aria-label={`Sort ${c.label}`} title={sorted ? (filters.sort.dir === 'asc' ? 'Ascending — click for descending' : 'Descending — click to clear') : 'Sort ascending'} onClick={() => cycleSort(c.sort!)} style={{ ...mini(Boolean(sorted)), ...STACK_BTN }}>{sorted ? (filters.sort.dir === 'asc' ? '▲' : '▼') : '↕'}</button>}
        </span>
      </div>
    );
  };

  const iconBtn = (color: string): CSSProperties => ({ background: 'none', border: '1px solid transparent', borderRadius: 5, color, cursor: 'pointer', fontSize: 13, padding: '2px 4px', lineHeight: 1 });
  const actions = (r: PolicyRow) => confirmId === r.id ? (
    <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 11, whiteSpace: 'nowrap' }}>Sure?
      <button type="button" onClick={() => { onDelete(r.id); setConfirmId(null); }} style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: 4, padding: '2px 7px', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>Yes</button>
      <button type="button" onClick={() => setConfirmId(null)} style={{ background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: 4, padding: '2px 7px', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>No</button>
    </span>
  ) : (
    <span style={{ display: 'inline-flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
      <button type="button" className="ms-icon" onClick={() => onOpen(r.id)} title="সম্পূর্ণ ফাইল দেখুন" aria-label={`Documents of ${r.title}`} style={iconBtn('#475569')}>🖨</button>
      <button type="button" className="ms-icon" onClick={() => onClone(r.id)} title="নতুন সংস্করণ তৈরি করুন" aria-label={`New version of ${r.title}`} style={iconBtn('#7c3aed')}>⧉</button>
      <button type="button" className="ms-icon" onClick={() => onEdit(r.id)} title="সম্পাদনা" aria-label={`Edit ${r.title}`} style={iconBtn('#2563eb')}>✎</button>
      <button type="button" className="ms-icon" onClick={() => setConfirmId(r.id)} title="মুছুন" aria-label={`Delete ${r.title}`} style={iconBtn('#dc2626')}>🗑</button>
    </span>
  );
  const footBase: CSSProperties = { position: 'sticky', bottom: 0, zIndex: 2, background: '#e2e8f0', borderTop: `2px solid ${NAVY}`, padding: '12px 10px', fontFamily: font, fontSize: 13.5, fontWeight: 800, color: NAVY };

  return (
    <div ref={rootRef} className={compact ? 'ms-compact' : undefined} style={{ background: '#fff', border: '1px solid #b4c0d0', overflow: 'clip' }}>
      <style>{`
        .ms-row td { transition: background .12s; vertical-align: middle; }
        .ms-row:nth-child(even) td { background: #fafbfd; }
        .ms-row:hover td { background: #eef4ff; }
        .ms-icon:hover { background: #e2e8f0 !important; border-color: #cbd5e1 !important; }
        .ms-compact td { padding: 6px 5px !important; font-size: 11.5px !important; }
        .ms-compact th { padding: 8px 5px !important; font-size: 11px !important; }
        .ms-scroll { scrollbar-width: thin; scrollbar-color: #94a3b8 transparent; }
        .ms-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .ms-scroll::-webkit-scrollbar-track { background: transparent; }
        .ms-scroll::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 8px; border: 2px solid transparent; background-clip: padding-box; }
        .ms-scroll::-webkit-scrollbar-thumb:hover { background: #94a3b8; background-clip: padding-box; border: 2px solid transparent; }
      `}</style>

      <div ref={topRef}>
        <div style={{ padding: '8px 12px', display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #cbd5e1', background: '#f8fafc' }}>
          {kpi('নীতিমালা', String(sum.count), NAVY)}
          {kpi('প্রকাশিত', String(sum.published), '#15803d')}
          {kpi('খসড়া / পর্যালোচনাধীন', String(sum.draft), '#92400e')}
          {kpi('পর্যালোচনা মেয়াদোত্তীর্ণ', String(sum.overdue), sum.overdue ? '#b91c1c' : '#15803d')}
          {kpi('৬০ দিনের মধ্যে পর্যালোচনা', String(sum.dueSoon), sum.dueSoon ? '#c2410c' : '#15803d')}
          {kpi('সম্পূর্ণ ফাইল', `${sum.complete} / ${sum.count}`, '#1d4ed8')}
        </div>
        <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ padding: '8px 14px 4px', display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 230 }}>
              <label htmlFor="pol-q" style={lbl}>Search (title / policy no / type / prepared by / approved by)</label>
              <input id="pol-q" value={filters.search} onChange={e => setFilter({ search: e.target.value })} placeholder="Search…" autoComplete="off"
                style={{ ...inputStyle, height: CONTROL_H, background: filters.search.trim() ? '#eff6ff' : '#fff', borderColor: filters.search.trim() ? '#93c5fd' : '#cbd5e1' }} />
            </div>
            <div><span style={lbl}>Month-Year</span><MonthYearPicker basis={filters.basis} year={filters.year} month={filters.month} onChange={setFilter} /></div>
            {active > 0 && <button type="button" onClick={() => onFiltersChange(EMPTY_POLICY_FILTERS)} style={{ height: CONTROL_H, padding: '0 12px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 7, fontSize: 12, fontFamily: font, cursor: 'pointer', color: '#475569', fontWeight: 600 }}>Clear Filters ({active})</button>}
            <button type="button" onClick={onAdd} style={{ height: CONTROL_H, padding: '0 14px', background: NAVY, color: '#fff', border: 'none', borderRadius: 7, fontSize: 12.5, fontFamily: font, cursor: 'pointer', fontWeight: 700 }}>+ New policy</button>
          </div>
          <div style={{ padding: '0 14px 8px', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" aria-pressed={filters.status.length === 0} onClick={() => setFilter({ status: [] })} style={chip(filters.status.length === 0, NAVY, '#e0e7ff')}>সব {statusCounts.total}</button>
            {POLICY_STATUSES.map(s => (
              <button key={s} type="button" aria-pressed={filters.status.includes(s)} onClick={() => toggleStatus(s)} style={chip(filters.status.includes(s), POLICY_STATUS_STYLE[s].color, POLICY_STATUS_STYLE[s].bg)}>{POLICY_STATUS_STYLE[s].label} {statusCounts.c[s]}</button>
            ))}
            <span style={{ marginLeft: 'auto', fontSize: 12, color: '#64748b', fontFamily: font }}>{filtered.length} of {rows.length} records</span>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="ms-scroll" style={{ overflow: 'auto', overscrollBehavior: 'contain', scrollbarGutter: 'stable', height: 'auto', maxHeight: viewH, minHeight: TABLE_MIN_H }}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed', minWidth: narrow ? TABLE_MIN_W : 0 }}>
          <colgroup>{COLS.map(c => <col key={c.key} style={{ width: `${c.w}%` }} />)}</colgroup>
          <thead ref={theadRef} style={{ verticalAlign: 'top' }}><tr style={{ verticalAlign: 'top' }}>{COLS.map(c => <th key={c.key} style={thS}>{headCell(c)}</th>)}</tr></thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={COLS.length} style={{ ...td, textAlign: 'center', color: '#64748b', padding: 40, fontWeight: 600 }}>
                <div style={{ fontSize: 26, marginBottom: 6 }}>📑</div>
                {rows.length === 0 ? 'এখনো কোনো নীতিমালা সংরক্ষণ করা হয়নি — “+ New policy” চাপুন।' : 'বর্তমান ফিল্টারে কোনো রেকর্ড মেলেনি'}
              </td></tr>
            )}
            {filtered.map((r, i) => {
              const st = POLICY_STATUS_STYLE[r.status], rv = REVIEW_STYLE[r.reviewState], fs = STATUS_STYLE[r.fileStatus];
              return (
                <tr key={r.id || i} className="ms-row" style={{ height: rowH }}>
                  <td style={{ ...td, textAlign: 'center', fontWeight: 600, color: '#64748b', borderLeft: `3px solid ${st.dot}` }}>{i + 1}</td>
                  <td style={{ ...td, ...wrap }}>{r.policyNo || '—'}</td>
                  <td style={{ ...td, ...wrap }}>
                    <div style={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>{r.title}</div>
                    <div style={{ fontSize: 11.5, color: '#334155', lineHeight: 1.4 }}>{r.categoryLabel || '—'}</div>
                  </td>
                  <td style={{ ...td, ...wrap }}>
                    <div style={{ lineHeight: 1.35 }}>{r.preparedBy || '—'}</div>
                    <div style={subStyle}>{r.approvedBy || '—'}</div>
                  </td>
                  <td style={{ ...td, ...wrap }}><div>{r.revision || '—'}</div><div style={subStyle}>{r.language}</div></td>
                  <td style={td}><div style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{formatDMY(r.effective) || '—'}</div></td>
                  <td style={td}>
                    <div style={{ whiteSpace: 'nowrap' }}>{formatDMY(r.nextReview) || '—'}</div>
                    <span style={{ display: 'inline-block', marginTop: 2, padding: '1px 8px', borderRadius: 10, fontSize: 10.5, fontWeight: 700, background: rv.bg, color: rv.color, whiteSpace: 'nowrap' }}>
                      {rv.label}{r.reviewDays !== null && r.reviewState !== 'OK' ? ` · ${r.reviewDays < 0 ? `${-r.reviewDays} দিন আগে` : `${r.reviewDays} দিন`}` : ''}
                    </span>
                  </td>
                  <td style={{ ...td, ...wrap }}><div>{r.sectionCount} ধারা · {r.clauseCount} উপধারা</div><div style={subStyle}>{r.standardCount} মানদণ্ড</div></td>
                  <td style={td} title={r.missing.length ? `বাকি: ${r.missing.join(', ')}` : 'সব তথ্য আছে'}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: st.bg, color: st.color, whiteSpace: 'nowrap' }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: st.dot }} />{st.label}
                    </span>
                    <div style={{ ...subStyle, color: fs.color }}>{fs.label} · {r.filled}/{r.total}</div>
                  </td>
                  <td style={{ ...td, textAlign: 'center' }}>{actions(r)}</td>
                </tr>
              );
            })}
          </tbody>
          {filtered.length > 0 && (
            <tfoot ref={tfootRef}>
              <tr>
                <td colSpan={8} style={{ ...footBase, textAlign: 'right' }}>মোট ({filtered.length}টি নীতি)</td>
                <td colSpan={2} style={{ ...footBase, fontSize: 12.5, color: sum.overdue > 0 ? '#b91c1c' : '#15803d' }}>{sum.overdue > 0 ? `মেয়াদোত্তীর্ণ ${sum.overdue}` : 'সব হালনাগাদ'}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
