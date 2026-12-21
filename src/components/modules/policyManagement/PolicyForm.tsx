// ─────────────────────────────────────────────────────────────────────────────
// PolicyForm.tsx — ONE single-page entry form for the whole policy (same idea as EmployeeForm.tsx).
// Path: src/components/modules/policyManagement/PolicyForm.tsx
//
// LAYOUT
//   Fixed command bar (stays in view while the form scrolls) — progress bar "আবশ্যক তথ্য filled/total · %" ·
//     ঘর খুঁজুন · Excel থেকে নীতি ইমপোর্ট · সব বন্ধ/খুলুন
//   Sections (cards, each can be collapsed; each shows its own progress line):
//     1 টেমপ্লেট ও পরিচিতি · 2 হেডার ও অনুমোদন · 3 প্যারামিটার ও যোগাযোগ · 4 মানদণ্ড · 5 নীতির বিষয়বস্তু · 6 সংস্করণ ও পর্যালোচনা লগ
//
// HOW A POLICY IS GENERATED: pick a template (and the language) in section 1 — the title, the standards and every section of the
// policy are filled in at once. Then edit anything: rename, reorder or switch off a section, change a clause, add a clause,
// paragraph or table. Text may contain tokens ({ack} {inv} {fb} {ret} {esc} {hotline} {email} {company} {committee}) that follow
// the parameters of section 3, so changing "৩ দিন" to "৫ দিন" there updates the whole document.
//
// REQUIRED FIELDS come from policyModel.ts → REQUIRED_FIELDS: the same list the Statement uses for "তথ্য সম্পূর্ণতা".
// Nothing blocks typing — Save in the module shell only needs a title and the effective date.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState } from 'react';
import type { ChangeEvent, CSSProperties, ReactNode } from 'react';
import type { PolicyFormData, PolicyItem, PolicySection, PolicyLang, ReviewEntry } from './policy.types';
import { STANDARDS, generateEntryId } from './policy.types';
import { TEMPLATES, applyTemplate, blankClause, blankSection, blankTable, buildSeeds, getTemplate, instantiateSections } from './policyTemplates';
import { REQUIRED_FIELDS, addMonthsIso, formatDMY, POLICY_STATUSES, POLICY_STATUS_STYLE, parseJson } from './policyModel';

const font = "'Segoe UI', 'Noto Sans Bengali', system-ui, sans-serif";
const NAVY = '#1e3a5f', ACCENT = '#2563eb', ERR = '#dc2626', OK = '#15803d';
const C = { page: '#f1f5f9', card: '#ffffff', line: '#cbd5e1', soft: '#e2e8f0', text: '#0f172a', mute: '#64748b' };

type Change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
interface Props {
  formData: PolicyFormData;
  handleInputChange: Change;
  setFormData: (updater: (prev: PolicyFormData) => PolicyFormData) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBulkImport?: () => void;
}

const REQUIRED = new Set(REQUIRED_FIELDS.map(f => f.key));
const SECTIONS: { id: string; no: string; title: string; sub: string; req?: string }[] = [
  { id: 'identity', no: '১', title: 'টেমপ্লেট ও পরিচিতি', sub: 'নীতির ধরন বেছে নিলে পুরো নীতি তৈরি হয়ে যায়', req: 'identity' },
  { id: 'header', no: '২', title: 'হেডার ও অনুমোদন', sub: 'প্রতিষ্ঠান, প্রস্তুতকারী, অনুমোদনকারী ও তারিখ', req: 'header' },
  { id: 'params', no: '৩', title: 'প্যারামিটার ও যোগাযোগ', sub: 'সময়সীমা ও অভিযোগ জানানোর মাধ্যম — পুরো নীতিতে বসে যায়', req: 'params' },
  { id: 'standards', no: '৪', title: 'মানদণ্ড', sub: 'যেসব আন্তর্জাতিক ও জাতীয় মানদণ্ড নীতিতে উল্লেখ থাকবে', req: 'content' },
  { id: 'content', no: '৫', title: 'নীতির বিষয়বস্তু', sub: 'ধারা, উপধারা ও টেবিল সম্পাদনা' },
  { id: 'log', no: '৬', title: 'সংস্করণ ও পর্যালোচনা লগ', sub: 'প্রতিটি সংস্করণে কী বদলেছে' },
];
// the 'channels' fields of the model live in section 3 together with 'params'
const SECTION_REQ: Record<string, string[]> = { identity: ['identity'], header: ['header'], params: ['params', 'channels'], standards: [], content: ['content'], log: [] };

