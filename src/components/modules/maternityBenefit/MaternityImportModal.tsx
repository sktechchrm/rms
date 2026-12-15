// ─────────────────────────────────────────────────────────────────────────────
// MaternityImportModal.tsx — "Upload data by Excel": 1 Download the template · 2 Choose the filled file (+ preview) · 3 Import.
// Path: src/components/modules/maternityBenefit/MaternityImportModal.tsx
// Choosing a file reads it at once and checks every row with the SAME rules as the form (eligibility, dates, wage); only the
// "Ready" rows are saved. The same Card No + delivery date as a saved record (or as an earlier row of the file) is never saved twice.
// Reading / cleaning: maternityImport.ts · saving: maternityBenefit.tsx (the same record the form's Save writes).
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { font } from '../livingWage/ui';
import { readMaternityFile, downloadMaternityTemplate, importedForm } from './maternityImport';
import type { ImportedMaternity } from './maternityImport';
import { computeMaternity, validateMaternity, formatDMY } from './maternityModel';

export interface ImportOutcome { saved: number; failed: number }
interface Props {
  open: boolean;
  /** `imported` = at least one record was saved (the page then opens the Statement). */
  onClose: (imported: boolean) => void;
  /** Records already saved: the same Card No + delivery date is never saved again. */
  existing: { cardNo: string; name: string; delivery: string }[];
  onImport: (items: ImportedMaternity[]) => Promise<ImportOutcome>;
}

const stepNo: CSSProperties = { width: 22, height: 22, borderRadius: '50%', background: '#0f172a', color: '#fff', fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', fontFamily: font };
const stepTitle: CSSProperties = { fontWeight: 800, fontSize: 13.5, color: '#0f172a', fontFamily: font };
const hint: CSSProperties = { fontSize: 12, color: '#64748b', fontFamily: font, lineHeight: 1.55, margin: '4px 0 10px' };
const pth: CSSProperties = { padding: '6px 10px', fontSize: 11.5, fontWeight: 700, color: '#334155', textAlign: 'left', background: '#f1f5f9', fontFamily: font, position: 'sticky', top: 0 };
const ptd: CSSProperties = { padding: '5px 10px', fontSize: 12, color: '#1e293b', fontFamily: font, borderTop: '1px solid #eef2f7', verticalAlign: 'top' };

function Step({ n, title, last, children }: { n: number; title: string; last?: boolean; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 12, padding: '14px 20px', borderBottom: last ? undefined : '1px solid #e2e8f0' }}>
      <span style={stepNo}>{n}</span>
      <div style={{ minWidth: 0, flex: 1 }}><div style={stepTitle}>{title}</div>{children}</div>
    </div>
  );
}

type Kind = 'ok' | 'invalid' | 'exists' | 'dupfile';
const keyOf = (cardNo: string, name: string, delivery: string) => `${(cardNo || name).trim().toLowerCase()}|${delivery}`;

/** The body only exists while the dialog is open, so its state starts fresh every time (no reset effect needed). */
export default function MaternityImportModal(props: Props) {
  return props.open ? <Dialog {...props} /> : null;
}

