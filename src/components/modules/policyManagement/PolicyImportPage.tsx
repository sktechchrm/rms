// ─────────────────────────────────────────────────────────────────────────────
// PolicyImportPage.tsx — "Excel থেকে নীতি ইমপোর্ট": creates MANY policies at once (a page inside the module, not a popup).
// Path: src/components/modules/policyManagement/PolicyImportPage.tsx
//
//   ১. কলাম নির্বাচন — tick the columns you have, put them in order (▲ ▼ ✕). নীতির ধরন and নীতি নং are always included.
//   ২. ডেটা দিন      — paste the cells copied from Excel (same column order) or upload the filled .xlsx / .csv.
//   ৩. যাচাই ও ইমপোর্ট — every row is checked; only the valid rows are saved. A policy no + revision that already exists
//                      (or repeats inside the file) is never saved twice.
//   ONE ROW = ONE FINISHED POLICY: a row that names a policy type (e.g. whistleblowing) gets the full text of that template in
//   the chosen language when it is saved. Give the file a "Sections" / "Review Log" sheet (first column = Policy No) to bring your own text.
// Reading and cleaning of the cells is in policyExcel.ts; saving is done by the manager.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { readPolicyFile, downloadColumnTemplate, parsePastedRows } from './policyExcel';
import type { ImportedPolicy } from './policyExcel';
import { FIELD_DEFS, REQUIRED_FIELDS, DOC_DEFS, documentReadiness } from './policyModel';
import { initialFormData } from './policy.types';
import { TEMPLATES, categoryTitle } from './policyTemplates';
import { font } from '../livingWage/ui';

export interface ImportOutcome { saved: number; failed: number }
interface Props {
  existing: { policyNo: string; revision: string }[];
  onImport: (items: ImportedPolicy[]) => Promise<ImportOutcome>;
  onClose: () => void;
}

const NAVY = '#1e3a5f', ACCENT = '#2563eb', ERR = '#dc2626', OK = '#15803d', LINE = '#cbd5e1', SOFT = '#e2e8f0', MUTE = '#64748b';
const LOCKED = ['category', 'policyNo'];
const DEFAULT_COLS = [...LOCKED, 'revision', 'language', 'effectiveDate', 'preparedBy', 'approvedBy', 'hotline', 'email'];
const REQ = new Set(REQUIRED_FIELDS.map(f => f.key));
const DEF = new Map(FIELD_DEFS.map(d => [d.key, d]));
const SECTIONS = [...new Set(FIELD_DEFS.map(d => d.section))];
const DEFAULTS: Record<string, string> = Object.fromEntries(Object.entries(initialFormData).filter(([, x]) => typeof x === 'string')) as Record<string, string>;

const card: CSSProperties = { background: '#fff', border: `1px solid ${LINE}`, borderRadius: 10, marginBottom: 14, overflow: 'hidden' };
const btn: CSSProperties = { height: 34, padding: '0 14px', borderRadius: 7, border: `1px solid ${LINE}`, background: '#fff', color: '#334155', fontSize: 12.5, fontWeight: 700, fontFamily: font, cursor: 'pointer', whiteSpace: 'nowrap' };
const primary: CSSProperties = { ...btn, border: 'none', background: ACCENT, color: '#fff' };
const mini: CSSProperties = { width: 22, height: 22, padding: 0, border: 'none', background: 'none', cursor: 'pointer', fontSize: 11, color: '#334155' };

type Kind = 'ok' | 'invalid' | 'exists' | 'dupfile';
const KIND: Record<Kind, { label: string; bg: string; color: string }> = {
  ok:      { label: 'ঠিক আছে',          bg: '#dcfce7', color: '#166534' },
  invalid: { label: 'তথ্য অসম্পূর্ণ',   bg: '#fee2e2', color: '#991b1b' },
  exists:  { label: 'আগে থেকেই আছে',   bg: '#f1f5f9', color: '#475569' },
  dupfile: { label: 'ফাইলে ডুপ্লিকেট', bg: '#fef3c7', color: '#92400e' },
};
const keyOf = (no: string, rev: string) => `${no.trim().toLowerCase()}|${(rev || '01').trim().toLowerCase()}`;