const labelStyle: CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 5, fontFamily: font };
const inputBase: CSSProperties = { width: '100%', height: 37, boxSizing: 'border-box', padding: '0 11px', border: `1px solid ${C.line}`, borderRadius: 8, background: '#fff', color: C.text, fontSize: 13, fontFamily: font, outline: 'none' };
const area: CSSProperties = { ...inputBase, height: 'auto', padding: '8px 11px', resize: 'vertical', lineHeight: 1.5 };
const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(var(--pf-cols, 4), minmax(0, 1fr))', gap: '15px 18px' };
const FORM_STYLE = `
.pf-root{--pf-cols:4}
.pf-in:focus{border-color:#2563eb !important;box-shadow:0 0 0 3px rgba(37,99,235,.16)}
.pf-in:hover:not(:disabled):not([readonly]){border-color:#94a3b8}
.pf-btn{transition:background .12s,border-color .12s,box-shadow .12s}
.pf-btn:hover:not(:disabled){box-shadow:0 1px 3px rgba(15,23,42,.18)}
.pf-bar::before{content:'';position:absolute;left:0;right:0;bottom:100%;height:44px;background:#f1f5f9}
.pf-tpl:hover{border-color:#2563eb !important}
@media (max-width:1100px){.pf-root{--pf-cols:3}}
@media (max-width:760px){.pf-root{--pf-cols:2}}
@media (max-width:480px){.pf-root{--pf-cols:1}}
`;
const btn = (primary = false): CSSProperties => ({ height: 32, padding: '0 12px', borderRadius: 7, border: primary ? 'none' : `1px solid ${C.line}`, background: primary ? ACCENT : '#fff', color: primary ? '#fff' : '#334155', fontSize: 12, fontWeight: 700, fontFamily: font, cursor: 'pointer', whiteSpace: 'nowrap' });
const tiny: CSSProperties = { width: 26, height: 26, padding: 0, border: `1px solid ${C.line}`, borderRadius: 6, background: '#fff', cursor: 'pointer', fontSize: 12, color: '#334155' };