function Dialog({ onClose, existing, onImport }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ImportedMaternity[] | null>(null);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<ImportOutcome | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const close = () => onClose(Boolean(done && done.saved > 0));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const choose = async (f: File | null) => {
    setFile(f); setRows(null); setError(''); setDone(null);
    if (!f) return;
    setReading(true);
    try { setRows((await readMaternityFile(f)).employees); }
    catch (e) { setError(e instanceof Error ? e.message : 'The file could not be read.'); }
    setReading(false);
  };

  // every row is checked with the form's own rules
  const plan = useMemo(() => {
    if (!rows) return [];
    const taken = new Set(existing.map(e => keyOf(e.cardNo, e.name, e.delivery)));
    const inFile = new Set<string>();
    return rows.map(item => {
      const form = importedForm(item.values), calc = computeMaternity(form), issues = validateMaternity(form, calc);
      const why = [...issues.errors.map(e => e.text), ...item.issues.map(x => x.text)];
      const key = keyOf(form.cardNo, form.employeeName, form.possibleDeliveryDate);
      let kind: Kind = 'ok';
      if (issues.errors.length) kind = 'invalid';
      else if (taken.has(key)) { kind = 'exists'; why.unshift('Already saved (same Card No and delivery date)'); }
      else if (inFile.has(key)) { kind = 'dupfile'; why.unshift('Repeated in the file'); }
      if (kind === 'ok') inFile.add(key);
      return { item, form, calc, kind, why };
    });
  }, [rows, existing]);
  const ready = plan.filter(p => p.kind === 'ok');
  const skipped = plan.length - ready.length;

  const run = async () => {
    if (!ready.length || busy) return;
    setBusy(true);
    try { setDone(await onImport(ready.map(p => p.item))); } finally { setBusy(false); }
  };

  return createPortal(
    <div onMouseDown={e => { if (e.target === e.currentTarget && !busy) close(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label="Upload data by Excel" style={{ width: 'min(600px, 100%)', maxHeight: '100%', overflow: 'auto', background: '#fff', borderRadius: 16, boxShadow: '0 20px 50px rgba(15,23,42,.3)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '16px 20px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', borderRadius: '16px 16px 0 0' }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <span aria-hidden="true" style={{ width: 4, borderRadius: 2, background: '#0f172a' }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', fontFamily: font }}>Upload data by Excel</div>
              <div style={{ fontSize: 12, color: '#64748b', fontFamily: font }}>Add many maternity records at once — one Excel row = one record</div>
            </div>
          </div>
          <button type="button" aria-label="Close" onClick={close} disabled={busy}
            style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', fontSize: 16, color: '#334155' }}>✕</button>
        </div>

        <Step n={1} title="Download the template">
          <p style={hint}>
            Fill the “Maternity Import” sheet. Name, Joining Date, Expected Delivery Date and Monthly Wage are required. Dates are dd-mm-yyyy.
            A “1st / 2nd Inst. Paid Date” marks that installment as paid. The grey example rows are never imported.
          </p>
          <button type="button" onClick={() => { void downloadMaternityTemplate(); }}
            style={{ padding: '8px 14px', borderRadius: 8, border: '1.5px solid #2563eb', background: '#fff', color: '#2563eb', fontWeight: 700, fontSize: 12.5, fontFamily: font, cursor: 'pointer' }}>
            ⬇ Download template (.xlsx)
          </button>
        </Step>

        <Step n={2} title="Choose the filled file">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
            <input ref={pick} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0] ?? null; e.target.value = ''; void choose(f); }} />
            <button type="button" disabled={busy || Boolean(done)} onClick={() => pick.current?.click()}
              style={{ padding: '10px 16px', borderRadius: 8, border: '1.5px dashed #93c5fd', background: '#fff', color: '#2563eb', fontWeight: 700, fontSize: 12.5, fontFamily: font, cursor: 'pointer' }}>
              Choose Excel file
            </button>
            <span style={{ fontSize: 12.5, color: file ? '#0f172a' : '#64748b', fontFamily: font, wordBreak: 'break-all' }}>{file ? file.name : 'No file chosen'}</span>
          </div>

          {reading && <div style={{ marginTop: 10, fontSize: 12.5, color: '#64748b', fontFamily: font }}>Reading…</div>}
          {error && <div role="alert" style={{ margin: '10px 0 0', padding: '8px 10px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 12.5, fontWeight: 600, fontFamily: font }}>{error}</div>}

          {rows && (
            <>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                {ready.length > 0 && <span style={{ padding: '3px 10px', borderRadius: 999, background: '#dcfce7', border: '1px solid #86efac', color: '#166534', fontSize: 12, fontWeight: 700, fontFamily: font }}>{ready.length} ready</span>}
                {skipped > 0 && <span style={{ padding: '3px 10px', borderRadius: 999, background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e', fontSize: 12, fontWeight: 700, fontFamily: font }}>{skipped} to review (not imported)</span>}
              </div>
              <div style={{ marginTop: 8, border: '1px solid #e2e8f0', borderRadius: 8, maxHeight: 220, overflow: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={pth}>Row</th><th style={pth}>Name</th><th style={pth}>Card No</th><th style={pth}>Delivery</th><th style={pth}>Eligibility</th><th style={pth}>Status</th></tr></thead>
                  <tbody>
                    {plan.map((p, i) => (
                      <tr key={i}>
                        <td style={ptd}>{i + 1}</td>
                        <td style={{ ...ptd, fontWeight: 700 }}>{p.item.values.employeeName || '—'}</td>
                        <td style={ptd}>{p.item.values.cardNo || '—'}</td>
                        <td style={ptd}>{p.item.values.possibleDeliveryDate ? formatDMY(p.item.values.possibleDeliveryDate) : '—'}</td>
                        <td style={ptd}>{p.calc.eligibility || '—'}</td>
                        <td style={{ ...ptd, fontWeight: 700, color: p.kind === 'ok' ? '#166534' : '#92400e' }}>
                          {p.kind === 'ok' ? 'Ready' : 'Review'}
                          {p.why.length > 0 && <div style={{ fontWeight: 400, fontSize: 11, color: '#92400e' }}>{p.why.join(' · ')}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Step>

        <Step n={3} title="Import" last>
          {done ? (
            <div style={{ marginTop: 8 }}>
              <div role="status" style={{ padding: '8px 10px', borderRadius: 8, background: done.failed ? '#fffbeb' : '#f0fdf4', border: `1px solid ${done.failed ? '#fde68a' : '#86efac'}`, color: done.failed ? '#92400e' : '#166534', fontSize: 12.5, fontWeight: 700, fontFamily: font }}>
                {done.saved} record{done.saved === 1 ? '' : 's'} saved{done.failed ? ` · ${done.failed} failed` : ''}
              </div>
              <button type="button" onClick={close} style={{ marginTop: 10, padding: '9px 22px', borderRadius: 8, border: 'none', background: '#0f172a', color: '#fff', fontWeight: 800, fontSize: 13, fontFamily: font, cursor: 'pointer' }}>Done</button>
            </div>
          ) : (
            <button type="button" disabled={!ready.length || busy || reading} onClick={() => { void run(); }}
              style={{ marginTop: 8, padding: '9px 22px', borderRadius: 8, border: 'none', background: ready.length && !busy ? '#0f172a' : '#94a3b8', color: '#fff', fontWeight: 800, fontSize: 13, fontFamily: font, cursor: ready.length && !busy ? 'pointer' : 'not-allowed' }}>
              {busy ? 'Saving…' : ready.length ? `Import ${ready.length} record${ready.length === 1 ? '' : 's'}` : 'Import'}
            </button>
          )}
        </Step>
      </div>
    </div>,
    document.body,
  );
}