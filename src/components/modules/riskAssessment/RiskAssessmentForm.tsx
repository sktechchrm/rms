// ─────────────────────────────────────────────────────────────────────────────
// RiskAssessmentForm.tsx — card-style entry form (same look as the Audit Details card).
// Path: src/components/modules/riskAssessment/RiskAssessmentForm.tsx
//
// Card header (dark bar + title, green round "Upload data by Excel" button, divider),
// then a 4-column grid of labelled, rounded fields.
// Likelihood (1–5) × Severity (1–5) → score and level are calculated live.
// Dates use DateFieldDMY (typed DD-MM-YYYY or calendar) from the CAP form.
// Section: pick from the list or type any name.
// Text boxes are 2 lines high and can be dragged taller when needed.
// ─────────────────────────────────────────────────────────────────────────────

import {
  RISK_LEVEL_STYLE, LIKELIHOOD_OPTIONS, SEVERITY_OPTIONS, parseScale, levelFromScore, assessmentText,
} from './types';
import type { RiskAssessmentData } from './types';
import { DateFieldDMY } from '../correctiveAction/CorrectiveActionForm';

const font = "'Noto Sans Bengali', Arial, sans-serif";
const CONTROL_H = 36;

/** Excel-style sheet icon (document with an "X"). */
export function ExcelIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9.5 12.5l5 5M14.5 12.5l-5 5" />
    </svg>
  );
}

/** Sheet with an up-arrow — "upload Excel". */
function UploadSheetIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M12 17v-5M9.5 14l2.5-2.5 2.5 2.5" />
    </svg>
  );
}

const fieldWrap: React.CSSProperties = { minWidth: 0 };
const labelStyle: React.CSSProperties = {
  fontSize: 12, fontWeight: 600, fontFamily: font, color: '#1e293b', display: 'block', marginBottom: 5,
  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
};
const inputStyle: React.CSSProperties = {
  width: '100%', height: CONTROL_H, padding: '0 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 12.5,
  fontFamily: font, background: '#fff', color: '#1e293b', outline: 'none', boxSizing: 'border-box',
};
const areaStyle: React.CSSProperties = {
  ...inputStyle, height: 58, minHeight: 44, padding: '8px 12px', resize: 'vertical', lineHeight: 1.4,
};

const FORM_CSS = `
  .ra-form { container-type: inline-size; }
  .ra-form input:focus-visible, .ra-form select:focus-visible, .ra-form textarea:focus-visible {
    border-color: #2563eb !important; box-shadow: 0 0 0 3px rgba(37,99,235,0.15);
  }
  .ra-form .ra-up:hover { background: #dcfce7 !important; }
  .ra-form .ra-up:focus-visible { outline: 2px solid #16a34a; outline-offset: 2px; }
  .ra-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 18px; align-items: start; }
  .ra-grid > .s2 { grid-column: span 2; }
  @container (max-width: 700px) {
    .ra-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (max-width: 420px) {
    .ra-grid { grid-template-columns: minmax(0, 1fr); }
    .ra-grid > .s2 { grid-column: span 1; }
  }
`;

const SECTION_SUGGESTIONS = [
  'কাটিং', 'সেলাই', 'ফিনিশিং', 'প্যাকিং', 'কোয়ালিটি', 'স্টোর', 'জেনারেটর রুম', 'বয়লার',
  'মেইনটেন্যান্স', 'ক্যান্টিন', 'অফিস',
];

interface Props {
  data: RiskAssessmentData;
  setData: (data: RiskAssessmentData) => void;
  /** Sections already used in saved entries (added to the suggestions). Optional. */
  savedSections?: string[];
  /** Opens the "Upload data by Excel" dialog. */
  onImportExcel?: () => void;
}