export default function PolicyForm({ formData, handleInputChange, setFormData, onDirtyChange, onBulkImport }: Props) {
  const [left, setLeft] = useState<Set<string>>(new Set());          // required fields the user has left (turn red when empty)
  const [showAll, setShowAll] = useState(false);                     // "ঘর খুঁজুন": mark every empty required field
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [openSec, setOpenSec] = useState<Set<string>>(new Set());    // content sections whose items are being edited
  const [pendingTpl, setPendingTpl] = useState<string | null>(null);
  const [regen, setRegen] = useState(false);

  const f = formData;
  const touch = () => onDirtyChange?.(true);
  const v = (k: string) => String((f as unknown as Record<string, unknown>)[k] ?? '');
  const filledOf = (k: string): boolean => (k === 'sections' ? f.sections.length > 0 : k === 'standards' ? f.standards.length > 0 : v(k).trim() !== '');
  const bad = (k: string) => REQUIRED.has(k) && !filledOf(k) && (showAll || left.has(k));
  const leave = (k: string) => { if (REQUIRED.has(k)) setLeft(s => new Set(s).add(k)); };
  const onChange: Change = e => { touch(); handleInputChange(e); };
  const set = (patch: Partial<PolicyFormData>) => { touch(); setFormData(p => ({ ...p, ...patch })); };

  const total = REQUIRED_FIELDS.length;
  const filled = REQUIRED_FIELDS.filter(r => filledOf(r.key)).length;
  const pct = Math.round((filled / total) * 100);
  const secProgress = (id: string) => { const ids = SECTION_REQ[id] ?? []; const list = REQUIRED_FIELDS.filter(r => ids.includes(r.section)); return list.length ? { f: list.filter(r => filledOf(r.key)).length, t: list.length } : null; };

  // ── small builders ──
  const field = (key: string, label: string, o: { type?: string; options?: { v: string; l: string }[]; wide?: boolean; hint?: string; placeholder?: string; readOnly?: boolean; onChange?: Change } = {}): ReactNode => {
    const err = bad(key), req = REQUIRED.has(key);
    const common = { id: `pf-${key}`, name: key, className: 'pf-in', value: v(key), onChange: o.onChange ?? onChange, onBlur: () => leave(key), 'aria-required': req || undefined, 'aria-invalid': err || undefined } as const;
    const style = { ...inputBase, ...(err ? { borderColor: ERR, background: '#fef2f2' } : {}), ...(o.readOnly ? { background: '#f1f5f9' } : {}) };
    return (
      <div key={key} data-field={key} style={o.wide ? { gridColumn: '1 / -1' } : undefined}>
        <label htmlFor={`pf-${key}`} style={labelStyle}>{label}{req && <span style={{ color: ERR, marginLeft: 3 }} aria-hidden="true">*</span>}</label>
        {o.options
          ? <select {...common} style={style}><option value="">— বাছাই করুন —</option>{o.options.map(x => <option key={x.v} value={x.v}>{x.l}</option>)}</select>
          : <input {...common} type={o.type ?? 'text'} readOnly={o.readOnly} placeholder={o.placeholder} style={style} />}
        {err && <div role="alert" style={{ fontSize: 11.5, color: ERR, fontWeight: 600, marginTop: 3 }}>⚠ আবশ্যক</div>}
        {!err && o.hint && <div style={{ fontSize: 11, marginTop: 3, color: C.mute }}>{o.hint}</div>}
      </div>
    );
  };
  const sub = (t: string) => <div style={{ fontSize: 12, fontWeight: 800, color: NAVY, margin: '4px 0 10px', paddingBottom: 6, borderBottom: `1px solid ${C.soft}` }}>{t}</div>;

  // ── auto next-review date (effective date + review cycle), only while the user has not typed their own ──
  const autoReview = (eff: string, cycle: string) => addMonthsIso(eff, parseInt(cycle || '12', 10));
  const onEffective: Change = e => {
    const eff = e.target.value; touch();
    setFormData(p => ({ ...p, effectiveDate: eff, nextReviewDate: !p.nextReviewDate || p.nextReviewDate === autoReview(p.effectiveDate, p.reviewCycleMonths) ? autoReview(eff, p.reviewCycleMonths) : p.nextReviewDate }));
  };
  const onCycle: Change = e => {
    const cyc = e.target.value; touch();
    setFormData(p => ({ ...p, reviewCycleMonths: cyc, nextReviewDate: !p.nextReviewDate || p.nextReviewDate === autoReview(p.effectiveDate, p.reviewCycleMonths) ? autoReview(p.effectiveDate, cyc) : p.nextReviewDate }));
  };

  // ── template / language ──
  const pickTemplate = (id: string, force = false) => {
    const tpl = getTemplate(id); if (!tpl) return;
    if (!force && f.sections.length > 0 && f.templateId !== id) { setPendingTpl(id); return; }
    setPendingTpl(null); touch();
    setFormData(p => applyTemplate(tpl, p.language, p));
  };
  const setLang = (lang: PolicyLang) => { if (lang !== f.language) { set({ language: lang }); if (f.templateId && f.sections.length) setRegen(true); } };
  const regenerate = () => {
    const tpl = getTemplate(f.templateId); if (!tpl) return;
    touch(); setRegen(false);
    setFormData(p => ({ ...p, sections: instantiateSections(buildSeeds(tpl, p.language)) }));
  };

  // ── sections editor ──
  const mapSection = (id: string, fn: (s: PolicySection) => PolicySection) => set({ sections: f.sections.map(s => (s.id === id ? fn(s) : s)) });
  const moveSection = (i: number, d: -1 | 1) => { const a = [...f.sections], j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ sections: a }); };
  const mapItem = (sid: string, iid: string, fn: (i: PolicyItem) => PolicyItem) => mapSection(sid, s => ({ ...s, items: s.items.map(i => (i.id === iid ? fn(i) : i)) }));
  const toggleOpen = (id: string) => setOpenSec(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const itemEditor = (s: PolicySection, it: PolicyItem) => {
    const del = <button type="button" aria-label="মুছুন" title="মুছুন" onClick={() => mapSection(s.id, x => ({ ...x, items: x.items.filter(i => i.id !== it.id) }))} style={{ ...tiny, color: ERR }}>✕</button>;
    if (it.kind === 'p') return (
      <div key={it.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 8 }}>
        <textarea className="pf-in" rows={2} value={it.text} onChange={e => mapItem(s.id, it.id, i => (i.kind === 'p' ? { ...i, text: e.target.value } : i))} aria-label="অনুচ্ছেদ" style={{ ...area, flex: 1 }} />{del}
      </div>
    );
    if (it.kind === 'c') return (
      <div key={it.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 8 }}>
        <input className="pf-in" value={it.marker} onChange={e => mapItem(s.id, it.id, i => (i.kind === 'c' ? { ...i, marker: e.target.value } : i))} aria-label="ক্রম" style={{ ...inputBase, width: 64, flex: 'none', textAlign: 'center' }} />
        <textarea className="pf-in" rows={2} value={it.text} onChange={e => mapItem(s.id, it.id, i => (i.kind === 'c' ? { ...i, text: e.target.value } : i))} aria-label="উপধারা" style={{ ...area, flex: 1 }} />{del}
      </div>
    );
    const cols = it.widths.length;
    const setCell = (r: number, c: number, val: string) => mapItem(s.id, it.id, i => (i.kind === 'table' ? { ...i, rows: i.rows.map((row, ri) => (ri === r ? row.map((x, ci) => (ci === c ? val : x)) : row)) } : i));
    return (
      <div key={it.id} style={{ border: `1px solid ${C.soft}`, borderRadius: 8, padding: 8, marginBottom: 8, background: '#f8fafc' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: C.mute }}>টেবিল ({cols} কলাম)</span>{del}
        </div>
        {it.head && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: 6, marginBottom: 6 }}>
            {it.head.map((h, c) => <input key={c} className="pf-in" value={h} aria-label={`হেডার ${c + 1}`} onChange={e => mapItem(s.id, it.id, i => (i.kind === 'table' && i.head ? { ...i, head: i.head.map((x, ci) => (ci === c ? e.target.value : x)) } : i))} style={{ ...inputBase, height: 32, fontWeight: 700, background: '#e0f2f7' }} />)}
          </div>
        )}
        {it.rows.map((row, r) => (
          <div key={r} style={{ display: 'flex', gap: 6, marginBottom: 6, alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: 6, flex: 1 }}>
              {row.map((cell, c) => <textarea key={c} className="pf-in" rows={cell.length > 60 ? 2 : 1} value={cell} aria-label={`সারি ${r + 1} কলাম ${c + 1}`} onChange={e => setCell(r, c, e.target.value)} style={{ ...area, minHeight: 32, padding: '6px 9px' }} />)}
            </div>
            <button type="button" aria-label="সারি মুছুন" onClick={() => mapItem(s.id, it.id, i => (i.kind === 'table' ? { ...i, rows: i.rows.filter((_, ri) => ri !== r) } : i))} style={{ ...tiny, color: ERR }}>✕</button>
          </div>
        ))}
        <button type="button" className="pf-btn" onClick={() => mapItem(s.id, it.id, i => (i.kind === 'table' ? { ...i, rows: [...i.rows, i.widths.map(() => '')] } : i))} style={btn()}>+ সারি যোগ</button>
      </div>
    );
  };

  const sectionCard = (s: PolicySection, i: number) => {
    const open = openSec.has(s.id);
    const nClauses = s.items.filter(x => x.kind === 'c').length;
    return (
      <div key={s.id} style={{ border: `1px solid ${s.enabled ? C.line : C.soft}`, borderRadius: 10, marginBottom: 10, background: s.enabled ? '#fff' : '#f8fafc', opacity: s.enabled ? 1 : 0.7 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', flexWrap: 'wrap' }}>
          <input type="checkbox" checked={s.enabled} onChange={e => mapSection(s.id, x => ({ ...x, enabled: e.target.checked }))} aria-label="ধারাটি নীতিতে রাখুন" title="নীতিতে রাখুন / বাদ দিন" />
          <input className="pf-in" value={s.title} onChange={e => mapSection(s.id, x => ({ ...x, title: e.target.value }))} aria-label="ধারার শিরোনাম" style={{ ...inputBase, height: 32, flex: '1 1 240px', fontWeight: 700 }} />
          <label style={{ fontSize: 11.5, color: C.mute, display: 'inline-flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }} title="চালু থাকলে ছাপার সময় ১, ২, ৩… নম্বর বসে">
            <input type="checkbox" checked={s.auto} onChange={e => mapSection(s.id, x => ({ ...x, auto: e.target.checked }))} /> স্বয়ংক্রিয় নম্বর
          </label>
          <label style={{ fontSize: 11.5, color: C.mute, display: 'inline-flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={s.breakBefore} onChange={e => mapSection(s.id, x => ({ ...x, breakBefore: e.target.checked }))} /> নতুন পাতা
          </label>
          <span style={{ fontSize: 11.5, color: C.mute, whiteSpace: 'nowrap' }}>{s.items.length} আইটেম · {nClauses} উপধারা</span>
          <button type="button" style={tiny} aria-label="উপরে" onClick={() => moveSection(i, -1)} disabled={i === 0}>▲</button>
          <button type="button" style={tiny} aria-label="নিচে" onClick={() => moveSection(i, 1)} disabled={i === f.sections.length - 1}>▼</button>
          <button type="button" style={{ ...tiny, color: ERR }} aria-label="ধারা মুছুন" onClick={() => set({ sections: f.sections.filter(x => x.id !== s.id) })}>✕</button>
          <button type="button" className="pf-btn" onClick={() => toggleOpen(s.id)} aria-expanded={open} style={btn(open)}>{open ? 'বন্ধ করুন' : 'সম্পাদনা'}</button>
        </div>
        {open && (
          <div style={{ padding: '4px 12px 12px', borderTop: `1px solid ${C.soft}` }}>
            <div style={{ height: 8 }} />
            {s.items.length === 0 && <div style={{ fontSize: 12, color: C.mute, marginBottom: 8 }}>এই ধারায় এখনো কিছু নেই।</div>}
            {s.items.map(it => itemEditor(s, it))}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="pf-btn" style={btn()} onClick={() => mapSection(s.id, x => ({ ...x, items: [...x.items, { id: generateEntryId(), kind: 'p', text: '' }] }))}>+ অনুচ্ছেদ</button>
              <button type="button" className="pf-btn" style={btn()} onClick={() => mapSection(s.id, x => ({ ...x, items: [...x.items, blankClause(x.items.filter(y => y.kind === 'c').length, f.language)] }))}>+ উপধারা</button>
              <button type="button" className="pf-btn" style={btn()} onClick={() => mapSection(s.id, x => ({ ...x, items: [...x.items, blankTable()] }))}>+ টেবিল</button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ── review log ──
  const setLog = (list: ReviewEntry[]) => set({ reviewLog: list });
  const logCell: CSSProperties = { ...inputBase, height: 32, borderRadius: 6 };

  // ── section shell ──
  const section = (id: string, children: ReactNode): ReactNode => {
    const def = SECTIONS.find(s => s.id === id)!;
    const p = secProgress(id), isClosed = closed.has(id);
    return (
      <div key={id} id={`pf-sec-${id}`} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, marginBottom: 14 }}>
        <button type="button" aria-expanded={!isClosed} onClick={() => setClosed(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', background: 'linear-gradient(180deg,#f8fafc,#eef2f7)', border: 'none', borderBottom: isClosed ? 'none' : `1px solid ${C.soft}`, borderRadius: isClosed ? 12 : '12px 12px 0 0', cursor: 'pointer', textAlign: 'left', fontFamily: font }}>
          <span style={{ width: 28, height: 28, flex: '0 0 28px', borderRadius: '50%', background: NAVY, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13 }}>{def.no}</span>
          <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 15, fontWeight: 800, color: NAVY }}>{def.title}</span><span style={{ display: 'block', fontSize: 12, color: C.mute }}>{def.sub}</span></span>
          {p && <span style={{ fontSize: 12, fontWeight: 700, color: p.f === p.t ? OK : '#b45309' }}>{p.f === p.t ? '✓ ' : ''}{p.f}/{p.t}</span>}
          <span aria-hidden="true" style={{ color: C.mute }}>{isClosed ? '▸' : '▾'}</span>
        </button>
        {!isClosed && <div style={{ padding: 18 }}>{children}</div>}
      </div>
    );
  };

  const standardGroups = useMemo(() => Array.from(new Set(STANDARDS.map(s => s.group))), []);
  const missingFirst = () => { setShowAll(true); const k = REQUIRED_FIELDS.find(r => !filledOf(r.key))?.key; if (k) document.querySelector(`[data-field="${k}"], #pf-sec-${k === 'sections' ? 'content' : k === 'standards' ? 'standards' : 'identity'}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const statusOpts = POLICY_STATUSES.map(s => ({ v: s, l: POLICY_STATUS_STYLE[s].label }));
  const tpl = getTemplate(f.templateId);

  return (
    <div className="pf-root" style={{ background: C.page, padding: 14, fontFamily: font }}>
      <style>{FORM_STYLE}</style>

      <div className="pf-bar" style={{ position: 'sticky', top: 0, zIndex: 20, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: '8px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px', minWidth: 200 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: NAVY, marginBottom: 3 }}><span>আবশ্যক তথ্য {filled}/{total}</span><span>{pct}%</span></div>
          <div style={{ height: 7, background: C.soft, borderRadius: 4, overflow: 'hidden' }}><div style={{ width: `${pct}%`, height: '100%', background: pct === 100 ? OK : ACCENT, transition: 'width .2s' }} /></div>
        </div>
        <button type="button" className="pf-btn" style={btn()} onClick={missingFirst}>ঘর খুঁজুন</button>
        {onBulkImport && <button type="button" className="pf-btn" style={btn(true)} onClick={onBulkImport}>Excel থেকে নীতি ইমপোর্ট</button>}
        <button type="button" className="pf-btn" style={btn()} onClick={() => setClosed(closed.size ? new Set() : new Set(SECTIONS.map(s => s.id)))}>{closed.size ? 'সব খুলুন' : 'সব বন্ধ করুন'}</button>
      </div>

      {/* 1 ── template & identity */}
      {section('identity', (
        <>
          {sub('টেমপ্লেট বাছাই — নীতির ধরন')}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10, marginBottom: 12 }}>
            {TEMPLATES.map(t => {
              const on = f.templateId === t.id;
              return (
                <button key={t.id} type="button" className="pf-tpl" aria-pressed={on} onClick={() => pickTemplate(t.id)}
                  style={{ textAlign: 'left', padding: '10px 12px', borderRadius: 10, cursor: 'pointer', fontFamily: font, border: `1.5px solid ${on ? ACCENT : C.line}`, background: on ? '#eff6ff' : '#fff' }}>
                  <div style={{ fontSize: 20 }}>{t.icon}{t.ready && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 800, color: '#fff', background: OK, borderRadius: 8, padding: '1px 7px', verticalAlign: 'middle' }}>পূর্ণাঙ্গ</span>}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginTop: 2 }}>{t.bn.title}</div>
                  <div style={{ fontSize: 11, color: C.mute }}>{t.en.title}</div>
                </button>
              );
            })}
          </div>
          {pendingTpl && (
            <div role="alertdialog" style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 8, padding: '10px 14px', marginBottom: 12, fontSize: 13, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ flex: 1 }}>বর্তমান ধারাগুলো নতুন টেমপ্লেটের লেখা দিয়ে প্রতিস্থাপিত হবে। (হেডার, প্যারামিটার ও যোগাযোগ অপরিবর্তিত থাকবে।) চালিয়ে যাবেন?</span>
              <button type="button" className="pf-btn" style={btn(true)} onClick={() => pickTemplate(pendingTpl, true)}>হ্যাঁ, প্রতিস্থাপন করুন</button>
              <button type="button" className="pf-btn" style={btn()} onClick={() => setPendingTpl(null)}>না</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>নীতির ভাষা:</span>
            {(['bn', 'en'] as const).map(l => (
              <button key={l} type="button" aria-pressed={f.language === l} className="pf-btn" onClick={() => setLang(l)}
                style={{ ...btn(f.language === l) }}>{l === 'bn' ? 'বাংলা' : 'English'}</button>
            ))}
            {regen && tpl && (
              <span style={{ fontSize: 12, color: '#92400e', display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                ভাষা বদলেছে — ধারাগুলো নতুন ভাষায় তৈরি করবেন?
                <button type="button" className="pf-btn" style={btn(true)} onClick={regenerate}>পুনরায় তৈরি করুন</button>
                <button type="button" className="pf-btn" style={btn()} onClick={() => setRegen(false)}>না</button>
              </span>
            )}
          </div>
          <div style={grid}>
            {field('title', 'শিরোনাম (ইংরেজি)', { wide: false })}
            {field('titleBn', 'শিরোনাম (বাংলা)')}
            {field('policyNo', 'নীতি নং', { placeholder: 'যেমন: 14' })}
            {field('revision', 'সংস্করণ', { placeholder: '01' })}
            {field('status', 'অবস্থা', { options: statusOpts })}
            {field('category', 'নীতির ধরন', { readOnly: true, hint: 'টেমপ্লেট থেকে নেওয়া' })}
          </div>
        </>
      ))}

      {/* 2 ── header & approval */}
      {section('header', (
        <>
          <div style={grid}>
            {field('companyName', 'প্রতিষ্ঠানের নাম')}
            {field('companyAddress', 'প্রতিষ্ঠানের ঠিকানা')}
            {field('preparedBy', 'প্রস্তুতকারীর নাম')}
            {field('preparedByDesignation', 'প্রস্তুতকারীর পদবি')}
            {field('approvedBy', 'অনুমোদনকারীর নাম')}
            {field('approvedByDesignation', 'অনুমোদনকারীর পদবি')}
            {field('commitmentBy', 'অঙ্গীকারে স্বাক্ষরকারী', { hint: 'সাধারণত ব্যবস্থাপনা পরিচালক' })}
            {field('distribution', 'বিতরণ', { placeholder: 'সকল বিভাগ, নোটিশ বোর্ড' })}
            {field('effectiveDate', 'কার্যকরী তারিখ', { type: 'date', onChange: onEffective })}
            {field('reviewCycleMonths', 'পর্যালোচনার চক্র', { options: ['6', '12', '24', '36'].map(m => ({ v: m, l: `${m} মাস` })), onChange: onCycle })}
            {field('nextReviewDate', 'পরবর্তী পর্যালোচনার তারিখ', { type: 'date', hint: f.nextReviewDate ? `${formatDMY(f.nextReviewDate)} — কার্যকরী তারিখ + চক্র থেকে স্বয়ংক্রিয়` : 'কার্যকরী তারিখ দিলে স্বয়ংক্রিয় বসবে' })}
          </div>
        </>
      ))}

      {/* 3 ── parameters & channels */}
      {section('params', (
        <>
          {sub('প্যারামিটার (টেক্সটের {ack} {inv} {fb} {ret} {esc} এ বসে)')}
          <div style={grid}>
            {field('ackDays', 'প্রাপ্তি স্বীকার (কর্মদিবস)', { type: 'number' })}
            {field('resolveDays', 'নিষ্পত্তি (কর্মদিবস)', { type: 'number' })}
            {field('feedbackDays', 'ফিডব্যাক (দিন)', { type: 'number' })}
            {field('retentionYears', 'নথি সংরক্ষণ (বছর)', { type: 'number' })}
            {field('escalationHours', 'জরুরি জানানো (ঘণ্টা)', { type: 'number' })}
          </div>
          <div style={{ height: 14 }} />
          {sub('অভিযোগ জানানোর মাধ্যম')}
          <div style={grid}>
            {field('hotline', 'হটলাইন')}
            {field('email', 'ই-মেইল', { type: 'email' })}
            {field('complaintBox', 'অভিযোগ বাক্সের স্থান')}
            {field('committeeName', 'দায়িত্বপ্রাপ্ত কমিটি / ব্যক্তি')}
          </div>
          <div style={{ marginTop: 14 }}>
            <label htmlFor="pf-extraClause" style={labelStyle}>অতিরিক্ত শর্ত (নীতির শেষে আলাদা ধারা হিসেবে ছাপা হবে)</label>
            <textarea id="pf-extraClause" name="extraClause" className="pf-in" rows={2} value={f.extraClause} onChange={onChange} placeholder="প্রতিষ্ঠানের নিজস্ব কোনো শর্ত" style={area} />
          </div>
        </>
      ))}

      {/* 4 ── standards */}
      {section('standards', (
        <>
          {bad('standards') && <div role="alert" style={{ fontSize: 11.5, color: ERR, fontWeight: 600, marginBottom: 8 }}>⚠ অন্তত একটি মানদণ্ড বাছাই করুন</div>}
          {standardGroups.map(g => (
            <div key={g} style={{ marginBottom: 12 }}>
              {sub(g)}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '6px 18px' }}>
                {STANDARDS.filter(s => s.group === g).map(s => (
                  <label key={s.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, color: C.text, cursor: 'pointer', lineHeight: 1.4 }}>
                    <input type="checkbox" checked={f.standards.includes(s.id)} style={{ marginTop: 3 }}
                      onChange={e => set({ standards: e.target.checked ? [...f.standards, s.id] : f.standards.filter(x => x !== s.id) })} />{s.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </>
      ))}

      {/* 5 ── content */}
      {section('content', (
        <>
          {bad('sections') && <div role="alert" style={{ fontSize: 11.5, color: ERR, fontWeight: 600, marginBottom: 8 }}>⚠ কোনো ধারা নেই — ১ নং অংশে টেমপ্লেট বাছাই করুন অথবা নিচে ধারা যোগ করুন</div>}
          <div style={{ fontSize: 12, color: C.mute, marginBottom: 10, lineHeight: 1.6 }}>
            টেক্সটে <code>{'{ack}'}</code> <code>{'{inv}'}</code> <code>{'{fb}'}</code> <code>{'{ret}'}</code> <code>{'{esc}'}</code> <code>{'{hotline}'}</code> <code>{'{email}'}</code> <code>{'{company}'}</code> <code>{'{committee}'}</code> লিখলে ৩ নং অংশের মান বসে যাবে।
            ধারার শিরোনামে নিজের নম্বর থাকলে (যেমন “১২.ক …”) “স্বয়ংক্রিয় নম্বর” বন্ধ রাখুন।
          </div>
          {f.sections.map(sectionCard)}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <button type="button" className="pf-btn" style={btn(true)} onClick={() => { const s = blankSection('নতুন ধারা'); set({ sections: [...f.sections, s] }); setOpenSec(o => new Set(o).add(s.id)); }}>+ নতুন ধারা</button>
            {tpl && <button type="button" className="pf-btn" style={btn()} onClick={() => setRegen(true)}>টেমপ্লেট থেকে পুনরায় তৈরি…</button>}
          </div>
          {regen && tpl && (
            <div role="alertdialog" style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 8, padding: '10px 14px', marginTop: 10, fontSize: 13, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ flex: 1 }}>সব ধারা “{tpl.bn.title}” টেমপ্লেটের মূল লেখায় ফিরে যাবে — আপনার সম্পাদনা হারাবে।</span>
              <button type="button" className="pf-btn" style={btn(true)} onClick={regenerate}>হ্যাঁ, পুনরায় তৈরি করুন</button>
              <button type="button" className="pf-btn" style={btn()} onClick={() => setRegen(false)}>না</button>
            </div>
          )}
        </>
      ))}

      {/* 6 ── review log */}
      {section('log', (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: font, fontSize: 12.5 }}>
              <thead><tr style={{ background: '#eef2f7' }}>{['সংস্করণ', 'তারিখ', 'পরিবর্তনের বিবরণ', 'অনুমোদনকারী', ''].map((h, i) => <th key={i} style={{ textAlign: 'left', padding: '7px 8px', fontSize: 12, color: NAVY, border: `1px solid ${C.soft}` }}>{h}</th>)}</tr></thead>
              <tbody>
                {f.reviewLog.length === 0 && <tr><td colSpan={5} style={{ padding: 14, textAlign: 'center', color: C.mute, border: `1px solid ${C.soft}` }}>এখনো কোনো এন্ট্রি নেই</td></tr>}
                {f.reviewLog.map((r, i) => {
                  const put = (k: keyof ReviewEntry, val: string) => setLog(f.reviewLog.map((x, xi) => (xi === i ? { ...x, [k]: val } : x)));
                  return (
                    <tr key={r.id}>
                      <td style={{ padding: 4, border: `1px solid ${C.soft}`, width: 90 }}><input className="pf-in" value={r.version} onChange={e => put('version', e.target.value)} aria-label="সংস্করণ" style={logCell} /></td>
                      <td style={{ padding: 4, border: `1px solid ${C.soft}`, width: 150 }}><input className="pf-in" type="date" value={r.date} onChange={e => put('date', e.target.value)} aria-label="তারিখ" style={logCell} /></td>
                      <td style={{ padding: 4, border: `1px solid ${C.soft}` }}><input className="pf-in" value={r.change} onChange={e => put('change', e.target.value)} aria-label="পরিবর্তন" style={logCell} /></td>
                      <td style={{ padding: 4, border: `1px solid ${C.soft}`, width: 200 }}><input className="pf-in" value={r.approver} onChange={e => put('approver', e.target.value)} aria-label="অনুমোদনকারী" style={logCell} /></td>
                      <td style={{ padding: 4, border: `1px solid ${C.soft}`, width: 40, textAlign: 'center' }}><button type="button" style={{ ...tiny, color: ERR }} aria-label="মুছুন" onClick={() => setLog(f.reviewLog.filter((_, xi) => xi !== i))}>✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button type="button" className="pf-btn" style={{ ...btn(), marginTop: 10 }}
            onClick={() => setLog([{ id: generateEntryId(), version: f.revision, date: f.effectiveDate, change: '', approver: f.approvedBy }, ...f.reviewLog])}>+ নতুন এন্ট্রি (বর্তমান সংস্করণ দিয়ে)</button>
          <div style={{ marginTop: 14 }}>
            <label htmlFor="pf-notes" style={labelStyle}>অভ্যন্তরীণ মন্তব্য (ছাপা হয় না)</label>
            <textarea id="pf-notes" name="notes" className="pf-in" rows={2} value={f.notes} onChange={onChange} style={area} />
          </div>
        </>
      ))}
    </div>
  );
}

/** Re-exported so the manager can restore the lists from a saved record the same way the form expects them. */
// eslint-disable-next-line react-refresh/only-export-components -- shared helper is consumed by PolicyManagement.
export const restoreLists = (rec: Record<string, unknown>) => ({
  sections: parseJson<PolicySection[]>(rec.sectionsJson, []),
  standards: parseJson<string[]>(rec.standardsJson, []),
  reviewLog: parseJson<ReviewEntry[]>(rec.reviewLogJson, []),
});
