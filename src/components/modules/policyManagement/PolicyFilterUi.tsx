// ─────────────────────────────────────────────────────────────────────────────
// PolicyFilterUi.tsx — the two popups of the Statement toolbar, as in the Employee Statement:
//   ColumnFilter    : the header funnel (search + checkbox list, Select all / Deselect all). Portal on <body>, fixed position,
//                     so the scroll area can never clip it.
//   MonthYearPicker : the Month-Year calendar with tabs for what the month is matched against.
// Path: src/components/modules/policyManagement/PolicyFilterUi.tsx
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { MonthBasis } from './policyModel';
import { font, CONTROL_H, inputStyle, mini } from '../livingWage/ui';

export const NAVY = '#1e3a5f';
export const NONE = '\u0000none';                         // "nothing selected" marker for a column filter (empty list = no filter)
export const STACK_BTN: CSSProperties = { height: 16, minHeight: 0, lineHeight: 1, margin: 0 };
const POP_W = 268;

export function ColumnFilter({ label, selected, getOptions, onChange }: {
  label: string; selected: string[]; getOptions: () => string[]; onChange: (sel: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; maxH: number }>({ left: 8, top: 0, maxH: 360 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
    const down = below >= 280 || below >= above;
    const room = down ? below : above;
    setPos({ left: Math.max(8, Math.min(r.right - POP_W, window.innerWidth - POP_W - 8)), top: down ? r.bottom + 6 : undefined, bottom: down ? undefined : window.innerHeight - r.top + 6, maxH: Math.max(190, Math.min(400, room)) });
  };
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: MouseEvent) => { const t = e.target as Node; if (popRef.current?.contains(t) || btnRef.current?.contains(t)) return; close(); };
    const onScroll = (e: Event) => { if (!popRef.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', place);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', place); };
  }, [open]);

  const options = open ? getOptions() : [];
  const noneSelected = selected.includes(NONE);
  const allSelected = !noneSelected && selected.length === 0;
  const isChecked = (v: string) => (noneSelected ? false : allSelected ? true : selected.includes(v));
  const shown = q.trim() ? options.filter(o => o.toLowerCase().includes(q.trim().toLowerCase())) : options;
  const active = noneSelected || selected.length > 0;
  const toggle = (v: string) => {
    const current = options.filter(isChecked);
    const next = isChecked(v) ? current.filter(x => x !== v) : [...current, v];
    onChange(next.length === options.length ? [] : next.length === 0 ? [NONE] : next);
  };
  const link = (enabled: boolean, color: string): CSSProperties => ({ background: 'none', border: 'none', padding: 0, fontSize: 12, fontWeight: 700, fontFamily: font, color: enabled ? color : '#cbd5e1', cursor: enabled ? 'pointer' : 'default' });

  const popup = open ? (
    <div ref={popRef} role="dialog" aria-label={`Filter ${label}`}
      style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, width: POP_W, maxHeight: pos.maxH, zIndex: 10000, display: 'flex', flexDirection: 'column', background: '#fff', border: '1px solid #94a3b8', padding: 12, fontFamily: font, boxSizing: 'border-box' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.3 }}>{label}</div>
      <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search…" aria-label={`Search ${label}`} style={{ ...inputStyle, flex: 'none', height: 34, marginBottom: 8, boxSizing: 'border-box' }} />
      <div className="ms-scroll" style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: 2 }}>
        {shown.length === 0 && <div style={{ padding: '10px 4px', fontSize: 12, color: '#94a3b8' }}>No values</div>}
        {shown.map(o => (
          <label key={o} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '5px 4px', borderRadius: 6, cursor: 'pointer', fontSize: 12.5, color: '#1e293b', lineHeight: 1.4 }}>
            <input type="checkbox" checked={isChecked(o)} onChange={() => toggle(o)} style={{ marginTop: 2, flex: 'none' }} />
            <span style={{ minWidth: 0, wordBreak: 'break-word' }}>{o}</span>
          </label>
        ))}
      </div>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 14, marginTop: 8, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
        <button type="button" disabled={allSelected} onClick={() => onChange([])} style={link(!allSelected, '#2563eb')}>Select all</button>
        <button type="button" disabled={noneSelected} onClick={() => onChange([NONE])} style={link(!noneSelected, '#dc2626')}>Deselect all</button>
        <button type="button" onClick={() => setOpen(false)} style={{ marginLeft: 'auto', background: NAVY, color: '#fff', border: 'none', borderRadius: 8, padding: '7px 18px', fontSize: 12.5, fontWeight: 700, fontFamily: font, cursor: 'pointer' }}>Done</button>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button ref={btnRef} type="button" aria-label={`Filter ${label}`} aria-expanded={open} title={`Filter by ${label}`}
        onClick={() => { setQ(''); if (!open) place(); setOpen(o => !o); }} style={{ ...mini(active), ...STACK_BTN }}>{active ? '●' : '▾'}</button>
      {popup && createPortal(popup, document.body)}
    </>
  );
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const BASIS_TABS: { key: MonthBasis; label: string }[] = [
  { key: 'effective', label: 'কার্যকরী তারিখ' }, { key: 'review', label: 'পর্যালোচনার তারিখ' }, { key: 'saved', label: 'সংরক্ষণের তারিখ' },
];
const MY_W = 330;

