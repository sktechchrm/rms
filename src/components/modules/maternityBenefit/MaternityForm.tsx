// ─────────────────────────────────────────────────────────────────────────────
// MaternityForm.tsx — one compact entry form: employee · dates · wage · benefit calculation · installments.
// Same look as the Final Settlement form: white step cards (title only), three-block employee section,
// wage tiles in ONE row, a neutral line list with a slim coloured top edge, and one large result bar.
// Replaces maternityBenefitTable.tsx. Every calculated figure comes from computeMaternity() (read-only here).
// Per-installment fields (current-month wage, payable earned leave, others) are the SELECTED installment's own
// draft — switching the installment switches which draft you edit (same rule as before).
// No buttons here: Save / Reset come from the page, outputs from the ফলাফল list.
// Path: src/components/modules/maternityBenefit/MaternityForm.tsx
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect } from 'react';
import type { ReactNode, CSSProperties } from 'react';
import type { MaternityFormData, MaternityInstallment } from './MaternityBenefitTypes';
import { STATIC_DATA, getActiveInstallmentDraft, updateActiveInstallmentField, resolveDefaultInstallment } from './MaternityBenefitTypes';
import { MaternityFormula } from './MaternityFormula';
import { PAY_RULES, formatDMY, money } from './maternityModel';
import type { MaternityCalc, MaternityIssues } from './maternityModel';
import { LAW_REFERENCES } from '../../common/Lawreferences';
import { DateFieldDMY } from '../correctiveAction/CorrectiveActionForm';
import { StepCard, IconAction, ExcelIcon } from '../finalSettlement/SettlementSectionCard';
import InfoBall from '../livingWage/InfoBall';
import { font, labelStyle, inputStyle, readStyle, FORM_CSS } from '../livingWage/ui';

interface Props {
  data: MaternityFormData;
  setData: (d: MaternityFormData) => void;
  calc: MaternityCalc;
  issues: MaternityIssues;
  showErrors: boolean;
  /** Opens the Excel import page (many records at once). Omitted while a saved record is being edited. */
  onBulkImport?: () => void;
}

/** প্রসূতি কল্যাণ সুবিধা — ধারা ৪৬ ও ৪৭ (shown in the ⓘ next to the benefit line). */
const MATERNITY_LAW_TEXT = 'বাংলাদেশ শ্রম (সংশোধন) আইন অনুযায়ী সংশোধিত ধারা ৪৬ ও ৪৭ অনুসারে, যোগ্য নারী শ্রমিক সন্তান প্রসবের সম্ভাব্য তারিখের পূর্ববর্তী ৬০ দিন এবং প্রসবের পরবর্তী ৬০ দিনসহ মোট ১২০ দিনের প্রসূতি কল্যাণ সুবিধা পাবেন। এ সুবিধা পেতে হলে তাঁকে প্রসবের আগে মালিকের অধীনে কমপক্ষে ৬ মাস কাজ করতে হবে। তবে, প্রসবের সময় তাঁর দুই বা ততোধিক জীবিত সন্তান থাকলে তিনি প্রসূতি কল্যাণ সুবিধা পাবেন না, যদিও প্রাপ্য ছুটি পাবেন।';

const inline: CSSProperties = { ...inputStyle, width: 64, padding: '4px 6px', textAlign: 'center', fontWeight: 700 };
const dateBox = { padding: '7px 10px', fontSize: 12.5 };
const sel: CSSProperties = { ...inputStyle, width: 'auto', padding: '4px 8px' };

/** A small read-only fact (eligibility, checks, due dates): neutral box, only the text colour carries good / bad. */
function Chip({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  const fg = tone === 'good' ? '#15803d' : tone === 'bad' ? '#b91c1c' : '#1e3a5f';
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', minWidth: 118 }}>
      <div style={{ fontSize: 10.5, color: '#64748b', fontFamily: font }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 14, color: fg, fontFamily: font }}>{value}</div>
    </div>
  );
}