export default function RiskAssessmentForm({ data, setData, savedSections = [], onImportExcel }: Props) {
  const set = <K extends keyof RiskAssessmentData>(field: K, value: RiskAssessmentData[K]) =>
    setData({ ...data, [field]: value });

  const l = parseScale(data.likelihood);
  const s = parseScale(data.severity);
  const level = l && s ? levelFromScore(l * s) : '';
  const st = level ? RISK_LEVEL_STYLE[level] : null;

  const sectionOptions = Array.from(new Set([...SECTION_SUGGESTIONS, ...savedSections.map(x => x.trim()).filter(Boolean)]));

  return (
    <div
      className="ra-form"
      style={{
        background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15,23,42,0.06)',
        boxSizing: 'border-box', width: '100%', maxWidth: '100%', overflowWrap: 'anywhere', overflow: 'hidden',
      }}
    >
      <style>{FORM_CSS}</style>

      {/* Card header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 14px', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700, fontFamily: font, color: '#0f172a' }}>
          <span aria-hidden="true" style={{ width: 3, height: 15, background: '#0f172a', borderRadius: 1 }} />
          Risk Details
        </div>
        {onImportExcel && (
          <button
            type="button" className="ra-up" onClick={onImportExcel} title="Upload data by Excel" aria-label="Upload data by Excel"
            style={{
              width: 30, height: 30, borderRadius: '50%', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              border: '1.5px solid #4ade80', background: '#f0fdf4', color: '#16a34a', cursor: 'pointer',
            }}
          ><UploadSheetIcon size={16} /></button>
        )}
      </div>

      <div className="ra-grid" style={{ padding: '12px 14px 16px' }}>

        {/* Row 1 — where, what, how likely, how severe */}
        <div style={fieldWrap}>
          <label style={labelStyle}>বিভাগ / ক্ষেত্র *</label>
          <input list="ra-section-list" value={data.section} onChange={e => set('section', e.target.value)}
            placeholder="নির্বাচন বা লিখুন" autoComplete="off" style={inputStyle} />
          <datalist id="ra-section-list">{sectionOptions.map(x => <option key={x} value={x} />)}</datalist>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>ঝুঁকির উৎস / কার্যক্রম</label>
          <input value={data.source} onChange={e => set('source', e.target.value)}
            placeholder="যেমনঃ কাপড় কাটার মেশিন পরিচালনা" style={inputStyle} />
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>সম্ভাবনা *</label>
          <select value={data.likelihood} onChange={e => set('likelihood', e.target.value)} style={inputStyle}>
            <option value="">নির্বাচন</option>
            {LIKELIHOOD_OPTIONS.map((o, i) => <option key={o} value={String(i + 1)}>{o}</option>)}
          </select>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>তীব্রতা *</label>
          <select value={data.severity} onChange={e => set('severity', e.target.value)} style={inputStyle}>
            <option value="">নির্বাচন</option>
            {SEVERITY_OPTIONS.map((o, i) => <option key={o} value={String(i + 1)}>{o}</option>)}
          </select>
        </div>

        {/* Row 2 */}
        <div className="s2" style={fieldWrap}>
          <label style={labelStyle}>চিহ্নিত বিপদ / ঝুঁকি *</label>
          <textarea value={data.riskIdentification} onChange={e => set('riskIdentification', e.target.value)} style={areaStyle} />
        </div>
        <div className="s2" style={fieldWrap}>
          <label style={labelStyle}>সম্ভাব্য প্রভাব / পরিণতি</label>
          <textarea value={data.impact} onChange={e => set('impact', e.target.value)} style={areaStyle} />
        </div>

        {/* Row 3 */}
        <div className="s2" style={fieldWrap}>
          <label style={labelStyle}>বিদ্যমান নিয়ন্ত্রণ ব্যবস্থা</label>
          <textarea value={data.remedy} onChange={e => set('remedy', e.target.value)} style={areaStyle} />
        </div>
        <div className="s2" style={fieldWrap}>
          <label style={labelStyle}>ঝুঁকির মূল কারণ</label>
          <textarea value={data.causeInvestigation} onChange={e => set('causeInvestigation', e.target.value)} style={areaStyle} />
        </div>

        {/* Row 4 */}
        <div className="s2" style={fieldWrap}>
          <label style={labelStyle}>সংশোধনমূলক / প্রতিরোধমূলক ব্যবস্থা</label>
          <textarea value={data.correctiveAction} onChange={e => set('correctiveAction', e.target.value)} style={areaStyle} />
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>ব্যবস্থা গ্রহণের তারিখ</label>
          <div style={{ display: 'flex', minWidth: 0 }}>
            <DateFieldDMY
              value={data.correctiveActionDate}
              onChange={v => set('correctiveActionDate', v)}
              ariaLabel="ব্যবস্থা গ্রহণের তারিখ"
              clearable
              boxStyle={{ ...inputStyle, display: 'flex', alignItems: 'center' }}
            />
          </div>
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle} title="সম্ভাবনা × তীব্রতা = ঝুঁকির মাত্রা">ঝুঁকির মাত্রা</label>
          <div
            title="সম্ভাবনা × তীব্রতা = ঝুঁকির মাত্রা"
            style={{
              ...inputStyle, display: 'flex', alignItems: 'center', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden',
              background: st ? st.bg : '#f8fafc', color: st ? st.color : '#94a3b8', borderColor: st ? 'transparent' : '#e2e8f0',
            }}
          >
            {l && s ? assessmentText(l, s, level) : '—'}
          </div>
        </div>

        {/* Row 5 */}
        <div style={fieldWrap}>
          <label style={labelStyle}>দায়িত্বপ্রাপ্ত ব্যক্তির নাম</label>
          <input value={data.responsiblePersonName} onChange={e => set('responsiblePersonName', e.target.value)} style={inputStyle} />
        </div>
        <div style={fieldWrap}>
          <label style={labelStyle}>পদবি</label>
          <input value={data.responsiblePersonDesignation} onChange={e => set('responsiblePersonDesignation', e.target.value)} style={inputStyle} />
        </div>
        <div className="s2" style={fieldWrap}>
          <label style={labelStyle}>মন্তব্য</label>
          <input value={data.remarks} onChange={e => set('remarks', e.target.value)} style={inputStyle} />
        </div>

      </div>
    </div>
  );
}