// ─────────────────────────────────────────────────────────────────────────────
// DisciplinaryExcelImportModal.tsx — "Upload data by Excel" dialog (Disciplinary Action).
// Path: src/components/modules/disciplinaryAction/DisciplinaryExcelImportModal.tsx
//
// 1 Download the template → 2 Choose the filled file (checked immediately,
// problems listed by Excel row) → 3 Import (valid rows only).
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from 'react';
import { downloadDisciplinaryTemplate, parseDisciplinaryWorkbook } from './disciplinaryExcel';
import type { ParsedDisciplinaryImport } from './disciplinaryExcel';

const font = "'Noto Sans Bengali', Arial, sans-serif";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Saves the rows; resolves with how many were saved / skipped (already exist) / failed. */
  onImport: (rows: Record<string, string>[]) => Promise<{ saved: number; skipped: number; failed: number }>;
}

const stepNo: React.CSSProperties = {
  width: 22, height: 22, borderRadius: '50%', background: '#0f172a', color: '#fff', fontSize: 12, fontWeight: 700,
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
};
const stepTitle: React.CSSProperties = { fontSize: 14, fontWeight: 700, color: '#0f172a' };
const stepRow: React.CSSProperties = { padding: '14px 20px', borderTop: '1px solid #e5e7eb' };
const blueBtn: React.CSSProperties = {
  padding: '8px 14px', border: '1px solid #2563eb', background: '#fff', color: '#2563eb', borderRadius: 8,
  fontSize: 12.5, fontWeight: 700, fontFamily: font, cursor: 'pointer',
};

export default function DisciplinaryExcelImportModal({ open, onClose, onImport }: Props) {
  const [file, setFile]       = useState<File | null>(null);
  const [parsed, setParsed]   = useState<ParsedDisciplinaryImport | null>(null);
  const [fatal, setFatal]     = useState('');
  const [busy, setBusy]       = useState(false);
  const [result, setResult]   = useState<{ saved: number; skipped: number; failed: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null); setParsed(null); setFatal(''); setResult(null); setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
  };
  const close = () => { if (busy) return; reset(); onClose(); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, busy]);

  if (!open) return null;

  const pick = async (f: File | undefined) => {
    setParsed(null); setFatal(''); setResult(null); setFile(f ?? null);
    if (!f) return;
    setBusy(true);
    try { setParsed(await parseDisciplinaryWorkbook(f)); }
    catch (err) { setFatal(err instanceof Error ? err.message : 'Could not read this file.'); }
    finally { setBusy(false); }
  };

  const doImport = async () => {
    if (!parsed || parsed.rows.length === 0) return;
    setBusy(true);
    try { setResult(await onImport(parsed.rows)); }
    finally { setBusy(false); }
  };

  const canImport = !busy && !result && !!parsed && parsed.rows.length > 0;

  return (
    <div
      role="presentation"
      onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: font }}
    >
      <div
        role="dialog" aria-modal="true" aria-labelledby="ra-up-title"
        style={{ width: 512, maxWidth: '100%', maxHeight: '92vh', overflowY: 'auto', background: '#fff', borderRadius: 14, boxShadow: '0 20px 50px -12px rgba(15,23,42,0.45)' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '18px 20px 14px' }}>
          <div>
            <div id="ra-up-title" style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', borderLeft: '3px solid #0f172a', paddingLeft: 9 }}>
              Upload data by Excel
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, paddingLeft: 12 }}>
              Add many cases at once — one Excel row = one case
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Close"
            style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#2563eb', fontSize: 16, cursor: 'pointer', flexShrink: 0 }}>✕</button>
        </div>

        {/* 1 */}
        <div style={stepRow}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}><span style={stepNo}>1</span><span style={stepTitle}>Download the template</span></div>
          <p style={{ fontSize: 12, color: '#475569', lineHeight: 1.55, margin: '0 0 10px' }}>
            Fill the “Disciplinary Import” sheet. Required: কর্মীর নাম, কার্ড নং, কারণ দর্শানোর তারিখ and অভিযোগ.
            Fill only the steps a case has reached. Cases already saved (same কার্ড নং and কারণ দর্শানোর তারিখ) are skipped.
            Dates are dd-mm-yyyy.
          </p>
          <button type="button" onClick={() => { void downloadDisciplinaryTemplate(); }} style={blueBtn}>⬇ Download template (.xlsx)</button>
        </div>

        {/* 2 */}
        <div style={stepRow}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><span style={stepNo}>2</span><span style={stepTitle}>Choose the filled file</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => inputRef.current?.click()} disabled={busy}
              style={{ ...blueBtn, border: '1px dashed #2563eb', background: '#eff6ff' }}>Choose Excel file</button>
            <span style={{ fontSize: 12, color: '#64748b', wordBreak: 'break-all' }}>{file ? file.name : 'No file chosen'}</span>
            <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
              onChange={e => { void pick(e.target.files?.[0]); }} />
          </div>

          {busy && !result && <div style={{ fontSize: 12, color: '#64748b', marginTop: 10 }}>Working…</div>}

          {fatal && (
            <div role="alert" style={{ marginTop: 10, padding: '8px 10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 8, fontSize: 12 }}>{fatal}</div>
          )}

          {parsed && !fatal && (
            <div style={{ marginTop: 10, fontSize: 12 }}>
              <div style={{ color: '#166534', fontWeight: 600 }}>
                {parsed.rows.length} of {parsed.totalRows} row{parsed.totalRows === 1 ? '' : 's'} ready to import
                {parsed.errors.length > 0 && <span style={{ color: '#b91c1c' }}> · {parsed.errors.length} with problems (will be skipped)</span>}
              </div>
              {parsed.errors.length > 0 && (
                <ul style={{ margin: '6px 0 0', padding: '8px 10px 8px 26px', maxHeight: 130, overflowY: 'auto', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, color: '#b91c1c', lineHeight: 1.5 }}>
                  {parsed.errors.map(er => <li key={er.row}><strong>Row {er.row}:</strong> {er.message}</li>)}
                </ul>
              )}
              {parsed.totalRows === 0 && <div style={{ color: '#b91c1c', marginTop: 4 }}>No data rows found under the header row.</div>}
            </div>
          )}
        </div>

        {/* 3 */}
        <div style={{ ...stepRow, paddingBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><span style={stepNo}>3</span><span style={stepTitle}>Import</span></div>
          {result ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span role="status" style={{ fontSize: 12.5, fontWeight: 600, color: (result.failed || result.skipped) ? '#b45309' : '#166534' }}>
                {result.saved} case{result.saved === 1 ? '' : 's'} imported{result.skipped > 0 ? `, ${result.skipped} skipped (already saved)` : ''}{result.failed > 0 ? `, ${result.failed} could not be saved` : ''}.
              </span>
              <button type="button" onClick={close} style={{ ...blueBtn, background: '#0f172a', color: '#fff', border: '1px solid #0f172a' }}>Done</button>
            </div>
          ) : (
            <button type="button" onClick={() => { void doImport(); }} disabled={!canImport}
              style={{
                padding: '9px 22px', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, fontFamily: font, color: '#fff',
                background: canImport ? '#0f172a' : '#9ca3af', cursor: canImport ? 'pointer' : 'not-allowed',
              }}>{busy && parsed ? 'Importing…' : 'Import'}</button>
          )}
        </div>
      </div>
    </div>
  );
}
