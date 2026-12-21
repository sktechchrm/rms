// ─────────────────────────────────────────────────────────────────────────────
// PolicyListPrintView.tsx — Policy Register list (A4 landscape), the CURRENTLY FILTERED list.
//
// COLUMNS
//   1 SL · 2 Policy · 3 Owner & Approval · 4 Version · 5 Dates · 6 Content · 7 Status · 8 Management Sign-off
//
// Same table style as the Employee / Maternity / Final Settlement sheets: Bangla labels + digits, nothing bold in the body,
// thin crisp borders, light header band that repeats on every printed page.
// NO id="printable-area" here — PolicyFileSystem.tsx wraps it.
// Path: src/components/modules/policyManagement/PolicyListPrintView.tsx
// ─────────────────────────────────────────────────────────────────────────────

import type { ReactNode } from 'react';
import type { PolicyRow } from './policyModel';
import { formatDMY, todayIso, POLICY_STATUS_STYLE, REVIEW_STYLE } from './policyModel';
import { toBn } from './policyTemplates';
import { PrintSignatureRow } from '../../common/AuthorizationBlock';
import type { AuthorizationState } from '../../common/AuthorizationBlock';
import { BASE_PRINT_CSS, PAGE_A4_LANDSCAPE } from '../../../utils/printCSS';

interface Props { rows: PolicyRow[]; factoryName: string; factoryAddress: string; authorization: AuthorizationState; filterText?: string }

/** Column width in %, in the order of the 8 columns (adds up to 100). */
const WIDTHS = [4, 24, 15, 9, 13, 10, 9, 16];
const bn = (v: string | number): string => toBn(v);
const bnDate = (iso: string) => (iso ? bn(formatDMY(iso)) : '—');

const Line = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="esl-line-item"><div className="esl-line-label">{label}</div><div className="esl-line-value">{children}</div></div>
);

export default function PolicyListPrintView({ rows, factoryName, factoryAddress, authorization, filterText }: Props) {
  const published = rows.filter(r => r.status === 'Published').length;
  const overdue = rows.filter(r => r.reviewState === 'Overdue').length;
  return (
    <div className="bg-white max-w-full mx-auto">
      <div className="print-content p-8 print:p-0">
        <header className="print-header">
          <div className="text-center pb-3 border-b-2 border-black company-header">
            <h1 className="text-xl font-bold text-black uppercase tracking-wide company-name">{factoryName || 'FACTORY NAME'}</h1>
            <p className="text-xs text-black company-address">{factoryAddress || 'Factory Address'}</p>
          </div>
          <div className="text-center mt-3 mb-2">
            <h2 className="text-lg font-bold underline decoration-2 underline-offset-2">Policy Register (নীতিমালা রেজিস্টার)</h2>
            <div className="text-xs text-gray-700 mt-2" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, textAlign: 'left' }}>
              <div>{filterText && <div><strong>View:</strong> {filterText}</div>}</div>
              <div style={{ textAlign: 'right' }}>
                <div><strong>Printed on:</strong> {formatDMY(todayIso())}</div>
                <div><strong>Policies:</strong> {rows.length} | <strong>Published:</strong> {published} | <strong>Review overdue:</strong> {overdue}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="print-body">
          <table className="esl-table req-items-table">
            <colgroup>{WIDTHS.map((w, k) => <col key={k} style={{ width: `${w}%` }} />)}</colgroup>
            <thead>
              <tr>
                <th>SL.</th><th>Policy</th><th>Owner & Approval</th><th>Version</th><th>Dates</th><th>Content</th><th>Status</th><th>Management Sign-off</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="esl-empty">ফিল্টারের সাথে মিল আছে এমন কোনো রেকর্ড নেই</td></tr>}
              {rows.map((r, i) => (
                <tr key={r.id || i} className="req-item-row">
                  <td className="esl-c">{bn(i + 1)}</td>
                  <td>
                    <div className="esl-name">{r.title}{r.policyNo ? ` (${bn(r.policyNo)})` : ''}</div>
                    <div className="esl-mute">{r.categoryLabel || '—'}</div>
                  </td>
                  <td>
                    <Line label="প্রস্তুতকারী">{r.preparedBy || '—'}</Line>
                    <Line label="অনুমোদনকারী">{r.approvedBy || '—'}</Line>
                  </td>
                  <td>
                    <div>{r.revision ? bn(r.revision) : '—'}</div>
                    <div className="esl-mute">{r.language}</div>
                  </td>
                  <td>
                    <Line label="কার্যকরী">{bnDate(r.effective)}</Line>
                    <Line label="পর্যালোচনা">{bnDate(r.nextReview)}</Line>
                    <div className="esl-mute">{REVIEW_STYLE[r.reviewState].label}</div>
                  </td>
                  <td>
                    <div>{bn(r.sectionCount)} ধারা · {bn(r.clauseCount)} উপধারা</div>
                    <div className="esl-mute">{bn(r.standardCount)} মানদণ্ড</div>
                  </td>
                  <td>
                    <div>{POLICY_STATUS_STYLE[r.status].label}</div>
                    <div className="esl-mute">{bn(r.filled)}/{bn(r.total)}</div>
                  </td>
                  <td className="esl-sign" />
                </tr>
              ))}
              {rows.length > 0 && (
                <tr className="esl-total"><td colSpan={8} className="esl-tl">সর্বমোট ({bn(rows.length)}টি নীতি)</td></tr>
              )}
            </tbody>
          </table>
        </main>

        <footer className="print-footer mt-10"><PrintSignatureRow value={authorization} lang="en" /></footer>
      </div>

      <style>{`
        ${BASE_PRINT_CSS}
        ${PAGE_A4_LANDSCAPE}

        .esl-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 9px; line-height: 1.45; color: #0f172a; font-variant-numeric: tabular-nums; }
        /* words are never split: wrapping happens only at spaces */
        .esl-table th, .esl-table td { border: 0.5px solid #1e293b; padding: 4px 5px; vertical-align: top; font-weight: 400; word-break: normal; overflow-wrap: normal; hyphens: none; }
        .esl-table th { background: #eef2f7; color: #0f172a; text-align: left; vertical-align: middle; font-weight: 600; font-size: 8.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .esl-table .esl-c { text-align: center; }
        .esl-table .esl-mute { color: #475569; }
        .esl-table .esl-name { color: #000; margin-bottom: 1px; }
        .esl-table .esl-line-item { display: flex; justify-content: space-between; align-items: baseline; gap: 5px; }
        .esl-table .esl-line-label { flex: 1 1 auto; min-width: 0; color: #475569; font-size: 8.5px; }
        .esl-table .esl-line-value { flex: none; margin-left: auto; text-align: right; color: #000; }
        .esl-table .esl-sign { height: 50px; }
        .esl-table .esl-empty { text-align: center; padding: 16px; color: #475569; }
        .esl-table tr.esl-total td { border-top: 1.2px solid #0f172a; background: #f8fafc; padding: 5px; white-space: nowrap; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .esl-table .esl-tl { text-align: right; }

        @media print {
          body * { visibility: hidden !important; }
          #printable-area, #printable-area *, .print-content, .print-content * { visibility: visible !important; }
          #printable-area { position: absolute !important; left: 0 !important; top: 0 !important; width: 100%; background: white !important; }
          .print-content { font-size: 10pt !important; }
          .req-items-table thead { display: table-header-group; }
          .req-item-row { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}