export function MonthYearPicker({ basis, year, month, onChange }: {
  basis: MonthBasis; year: string; month: string; onChange: (p: { basis?: MonthBasis; year?: string; month?: string }) => void;
}) {
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(now.getFullYear());
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number }>({ left: 8, top: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const down = window.innerHeight - r.bottom - 12 >= 350 || window.innerHeight - r.bottom >= r.top;
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - MY_W - 8)), top: down ? r.bottom + 6 : undefined, bottom: down ? undefined : window.innerHeight - r.top + 6 });
  };
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { const t = e.target as Node; if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false); };
    const onScroll = (e: Event) => { if (!popRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', place);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', place); };
  }, [open]);

  const nowMonth = String(now.getMonth() + 1).padStart(2, '0');
  const on = Boolean(year);
  const label = !year ? 'All months / All years' : `${month ? MONTHS_EN[Number(month) - 1] + ' ' : 'Whole year '}${year}`;
  const basisLabel = BASIS_TABS.find(t => t.key === basis)?.label ?? '';
  const arrow: CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, lineHeight: 1, color: '#334155', padding: '2px 10px', fontFamily: font };
  const link = (enabled: boolean): CSSProperties => ({ background: 'none', border: 'none', padding: 0, fontSize: 12.5, fontWeight: 700, fontFamily: font, color: enabled ? '#2563eb' : '#cbd5e1', cursor: enabled ? 'pointer' : 'default' });

  const popup = open ? (
    <div ref={popRef} role="dialog" aria-label="Month-Year filter" style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, width: MY_W, zIndex: 10000, background: '#fff', border: '1px solid #94a3b8', padding: 12, fontFamily: font, boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', background: '#f1f5f9', padding: 3, gap: 3, marginBottom: 12 }}>
        {BASIS_TABS.map(t => (
          <button key={t.key} type="button" onClick={() => onChange({ basis: t.key })} aria-pressed={basis === t.key}
            style={{ flex: 1, border: 'none', padding: '7px 2px', fontSize: 11.5, fontWeight: 700, fontFamily: font, cursor: 'pointer', whiteSpace: 'nowrap', background: basis === t.key ? NAVY : 'transparent', color: basis === t.key ? '#fff' : '#475569' }}>{t.label}</button>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button type="button" aria-label="Previous year" onClick={() => setView(y => y - 1)} style={arrow}>‹</button>
        <button type="button" title="Whole year" onClick={() => { onChange({ year: String(view), month: '' }); setOpen(false); }}
          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 800, fontFamily: font, color: year === String(view) && !month ? '#2563eb' : '#0f172a', textDecoration: 'underline dotted', textUnderlineOffset: 3 }}>{view}</button>
        <button type="button" aria-label="Next year" onClick={() => setView(y => y + 1)} style={arrow}>›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {MONTHS_EN.map((m, k) => {
          const mm = String(k + 1).padStart(2, '0'), sel = year === String(view) && month === mm, cur = view === now.getFullYear() && mm === nowMonth;
          return (
            <button key={m} type="button" aria-pressed={sel} onClick={() => { onChange({ year: String(view), month: mm }); setOpen(false); }}
              style={{ padding: '10px 0', fontSize: 12.5, fontFamily: font, cursor: 'pointer', border: `1px solid ${sel ? NAVY : cur ? '#93c5fd' : '#e2e8f0'}`, background: sel ? NAVY : '#fff', color: sel ? '#fff' : '#334155', fontWeight: sel ? 700 : 500 }}>{m}</button>
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
        <button type="button" disabled={!on} onClick={() => { onChange({ year: '', month: '' }); setOpen(false); }} style={link(on)}>Clear</button>
        <button type="button" onClick={() => { onChange({ year: String(now.getFullYear()), month: nowMonth }); setOpen(false); }} style={link(true)}>This month</button>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button ref={btnRef} type="button" aria-expanded={open} aria-label="Month-Year filter"
        onClick={() => { if (!open) { place(); setView(year ? Number(year) : now.getFullYear()); } setOpen(o => !o); }}
        style={{ ...inputStyle, minWidth: 250, height: CONTROL_H, textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: on ? '#eff6ff' : '#fff', borderColor: on ? '#93c5fd' : '#cbd5e1' }}>
        <span>{label}{on ? ` · ${basisLabel}` : ''}</span><span aria-hidden="true" style={{ color: '#64748b' }}>▾</span>
      </button>
      {popup && createPortal(popup, document.body)}
    </>
  );
}