/** A wage tile: small one-line label over a bold value (a derived amount or an editable one). */
function Tile({ label, hl, field, children }: { label: string; hl?: boolean; field?: string; children: ReactNode }) {
  return (
    <div className="mbf-tile" data-field={field} style={{ padding: '9px 10px', borderRadius: 12, background: hl ? '#eef4ff' : '#f8fafc', border: `1px solid ${hl ? '#c7d7fe' : '#e2e8f0'}`, minWidth: 0 }}>
      <div title={label} style={{ fontSize: 11, color: '#475569', fontFamily: font, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, fontWeight: 800, fontSize: 15, color: '#0f172a', fontFamily: font, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', minWidth: 0 }}>{children}</div>
    </div>
  );
}

/** One line of the benefit card: label (+ inline inputs) on the left, the amount on the right. */
function Line({ label, amount, info, children }: { label: ReactNode; amount: string; info?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mbf-line" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 10, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid rgba(15,23,42,.08)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', fontSize: 12.5, fontFamily: font, color: '#1e293b', minWidth: 0 }}>{label}{children}{info}</div>
      <span style={{ fontWeight: 800, fontSize: 14, fontFamily: font, color: '#0f172a', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>৳ {amount}</span>
    </div>
  );
}

export default function MaternityForm({ data, setData, calc, issues, showErrors, onBulkImport }: Props) {
  const set = (k: keyof MaternityFormData, v: string) => setData({ ...data, [k]: v });
  const draft = getActiveInstallmentDraft(data.installments, data.activeInstallmentType);
  const setDraft = (field: keyof MaternityInstallment, value: string) =>
    setData({ ...data, installments: updateActiveInstallmentField(data.installments, data.activeInstallmentType, field, value) });

  const errorOf = (field: string) => (showErrors ? issues.errors.find(e => e.field === field)?.text : undefined);
  const err = (field: string) => { const m = errorOf(field); return m ? <div role="alert" style={{ marginTop: 3, fontSize: 11.5, color: '#dc2626', fontWeight: 600, fontFamily: font }}>{m}</div> : null; };
  const bad = (field: string): CSSProperties => (errorOf(field) ? { borderColor: '#dc2626' } : {});
  // Dynamic year lists (grow every year); a saved year outside the range is still listed.
  const latestYears = MaternityFormula.getYearOptions(data.latestYear);
  const currentYears = MaternityFormula.getYearOptions(draft.currentYear);
  const hasDates = Boolean(data.joiningDate && data.possibleDeliveryDate);
  const hasIssues = (showErrors && issues.errors.length > 0) || issues.warnings.length > 0;

  // The installment dropdown must hold a REAL installment as soon as the employee is eligible — typed by hand or loaded from a
  // saved record. STATIC_DATA lists a blank placeholder first, so "empty" is checked against the real options only.
  // The choice is the next installment still to pay (see resolveDefaultInstallment in MaternityBenefitTypes.ts).
  const realInstallments = STATIC_DATA.benefitInstallments.map(o => o.value).filter(Boolean);
  const defaultInstallment = resolveDefaultInstallment(data.installments);
  const needsInstallment = calc.eligible && defaultInstallment !== '' && !realInstallments.includes(data.activeInstallmentType);
  useEffect(() => {
    if (needsInstallment) setData({ ...data, activeInstallmentType: defaultInstallment });
  }, [needsInstallment, defaultInstallment, data, setData]);
  const shownInstallment = needsInstallment ? defaultInstallment : data.activeInstallmentType;

  const paidRows = data.installments.filter(i => i.status === 'paid').map(i => {
    const el = MaternityFormula.calculatePayableEarnedLeave(i.payableEarnedLeaveDays, calc.dailyStr);
    const amount = Number(i.amount) || 0, salary = Number(i.salary) || 0, others = Number(i.others) || 0;
    return { type: i.type, date: i.date, amount, salary, el, others, total: amount + salary + el + others };
  });
  // The installment being worked on right now but NOT saved as paid yet (e.g. the 2nd while only the 1st is paid):
  // it is shown as a "draft" row so the table always matches the dropdown. It is never part of the paid totals.
  const activeType = data.activeInstallmentType;
  const pendingRow = calc.eligible && activeType && !paidRows.some(r => r.type === activeType)
    ? { type: activeType, amount: calc.benefit, salary: calc.salary, el: calc.payableEL, others: calc.others, total: calc.total }
    : null;
  const sum = (k: 'amount' | 'salary' | 'el' | 'others' | 'total') => paidRows.reduce((s, r) => s + r[k], 0);
  const th: CSSProperties = { padding: '8px 6px', fontSize: 10.5, fontWeight: 700, fontFamily: font, color: '#1e3a5f', background: '#f1f5f9', borderBottom: '2px solid #1e3a5f', textAlign: 'right', whiteSpace: 'nowrap' };
  const td: CSSProperties = { padding: '7px 6px', fontSize: 11.5, fontFamily: font, borderBottom: '1px solid #e2e8f0', textAlign: 'right', fontVariantNumeric: 'tabular-nums' };

  return (
    <div className="lw-form" style={{ width: '100%', maxWidth: '100%' }}>
      <style>{FORM_CSS}</style>
      <style>{`
        .mbf-stack { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
        .mbf-emp { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.3fr) minmax(0, 1fr); }
        .mbf-emp > div { padding: 0 14px; min-width: 0; }
        .mbf-emp > div:first-child { padding-left: 0; }
        .mbf-emp > div:last-child { padding-right: 0; }
        .mbf-emp > div + div { border-left: 1px solid #e2e8f0; }
        .mbf-g2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .mbf-tiles { display: flex; gap: 10px; align-items: stretch; }
        .mbf-tile { flex: 1 1 0; min-width: 0; }
        .mbf-bar { width: 1px; background: #94a3b8; flex: none; }
        .mbf-tin { border: none; border-bottom: 1.5px dashed #94a3b8; background: transparent; outline: none; width: 100%; min-width: 0; font: inherit; font-weight: 800; color: #0f172a; padding: 0; }
        .mbf-tin:focus { border-bottom: 1.5px solid #2563eb; }
        .mbf-ab { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 12px; align-items: stretch; }
        .mbf-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
        .mbf-line:last-of-type { border-bottom: none; }
        @media (max-width: 1100px) { .mbf-ab { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 900px) {
          .mbf-emp { grid-template-columns: minmax(0, 1fr); gap: 10px; }
          .mbf-emp > div { padding: 0 !important; border-left: none !important; }
          .mbf-tiles { flex-wrap: wrap; }
          .mbf-tile { flex: 1 1 45%; }
          .mbf-bar { display: none; }
        }
      `}</style>

      <div className="mbf-stack">

        {hasIssues && (
          <div role="status" style={{ background: showErrors && issues.errors.length ? '#fff5f5' : '#fffbeb', border: `1px solid ${showErrors && issues.errors.length ? '#fecaca' : '#fde68a'}`, borderRadius: 12, padding: '10px 14px', fontFamily: font }}>
            {showErrors && issues.errors.map((e, k) => <div key={`e${k}`} style={{ fontSize: 12.5, color: '#b91c1c', fontWeight: 600, marginBottom: 2 }}>✕ {e.text}</div>)}
            {issues.warnings.map((m, k) => <div key={`w${k}`} style={{ fontSize: 12.5, color: '#92400e', marginBottom: 2 }}>⚠ {m}</div>)}
          </div>
        )}

        {/* ── Employee + dates ── */}
        <StepCard title="কর্মীর তথ্য ও তারিখ সমূহ"
          right={onBulkImport ? <IconAction title="Excel দিয়ে একসাথে অনেক রেকর্ড ইমপোর্ট" tone="green" onClick={onBulkImport}><ExcelIcon /></IconAction> : undefined}>
          <div className="mbf-emp">
            <div>
              <div className="mbf-g2">
                <div data-field="employeeName"><label style={labelStyle}>নাম *</label><input value={data.employeeName} onChange={e => set('employeeName', e.target.value)} style={{ ...inputStyle, ...bad('employeeName') }} />{err('employeeName')}</div>
                <div><label style={labelStyle}>কার্ড নং</label><input value={data.cardNo} onChange={e => set('cardNo', e.target.value)} style={inputStyle} /></div>
                <div><label style={labelStyle}>সেকশন</label><input value={data.section} onChange={e => set('section', e.target.value)} style={inputStyle} /></div>
                <div><label style={labelStyle}>পদবী / ক্যাটাগরি</label><input value={data.designation} onChange={e => set('designation', e.target.value)} style={inputStyle} /></div>
              </div>
            </div>
            <div>
              <div className="mbf-g2">
                <div data-field="joiningDate">
                  <label style={labelStyle}>যোগদানের তারিখ *</label>
                  <div style={{ display: 'flex' }}><DateFieldDMY value={data.joiningDate} onChange={v => set('joiningDate', v)} ariaLabel="Joining date" max={data.possibleDeliveryDate || undefined} clearable invalid={Boolean(errorOf('joiningDate'))} boxStyle={dateBox} /></div>
                  {err('joiningDate')}
                </div>
                <div>
                  <label style={labelStyle}>নোটিশের তারিখ</label>
                  <div style={{ display: 'flex' }}><DateFieldDMY value={data.maternityLeavenoticedDate ?? ''} onChange={v => set('maternityLeavenoticedDate', v)} ariaLabel="Notice date" clearable boxStyle={dateBox} /></div>
                </div>
                <div>
                  <label style={labelStyle}>প্রসূতি লক্ষণের তারিখ</label>
                  <div style={{ display: 'flex' }}><DateFieldDMY value={data.maternitySymptomDate} onChange={v => set('maternitySymptomDate', v)} ariaLabel="Symptom date" clearable boxStyle={dateBox} /></div>
                </div>
                <div data-field="possibleDeliveryDate">
                  <label style={labelStyle}>সম্ভাব্য প্রসবের তারিখ *</label>
                  <div style={{ display: 'flex' }}><DateFieldDMY value={data.possibleDeliveryDate} onChange={v => set('possibleDeliveryDate', v)} ariaLabel="Possible delivery date" min={data.joiningDate || undefined} clearable invalid={Boolean(errorOf('possibleDeliveryDate'))} boxStyle={dateBox} /></div>
                  {err('possibleDeliveryDate')}
                </div>
              </div>
            </div>
            <div>
              <div><label style={labelStyle}>জীবিত সন্তান সংখ্যা</label><input type="number" min="0" value={data.aliveChildren} onChange={e => set('aliveChildren', e.target.value)} style={inputStyle} /></div>
              <div className="mbf-g2" style={{ marginTop: 10 }}>
                <div><label style={labelStyle}>ছুটি শুরু <span style={{ fontSize: 10, color: '#94a3b8' }}>স্বয়ংক্রিয়</span></label><div style={readStyle}>{formatDMY(calc.leaveStart) || '—'}</div></div>
                <div><label style={labelStyle}>ছুটি শেষ <span style={{ fontSize: 10, color: '#94a3b8' }}>স্বয়ংক্রিয়</span></label><div style={readStyle}>{formatDMY(calc.leaveEnd) || '—'}</div></div>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 12, borderLeft: '3px solid #2563eb', background: '#f8fafc', borderRadius: 8, padding: '8px 12px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6, fontFamily: font }}>যোগ্যতা ও সময়সীমা — স্বয়ংক্রিয় হিসাব</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Chip label="চাকরির মেয়াদ" value={hasDates ? `${calc.years} বছর ${calc.months} মাস ${calc.days} দিন` : '—'} />
              <Chip label="সুবিধা প্রাপ্তির ধরণ" value={calc.eligibility || '—'} tone={!calc.eligibility ? undefined : calc.eligible ? 'good' : 'bad'} />
              {hasDates && <Chip label="মেয়াদ ≥ ৬ মাস" value={calc.serviceOk ? '✓ হ্যাঁ' : '✕ না'} tone={calc.serviceOk ? 'good' : 'bad'} />}
              {hasDates && <Chip label="জীবিত সন্তান ≤ ১" value={calc.childrenOk ? '✓ হ্যাঁ' : '✕ না'} tone={calc.childrenOk ? 'good' : 'bad'} />}
              {calc.eligible && <Chip label="১ম কিস্তির সময়সীমা" value={formatDMY(calc.firstDue) || '— (নোটিশের তারিখ দিন)'} />}
              {calc.eligible && <Chip label="২য় কিস্তির সময়সীমা" value={formatDMY(calc.secondDue) || '—'} />}
              {calc.eligible && <InfoBall title="কিস্তির সময়সীমা">১ম কিস্তি: {PAY_RULES.first.text}। ২য় কিস্তি: {PAY_RULES.second.text}। শুক্রবার বাদ দিয়ে কর্মদিবস গণনা করা হয়। নিয়মটি maternityModel.ts-এর PAY_RULES-এ পরিবর্তনযোগ্য।</InfoBall>}
            </div>
          </div>
        </StepCard>

        {/* ── Wage ── */}
        <StepCard title="সর্বশেষ ধার্যকৃত মোট মজুরির বিবরণ">
          <div className="mbf-tiles">
            <Tile label="মোট মজুরি (টাকা) *" hl field="totalMonthlyWage">
              <span>৳</span><input className="mbf-tin" type="number" min="0" aria-label="Total monthly wage" value={data.totalMonthlyWage} onChange={e => set('totalMonthlyWage', e.target.value)} style={errorOf('totalMonthlyWage') ? { borderBottomColor: '#dc2626' } : undefined} />
            </Tile>
            <Tile label="মাস">
              <select className="mbf-tin" aria-label="Latest month" value={data.latestMonth} onChange={e => set('latestMonth', e.target.value)}>
                <option value="">--মাস--</option>{STATIC_DATA.bengaliMonths.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </Tile>
            <Tile label="বছর">
              <select className="mbf-tin" aria-label="Latest year" value={data.latestYear} onChange={e => set('latestYear', e.target.value)}>
                <option value="">বছর</option>{latestYears.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </Tile>
            <span className="mbf-bar" aria-hidden="true" />
            <Tile label={`এক দিনের গড় মজুরি (${data.totalMonthlyWage || '0'} ÷ 26)`}><span>৳ {money(calc.daily)}</span></Tile>
          </div>
          {err('totalMonthlyWage')}
        </StepCard>

        {/* ── Benefit calculation | installment management (side by side) ── */}
        <div className="mbf-ab">
        <div className="mbf-col">
        {/* ── Benefit calculation ── */}
        <StepCard title="মাতৃত্বকালীন সুবিধার হিসাব" tone="green"
          right={<span style={{ padding: '1px 8px', borderRadius: 999, background: '#eff6ff', color: '#1d4ed8', fontSize: 10.5, fontWeight: 800, fontFamily: font }}>✓ স্বয়ংক্রিয় হিসাব</span>}>
          {calc.eligible && (
            <Line amount={money(calc.benefit)} label={<span style={{ fontWeight: 600 }}>প্রসূতি কল্যাণ সুবিধা</span>}
              info={<InfoBall title="প্রসূতি কল্যাণ সুবিধা">{MATERNITY_LAW_TEXT}</InfoBall>}>
              <select aria-label="Installment" value={shownInstallment} onChange={e => set('activeInstallmentType', e.target.value)} style={sel}>
                {STATIC_DATA.benefitInstallments.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <span style={{ fontSize: 11.5, color: '#64748b' }}>({calc.benefitDays} দিন × {calc.dailyStr} টাকা)</span>
            </Line>
          )}

          <Line amount={money(calc.salary)} label={<span>বর্তমান মাস</span>}
            info={<InfoBall title="বর্তমান মাসের প্রাপ্য মজুরি">{LAW_REFERENCES.maternityCurrentMonthWage}</InfoBall>}>
            <select aria-label="Current month" value={draft.currentMonth} onChange={e => setDraft('currentMonth', e.target.value)} style={sel}>
              <option value="">--মাস--</option>{STATIC_DATA.bengaliMonths.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <select aria-label="Current year" value={draft.currentYear} onChange={e => setDraft('currentYear', e.target.value)} style={sel}>
              <option value="">বছর</option>{currentYears.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <span>এর</span><input type="number" min="0" aria-label="Days" value={draft.earnedLeaveDays} onChange={e => setDraft('earnedLeaveDays', e.target.value)} placeholder="দিন" style={inline} /><span>দিনের প্রাপ্য মজুরি</span>
          </Line>

          <Line amount={money(calc.payableEL)} label={<span>প্রাপ্য অর্জিত ছুটি</span>}
            info={<InfoBall title="প্রাপ্য অর্জিত ছুটি">{LAW_REFERENCES.maternityCurrentMonthWage}</InfoBall>}>
            <input type="number" min="0" aria-label="Payable earned leave days" value={draft.payableEarnedLeaveDays || ''} onChange={e => setDraft('payableEarnedLeaveDays', e.target.value)} placeholder="0" style={inline} /><span>দিন</span>
          </Line>

          <Line amount={money(calc.others)} label={<span>অন্যান্য:</span>}>
            <input aria-label="Others detail" value={draft.othersLabel} onChange={e => setDraft('othersLabel', e.target.value)} placeholder="বিবরণ লিখুন" style={{ ...inputStyle, width: 150, padding: '4px 8px', fontSize: 12 }} />
            <input type="number" aria-label="Others value" value={draft.otherBenefitsValue} onChange={e => setDraft('otherBenefitsValue', e.target.value)} placeholder="সংখ্যা" style={{ ...inline, width: 76 }} />
            <select aria-label="Others type" value={draft.otherBenefitsType} onChange={e => setDraft('otherBenefitsType', e.target.value)} style={sel}>
              {STATIC_DATA.benefitTypes.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Line>
        </StepCard>

        {/* ── Total of the selected installment ── */}
        <div role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', background: '#fff', border: '1px solid #dbe3ee', borderRadius: 14, padding: '14px 18px', fontFamily: font }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 17, color: '#0f172a' }}>সর্বমোট প্রাপ্য{data.activeInstallmentType ? ` (${data.activeInstallmentType})` : ''}</div>
            <div style={{ fontSize: 12.5, color: '#475569' }}>সুবিধা + মজুরি + অর্জিত ছুটি + অন্যান্য</div>
          </div>
          <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: 18, fontWeight: 900, fontSize: 30, lineHeight: 1.1, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>৳ {money(calc.total)}</div>
        </div>
        </div>

        {/* ── Installment history (read-only) ── */}
        <StepCard title="কিস্তি ব্যবস্থাপনা"
          right={<><span style={{ fontSize: 11.5, color: '#64748b', fontFamily: font }}>{paidRows.length ? `${paidRows.length}টি কিস্তি পরিশোধিত` : 'এখনো কোনো কিস্তি সংরক্ষণ করা হয়নি'}{pendingRow ? ' · ১টি চলমান' : ''}</span>
            <InfoBall title="কিস্তি সম্পাদনা">পরিশোধিত কিস্তি সম্পাদনা করতে উপরের তালিকা থেকে সেই কিস্তি নির্বাচন করুন, তথ্য বদলান এবং আবার সংরক্ষণ করুন।</InfoBall></>}>
          {(paidRows.length > 0 || pendingRow) && (
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 460 }}>
                <thead><tr>
                  <th style={{ ...th, textAlign: 'left' }}>বিলের তারিখ</th><th style={{ ...th, textAlign: 'left' }}>কিস্তি</th>
                  <th style={th}>সুবিধা</th><th style={th}>মজুরি</th><th style={th}>অর্জিত ছুটি</th><th style={th}>অন্যান্য</th><th style={th}>মোট</th>
                </tr></thead>
                <tbody>
                  {paidRows.map(r => (
                    <tr key={r.type}>
                      <td style={{ ...td, textAlign: 'left' }}>{formatDMY(r.date) || '—'}</td>
                      <td style={{ ...td, textAlign: 'left' }}><span style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #e2e8f0', borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>✓ {r.type}</span></td>
                      <td style={td}>{money(r.amount)}</td><td style={td}>{money(r.salary)}</td><td style={td}>{money(r.el)}</td><td style={td}>{money(r.others)}</td>
                      <td style={{ ...td, fontWeight: 700 }}>{money(r.total)}</td>
                    </tr>
                  ))}
                  {pendingRow && (
                    <tr style={{ background: '#fffbeb' }}>
                      <td style={{ ...td, textAlign: 'left', color: '#92400e' }}>সংরক্ষণ হয়নি</td>
                      <td style={{ ...td, textAlign: 'left' }}><span style={{ background: '#fef3c7', color: '#92400e', border: '1px dashed #f59e0b', borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>● {pendingRow.type} — চলমান</span></td>
                      <td style={td}>{money(pendingRow.amount)}</td><td style={td}>{money(pendingRow.salary)}</td><td style={td}>{money(pendingRow.el)}</td><td style={td}>{money(pendingRow.others)}</td>
                      <td style={{ ...td, fontWeight: 700, color: '#92400e' }}>{money(pendingRow.total)}</td>
                    </tr>
                  )}
                </tbody>
                {paidRows.length > 0 && <tfoot><tr style={{ background: '#f1f5f9' }}>
                  <td colSpan={2} style={{ ...td, textAlign: 'left', fontWeight: 800, color: '#1e3a5f', borderBottom: 'none', borderTop: '2px solid #1e3a5f' }}>সর্বমোট (পরিশোধিত)</td>
                  {(['amount', 'salary', 'el', 'others', 'total'] as const).map(k => <td key={k} style={{ ...td, fontWeight: 800, color: k === 'total' ? '#15803d' : '#1e3a5f', borderBottom: 'none', borderTop: '2px solid #1e3a5f' }}>{money(sum(k))}</td>)}
                </tr></tfoot>}
              </table>
            </div>
          )}
        </StepCard>
        </div>

      </div>
    </div>
  );
}