function Head({ no, title, sub }: { no: string; title: string; sub: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', background: 'linear-gradient(180deg,#f8fafc,#eef2f7)', borderBottom: `1px solid ${SOFT}` }}>
      <span style={{ width: 28, height: 28, flex: '0 0 28px', borderRadius: '50%', background: NAVY, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13 }}>{no}</span>
      <div><div style={{ fontSize: 15, fontWeight: 800, color: NAVY }}>{title}</div><div style={{ fontSize: 12, color: MUTE }}>{sub}</div></div>
    </div>
  );
}

export default function PolicyImportPage({ existing, onImport, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [cols, setCols] = useState<string[]>(DEFAULT_COLS);
  const [q, setQ] = useState('');
  const [pasted, setPasted] = useState('');
  const [items, setItems] = useState<ImportedPolicy[]>([]);
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<ImportOutcome | null>(null);

  const toggle = (k: string) => { if (!LOCKED.includes(k)) setCols(c => (c.includes(k) ? c.filter(x => x !== k) : [...c, k])); };
  const addAll = (keys: string[]) => setCols(c => [...c, ...keys.filter(k => !c.includes(k))]);
  const move = (i: number, d: -1 | 1) => setCols(c => { const n = [...c], j = i + d; if (j < 0 || j >= n.length) return c; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const labels = cols.map(k => { const d = DEF.get(k); return d ? (REQ.has(k) ? `${d.en} *` : d.en) : k; });
  const copyHeader = async () => { try { await navigator.clipboard.writeText(labels.join('\t')); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { setErr('কপি করা যায়নি — ব্রাউজারের অনুমতি দিন।'); } };
  const needle = q.trim().toLowerCase();
  const shown = (sec: string) => FIELD_DEFS.filter(d => d.section === sec && (!needle || d.bn.toLowerCase().includes(needle) || d.en.toLowerCase().includes(needle) || d.key.toLowerCase().includes(needle)));

  const fromPaste = () => {
    setErr('');
    if (!pasted.trim()) { setErr('আগে Excel থেকে ডেটা কপি করে এখানে পেস্ট করুন।'); return; }
    const r = parsePastedRows(pasted, cols);
    if (!r.policies.length) { setErr('কোনো সারি পাওয়া যায়নি।'); return; }
    setItems(r.policies); setNotes([]); setSource(`পেস্ট করা ডেটা${r.headerSkipped ? ' (হেডার সারি বাদ)' : ''}`); setStep(3);
  };
  const fromFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setErr('');
    try { const r = await readPolicyFile(f); setItems(r.policies); setNotes(r.notes); setSource(`${f.name} · শিট ${r.sheet}`); setStep(3); }
    catch (e) { setErr(e instanceof Error ? e.message : 'ফাইলটি পড়া যায়নি।'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  // ── step 3: check every row ──
  const plan = useMemo(() => {
    const taken = new Set(existing.map(e => keyOf(e.policyNo, e.revision)));
    const inFile = new Set<string>();
    return items.map(p => {
      const v = p.values, why: string[] = [];
      if (!(v.category || v.title || v.titleBn)) why.push('নীতির ধরন বা শিরোনাম নেই');
      if (!v.policyNo) why.push('নীতি নং নেই');
      const k = keyOf(v.policyNo ?? '', v.revision ?? '');
      let kind: Kind = 'ok';
      if (why.length) kind = 'invalid';
      else if (taken.has(k)) { kind = 'exists'; why.push('এই নীতি নং ও সংস্করণ আগে থেকেই আছে'); }
      else if (inFile.has(k)) { kind = 'dupfile'; why.push('ফাইলের আগের সারিতে একই নীতি নং ও সংস্করণ'); }
      if (kind === 'ok') inFile.add(k);
      const tplId = v.category && TEMPLATES.some(t => t.id === v.category) ? v.category : '';
      const gen = !p.sectionRows.length && tplId;
      const ready = documentReadiness({ ...DEFAULTS, ...v }, { sections: p.sectionRows.length || (gen ? 1 : 0), standards: p.standards.length || (gen ? 1 : 0) });
      return { p, kind, why, gen: Boolean(gen), ready };
    });
  }, [items, existing]);
  const good = plan.filter(x => x.kind === 'ok');
  const count = (k: Kind) => plan.filter(x => x.kind === k).length;
  const run = async () => { setBusy(true); try { setDone(await onImport(good.map(x => x.p))); } finally { setBusy(false); } };

  const tab = (n: 1 | 2 | 3, label: string) => (
    <button type="button" onClick={() => !done && (n < step || (n === 2 && step === 1)) && setStep(n)} disabled={busy}
      style={{ padding: '5px 14px', borderRadius: 14, border: 'none', fontSize: 12, fontWeight: 700, fontFamily: font, cursor: n < step ? 'pointer' : 'default', background: n === step ? '#fff' : '#ffffff26', color: n === step ? NAVY : '#fff' }}>{label}</button>
  );

  return (
    <div style={{ fontFamily: font, background: '#f1f5f9', padding: 14 }}>
      <div style={{ background: `linear-gradient(135deg, ${NAVY}, #274c77)`, borderRadius: 12, padding: '16px 20px', color: '#fff', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, flex: 1 }}>Excel থেকে নীতি ইমপোর্ট</h2>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...btn, background: '#ffffff1f', color: '#fff', border: '1px solid #ffffff55' }}>← তালিকায় ফিরুন</button>
        </div>
        <p style={{ margin: '6px 0 10px', fontSize: 12.5, opacity: 0.92, lineHeight: 1.6 }}>
          প্রতিটি সারি একটি পূর্ণাঙ্গ নীতি: “নীতির ধরন” (যেমন whistleblowing) দিলে সেই টেমপ্লেটের সম্পূর্ণ লেখা, মানদণ্ড ও আপনার দেওয়া প্যারামিটার দিয়ে নীতি তৈরি হয়ে সংরক্ষিত হবে। একই নীতি নং ও সংস্করণ দ্বিতীয়বার ঢুকবে না।
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{tab(1, '১. কলাম নির্বাচন')}{tab(2, '২. ডেটা দিন')}{tab(3, '৩. যাচাই ও ইমপোর্ট')}</div>
      </div>

      {step === 1 && (
        <div style={card}>
          <Head no="১" title="কলাম নির্বাচন" sub="আপনার Excel শিটে যে কলামগুলো আছে সেগুলো টিক দিন এবং ক্রম ঠিক করুন" />
          <div style={{ padding: 18, display: 'grid', gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', gap: 20 }}>
            <div>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="কলাম খুঁজুন…" aria-label="কলাম খুঁজুন" style={{ width: '100%', height: 34, padding: '0 10px', border: `1px solid ${LINE}`, borderRadius: 7, marginBottom: 10, fontFamily: font, boxSizing: 'border-box' }} />
              {SECTIONS.map(sec => { const list = shown(sec); if (!list.length) return null; return (
                <div key={sec} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}><b style={{ fontSize: 12.5, color: NAVY }}>{sec}</b><button type="button" onClick={() => addAll(list.map(d => d.key))} style={{ ...mini, width: 'auto', color: ACCENT, fontWeight: 700 }}>সব যোগ</button></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '3px 14px' }}>
                    {list.map(d => (
                      <label key={d.key} style={{ display: 'flex', gap: 6, fontSize: 12.5, alignItems: 'center', cursor: LOCKED.includes(d.key) ? 'default' : 'pointer' }}>
                        <input type="checkbox" checked={cols.includes(d.key)} disabled={LOCKED.includes(d.key)} onChange={() => toggle(d.key)} />{d.bn}{REQ.has(d.key) && <span style={{ color: ERR }}>*</span>}
                      </label>
                    ))}
                  </div>
                </div>
              ); })}
            </div>
            <div>
              <b style={{ fontSize: 12.5, color: NAVY }}>কলামের ক্রম ({cols.length})</b>
              <ol style={{ margin: '8px 0', padding: 0, listStyle: 'none', maxHeight: 360, overflow: 'auto', border: `1px solid ${SOFT}`, borderRadius: 8 }}>
                {cols.map((k, i) => (
                  <li key={k} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderBottom: `1px solid ${SOFT}`, fontSize: 12.5 }}>
                    <span style={{ width: 22, color: MUTE }}>{i + 1}</span><span style={{ flex: 1 }}>{labels[i]}</span>
                    <button type="button" style={mini} aria-label="উপরে" onClick={() => move(i, -1)}>▲</button>
                    <button type="button" style={mini} aria-label="নিচে" onClick={() => move(i, 1)}>▼</button>
                    <button type="button" style={{ ...mini, color: LOCKED.includes(k) ? '#cbd5e1' : ERR }} disabled={LOCKED.includes(k)} aria-label="বাদ দিন" onClick={() => toggle(k)}>✕</button>
                  </li>
                ))}
              </ol>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" style={btn} onClick={copyHeader}>{copied ? '✓ কপি হয়েছে' : 'হেডার সারি কপি করুন'}</button>
                <button type="button" style={btn} onClick={() => void downloadColumnTemplate(cols)}>Excel টেমপ্লেট ডাউনলোড</button>
                <button type="button" style={primary} onClick={() => setStep(2)}>পরবর্তী ধাপ →</button>
              </div>
              <p style={{ fontSize: 11.5, color: MUTE, lineHeight: 1.6 }}>নীতির ধরনের মান: {TEMPLATES.map(t => t.id).join(' · ')}</p>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={card}>
          <Head no="২" title="ডেটা দিন" sub="Excel থেকে কপি করে পেস্ট করুন, অথবা পূরণ করা ফাইল দিন" />
          <div style={{ padding: 18 }}>
            <p style={{ fontSize: 12, color: MUTE, margin: '0 0 6px' }}>কলামের ক্রম: {labels.join(' · ')}</p>
            <textarea value={pasted} onChange={e => setPasted(e.target.value)} rows={8} aria-label="পেস্ট করা ডেটা" placeholder="এখানে পেস্ট করুন…" style={{ width: '100%', boxSizing: 'border-box', padding: 10, border: `1px solid ${LINE}`, borderRadius: 8, fontFamily: 'monospace', fontSize: 12 }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" style={primary} onClick={fromPaste}>পেস্ট করা ডেটা যাচাই করুন</button>
              <span style={{ color: MUTE, fontSize: 12 }}>অথবা</span>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={e => void fromFile(e.target.files?.[0])} />
              <button type="button" style={btn} disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'পড়া হচ্ছে…' : 'ফাইল বাছাই করুন (.xlsx / .csv)'}</button>
              <button type="button" style={btn} onClick={() => setStep(1)}>← কলাম</button>
            </div>
            {err && <div role="alert" style={{ color: ERR, fontWeight: 600, fontSize: 12.5, marginTop: 10 }}>⚠ {err}</div>}
          </div>
        </div>
      )}

      {step === 3 && (
        <div style={card}>
          <Head no="৩" title="যাচাই ও ইমপোর্ট" sub={source} />
          <div style={{ padding: 18 }}>
            {done ? (
              <div style={{ textAlign: 'center', padding: 20 }}>
                <div style={{ fontSize: 30 }}>{done.failed ? '⚠️' : '✅'}</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: done.failed ? '#92400e' : OK }}>{done.saved}টি নীতি সংরক্ষিত হয়েছে{done.failed ? ` · ${done.failed}টি ব্যর্থ` : ''}</div>
                <button type="button" style={{ ...primary, marginTop: 14 }} onClick={onClose}>তালিকা দেখুন</button>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  {(['ok', 'invalid', 'exists', 'dupfile'] as Kind[]).map(k => <span key={k} style={{ padding: '3px 12px', borderRadius: 14, fontSize: 12, fontWeight: 700, background: KIND[k].bg, color: KIND[k].color }}>{KIND[k].label} {count(k)}</span>)}
                </div>
                {notes.map(n => <div key={n} style={{ fontSize: 12, color: '#92400e', marginBottom: 4 }}>⚠ {n}</div>)}
                <div style={{ overflow: 'auto', maxHeight: 420, border: `1px solid ${SOFT}`, borderRadius: 8 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead><tr style={{ background: '#eef2f7', position: 'sticky', top: 0 }}>{['#', 'নীতি', 'ধরন', 'ফলাফল', 'বিষয়বস্তু', ...DOC_DEFS.map(d => d.short)].map(h => <th key={h} style={{ textAlign: 'left', padding: '6px 8px', color: NAVY, border: `1px solid ${SOFT}`, whiteSpace: 'nowrap' }}>{h}</th>)}</tr></thead>
                    <tbody>
                      {plan.map((x, i) => (
                        <tr key={i} title={x.why.join(' · ')}>
                          <td style={{ padding: '5px 8px', border: `1px solid ${SOFT}` }}>{i + 1}</td>
                          <td style={{ padding: '5px 8px', border: `1px solid ${SOFT}` }}>{x.p.label}{x.p.issues.length > 0 && <div style={{ fontSize: 11, color: '#b45309' }}>{x.p.issues.map(s => s.text).join(' · ')}</div>}</td>
                          <td style={{ padding: '5px 8px', border: `1px solid ${SOFT}` }}>{x.p.values.category ? categoryTitle(x.p.values.category, 'bn') : '—'}</td>
                          <td style={{ padding: '5px 8px', border: `1px solid ${SOFT}` }}><span style={{ padding: '2px 9px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: KIND[x.kind].bg, color: KIND[x.kind].color, whiteSpace: 'nowrap' }}>{KIND[x.kind].label}</span>{x.why.length > 0 && <div style={{ fontSize: 11, color: MUTE }}>{x.why.join(' · ')}</div>}</td>
                          <td style={{ padding: '5px 8px', border: `1px solid ${SOFT}`, whiteSpace: 'nowrap' }}>{x.p.sectionRows.length ? `${x.p.sectionRows.length} সারি (ফাইল থেকে)` : x.gen ? 'টেমপ্লেট থেকে তৈরি হবে' : '—'}</td>
                          {x.ready.map(rd => <td key={rd.id} style={{ padding: '5px 8px', border: `1px solid ${SOFT}`, textAlign: 'center', color: rd.missing.length ? '#b45309' : OK, fontWeight: 700 }} title={rd.missing.join(', ')}>{rd.missing.length ? `${rd.total - rd.missing.length}/${rd.total}` : '✓'}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button type="button" style={btn} onClick={() => setStep(2)} disabled={busy}>← ডেটা</button>
                  <button type="button" style={primary} onClick={() => void run()} disabled={busy || good.length === 0}>{busy ? 'সংরক্ষণ হচ্ছে…' : `${good.length}টি নীতি ইমপোর্ট করুন`}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
