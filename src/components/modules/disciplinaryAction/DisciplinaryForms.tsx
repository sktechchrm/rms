// ─────────────────────────────────────────────────────────────────────────────
// DisciplinaryForms.tsx — ALL SIX step forms in one file (merged from ShowCauseForm, ReplyStatusForm,
// RepresentativeNominationForm, InvestigationCommitteeForm, EvaluationForm and FinalDecisionForm).
//   ধাপ ১ ShowCauseForm · ধাপ ২ ReplyStatusForm · ধাপ ৩ RepresentativeNominationForm
//   ধাপ ৪ InvestigationCommitteeForm · ধাপ ৫ EvaluationForm · ধাপ ৬ FinalDecisionForm
// Every form is data entry only (no action buttons) and is built from the kit in FormPage.tsx.
// New: the employee strip + step tracker on every step, "সম্পূর্ণ / n বাকি" chips, dd-mm-yyyy date boxes,
// live deadlines on ধাপ ১, stat tiles on ধাপ ৩, a striped member table on ধাপ ৪.
// Path: src/components/modules/disciplinaryAction/DisciplinaryForms.tsx
// ─────────────────────────────────────────────────────────────────────────────

import {
  SUBJECT_OPTIONS, formatDateBn, calculateRepresentativeCount, resizeCommitteeMembers, calculateNotice4Date,
} from './types';
import type { DisciplinaryActionData, CommitteeMember, ReplyStatus } from './types';
import { CASE_RULES, PUNISHMENT_OPTIONS } from './disciplinaryStatementModel';
import { toBanglaNumber } from '../../../utils/bnEnDate';
import { addDaysSkippingHolidays } from '../../../utils/businessDays';
import RichTextArea from './RichTextArea';
import {
  FormPage, FormSection, Field, Notice, ReadOnly, StatTile, DateField, Icon, useFormState, font, inputStyle, NAVY,
} from './FormPage';
import type { FormCheck } from './FormPage';

interface FormProps {
  data: DisciplinaryActionData;
  setData: (data: DisciplinaryActionData) => void;
}
interface HolidayProps extends FormProps { festivalHolidays: string[] }

const plain = (html: string) => html.replace(/<[^>]+>/g, '').trim();
const inputCls = 'da-in';

// ═════════════════════════════════════════════════════════════════════════════
// ধাপ ১ — কারণ দর্শানো (Notice 1)
// ═════════════════════════════════════════════════════════════════════════════

export function ShowCauseForm({ data, setData, festivalHolidays }: HolidayProps) {
  const set = <K extends keyof DisciplinaryActionData>(field: K, value: DisciplinaryActionData[K]) =>
    setData({ ...data, [field]: value });

  const checks: FormCheck[] = [
    { name: 'employeeName', label: 'কর্মীর নাম', section: 'person', ok: !!data.employeeName.trim() },
    { name: 'cardNo', label: 'কার্ড নং', section: 'person', ok: !!data.cardNo.trim() },
    { name: 'showCauseDate', label: 'কারণ দর্শানোর তারিখ', section: 'notice', ok: !!data.showCauseDate },
    { name: 'complaint', label: 'অভিযোগ', section: 'notice', ok: plain(data.complaint) !== '' },
  ];

  const replyDue = data.showCauseDate ? addDaysSkippingHolidays(data.showCauseDate, CASE_RULES.replyWorkdays, festivalHolidays) : '';
  const enquiryDue = data.showCauseDate ? addDaysSkippingHolidays(data.showCauseDate, CASE_RULES.enquiryWorkdays, festivalHolidays) : '';

  return (
    <FormPage step="১" title="কারণ দর্শানো" subtitle="কর্মীর তথ্য ও অভিযোগ — নোটিশ ১ এর ভিত্তি" data={data} checks={checks}>
      <FormSection id="person" no="১" title="কর্মীর সাধারণ তথ্য" hint="যে কর্মীর বিরুদ্ধে অভিযোগ — নাম, কার্ড নং, পদবী ও যোগদান">
        <div className="da-form-grid">
          <Field label="কর্মীর নাম" required span={2} name="employeeName" missing={!data.employeeName.trim()}>
            <input className={inputCls} style={inputStyle} value={data.employeeName} onChange={e => set('employeeName', e.target.value)} />
          </Field>
          <Field label="কার্ড নং" required name="cardNo" missing={!data.cardNo.trim()}>
            <input className={inputCls} style={inputStyle} value={data.cardNo} onChange={e => set('cardNo', e.target.value)} />
          </Field>
          <Field label="পদবী">
            <input className={inputCls} style={inputStyle} value={data.designation} onChange={e => set('designation', e.target.value)} />
          </Field>
          <Field label="সেকশন" span={2}>
            <input className={inputCls} style={inputStyle} value={data.section} onChange={e => set('section', e.target.value)} />
          </Field>
          <Field label="যোগদানের তারিখ">
            <DateField label="যোগদানের তারিখ" value={data.joiningDate} onChange={v => set('joiningDate', v)} clearable />
          </Field>
        </div>
      </FormSection>

      <FormSection id="notice" no="২" title="নোটিশ ও অভিযোগ" hint="কারণ দর্শানোর তারিখ থেকেই জবাবের সময় ও তদন্ত সময়সীমা হিসাব হয়">
        <div className="da-form-grid">
          <Field label="কারণ দর্শানোর তারিখ" required name="showCauseDate" missing={!data.showCauseDate}>
            <DateField label="কারণ দর্শানোর তারিখ" value={data.showCauseDate} onChange={v => set('showCauseDate', v)} />
          </Field>
          <Field label="বিষয়" required span={3}>
            <select className={inputCls} style={inputStyle} value={data.subject} onChange={e => set('subject', e.target.value as DisciplinaryActionData['subject'])}>
              {SUBJECT_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="অভিযোগ" required wide name="complaint" missing={plain(data.complaint) === ''} hint="নোটিশে অনুচ্ছেদ হিসেবে ছাপা হয়">
            <RichTextArea
              value={data.complaint}
              onChange={v => set('complaint', v)}
              rows={4}
              placeholder="যে অভিযোগের ভিত্তিতে এই নোটিশ জারি করা হচ্ছে তা লিখুন"
            />
          </Field>
        </div>
      </FormSection>

      {replyDue && (
        <Notice tone="info">
          <b>সময়সীমা (শুক্রবার ও ছুটি বাদে):</b>{' '}
          জবাব — <b>{formatDateBn(replyDue)} ইং</b> ({toBanglaNumber(CASE_RULES.replyWorkdays)} কর্মদিবস) ·{' '}
          তদন্ত — <b>{formatDateBn(enquiryDue)} ইং</b> ({toBanglaNumber(CASE_RULES.enquiryWorkdays)} কর্মদিবস)
        </Notice>
      )}
    </FormPage>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ধাপ ২ — জবাব ও অবস্থা (no printed output)
// ═════════════════════════════════════════════════════════════════════════════

const REPLY_OPTIONS: { value: Exclude<ReplyStatus, ''>; label: string; hint: string; icon: 'check' | 'x'; on: string; onBg: string; onBd: string }[] = [
  { value: 'সন্তোষজনক',   label: 'সন্তোষজনক',   hint: 'ব্যাখ্যা গৃহীত — কেস এখানেই সমাপ্ত', icon: 'check', on: '#15803d', onBg: '#f0fdf4', onBd: '#16a34a' },
  { value: 'অসন্তোষজনক', label: 'অসন্তোষজনক', hint: 'জবাব গৃহীত হয়নি — তদন্তে যাবে',     icon: 'x',     on: '#b91c1c', onBg: '#fef2f2', onBd: '#dc2626' },
];

export function ReplyStatusForm({ data, setData }: FormProps) {
  const isClosed = data.replyStatus === 'সন্তোষজনক';

  return (
    <FormPage step="২" title="জবাব ও অবস্থা" subtitle="কর্মী কবে জবাব দিয়েছেন এবং ব্যবস্থাপনা কীভাবে বিবেচনা করেছে" data={data} output={false}>
      <FormSection id="reply" no="১" title="জবাবের তারিখ">
        <div className="da-form-grid">
          <Field label="জবাবের তারিখ" hint={data.replyDate ? undefined : 'জবাব না এলে ফাঁকা থাকবে'}>
            <DateField label="জবাবের তারিখ" value={data.replyDate} onChange={v => setData({ ...data, replyDate: v })} clearable />
          </Field>
        </div>
      </FormSection>

      <FormSection id="status" no="২" title="জবাবের অবস্থা" hint="একটি নির্বাচন করুন। আবার চাপলে নির্বাচন মুছে যাবে।">
        <div role="radiogroup" aria-label="জবাবের অবস্থা" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {REPLY_OPTIONS.map(o => {
            const on = data.replyStatus === o.value;
            return (
              <button
                key={o.value} type="button" role="radio" aria-checked={on} className="da-btn"
                onClick={() => setData({ ...data, replyStatus: on ? '' : o.value })}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '13px 16px', borderRadius: 12, cursor: 'pointer', fontFamily: font,
                  border: `${on ? 2 : 1}px solid ${on ? o.onBd : '#cbd5e1'}`, background: on ? o.onBg : '#fff', color: on ? o.on : '#475569',
                  boxShadow: on ? `0 2px 10px ${o.onBd}33` : 'none', transition: 'all .15s',
                }}
              >
                <span style={{
                  width: 34, height: 34, flex: '0 0 34px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  background: on ? o.onBd : '#f1f5f9', color: on ? '#fff' : '#94a3b8',
                }}><Icon name={o.icon} size={18} /></span>
                <span>
                  <span style={{ display: 'block', fontSize: 14.5, fontWeight: 800 }}>{o.label}</span>
                  <span style={{ display: 'block', fontSize: 11.5, marginTop: 2, opacity: 0.9 }}>{o.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </FormSection>

      {isClosed && <Notice tone="success"><b>জবাব সন্তোষজনক — কেস এখানেই সমাপ্ত।</b> ধাপ ৩–৬ প্রযোজ্য নয়।</Notice>}
      {data.replyStatus === 'অসন্তোষজনক' && <Notice tone="warn">জবাব অসন্তোষজনক — পরের ধাপ «প্রতিনিধি মনোনয়ন» থেকে তদন্ত শুরু করুন।</Notice>}
    </FormPage>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ধাপ ৩ — প্রতিনিধি মনোনয়ন (Notice 2). The count sizes the committee table in ধাপ ৪.
// ═════════════════════════════════════════════════════════════════════════════

export function RepresentativeNominationForm({ data, setData }: FormProps) {
  const memberCount = Number(data.numberOfCommitteeMembers) || 0;
  const repCount = calculateRepresentativeCount(memberCount);

  const checks: FormCheck[] = [
    { name: 'numberOfCommitteeMembers', label: 'কমিটি সদস্য সংখ্যা', section: 'committee', ok: memberCount > 0 },
    { name: 'notice2Date', label: 'নোটিশ ২ ইস্যুর তারিখ', section: 'committee', ok: !!data.notice2Date },
  ];

  // Resizes the committee table at once, so ধাপ ৪ is never empty after a count is entered.
  const handleCount = (value: string) => {
    const n = Number(value) || 0;
    setData({ ...data, numberOfCommitteeMembers: value, committeeMembers: resizeCommitteeMembers(data.committeeMembers, n) });
  };

  return (
    <FormPage step="৩" title="প্রতিনিধি মনোনয়ন" subtitle="তদন্ত কমিটির সদস্য সংখ্যা ও নোটিশ ২ এর তারিখ" data={data} checks={checks}>
      <FormSection id="committee" no="১" title="কমিটি গঠন" hint="সদস্য সংখ্যা দিলে ধাপ ৪-এর সদস্য-তালিকা স্বয়ংক্রিয়ভাবে তৈরি হবে">
        <div className="da-form-grid">
          <Field label="কমিটি সদস্য সংখ্যা" required name="numberOfCommitteeMembers" missing={memberCount <= 0}>
            <input type="number" min={1} step={1} className={inputCls} style={inputStyle} value={data.numberOfCommitteeMembers} onChange={e => handleCount(e.target.value)} />
          </Field>
          <Field label="নোটিশ ২ ইস্যুর তারিখ" required name="notice2Date" missing={!data.notice2Date}>
            <DateField label="নোটিশ ২ ইস্যুর তারিখ" value={data.notice2Date} onChange={v => setData({ ...data, notice2Date: v })} />
          </Field>
        </div>
      </FormSection>

      {memberCount > 0 && (
        <>
          <div className="da-stats">
            <StatTile label="মোট কমিটি সদস্য" value={`${toBanglaNumber(memberCount)} জন`} />
            <StatTile label="শ্রমিক প্রতিনিধি (৫০%)" value={`${toBanglaNumber(repCount)} জন`} tone="#15803d" sub="ঊর্ধ্বে রাউন্ড করা" />
            <StatTile label="ব্যবস্থাপনা পক্ষ" value={`${toBanglaNumber(Math.max(memberCount - repCount, 0))} জন`} tone="#6d28d9" />
          </div>
          <Notice tone="info">নোটিশ ২-এ <b>{toBanglaNumber(repCount)} জন</b> শ্রমিক প্রতিনিধির নাম ৪ দিনের মধ্যে জমা দিতে বলা হবে।</Notice>
        </>
      )}
    </FormPage>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ধাপ ৪ — তদন্ত কমিটি (Notice 3). The member table is sized by ধাপ ৩.
// ═════════════════════════════════════════════════════════════════════════════

const th: React.CSSProperties = {
  padding: '10px 10px', fontSize: 11.5, fontWeight: 700, fontFamily: font, color: '#fff', background: NAVY, textAlign: 'left', whiteSpace: 'nowrap',
};
const td: React.CSSProperties = { padding: '6px 8px', borderTop: '1px solid #e2e8f0', verticalAlign: 'middle', background: '#fff' };
const cell: React.CSSProperties = { ...inputStyle, height: 36, fontSize: 12.5 };

export function InvestigationCommitteeForm({ data, setData, festivalHolidays }: HolidayProps) {
  const { showAll } = useFormState();
  const memberCount = Number(data.numberOfCommitteeMembers) || 0;
  const deadline = data.showCauseDate ? addDaysSkippingHolidays(data.showCauseDate, CASE_RULES.enquiryWorkdays, festivalHolidays) : '';
  const filled = data.committeeMembers.filter(m => m.name.trim()).length;

  const checks: FormCheck[] = [
    { name: 'notice3Date', label: 'নোটিশ ৩ ইস্যুর তারিখ', section: 'notice', ok: !!data.notice3Date },
    ...data.committeeMembers.map((m, i): FormCheck => ({ name: `member${i}`, label: `সদস্য ${m.slNo} এর নাম`, section: 'members', ok: !!m.name.trim() })),
  ];

  const change = (i: number, field: keyof CommitteeMember, value: string) => {
    const updated = [...data.committeeMembers];
    updated[i] = { ...updated[i], [field]: value };
    setData({ ...data, committeeMembers: updated });
  };

  return (
    <FormPage step="৪" title="তদন্ত কমিটি" subtitle="কমিটির সদস্য-তালিকা ও নোটিশ ৩ এর তারিখ" data={data} checks={checks}>
      <FormSection id="notice" no="১" title="নোটিশ ৩" hint="কমিটি গঠনের নোটিশ">
        <div className="da-form-grid">
          <Field label="নোটিশ ৩ ইস্যুর তারিখ" required name="notice3Date" missing={!data.notice3Date}>
            <DateField label="নোটিশ ৩ ইস্যুর তারিখ" value={data.notice3Date} onChange={v => setData({ ...data, notice3Date: v })} />
          </Field>
        </div>
      </FormSection>

      <FormSection id="members" no="২" title="কমিটির সদস্য" hint={memberCount ? `${toBanglaNumber(filled)} / ${toBanglaNumber(memberCount)} জনের নাম দেওয়া হয়েছে` : undefined}>
        {memberCount === 0 ? (
          <Notice tone="warn">প্রথমে «প্রতিনিধি মনোনয়ন» ধাপে সদস্য সংখ্যা দিন — তালিকা স্বয়ংক্রিয়ভাবে তৈরি হবে।</Notice>
        ) : (
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            <table className="da-tbl" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: 700 }}>
              <thead>
                <tr>
                  <th style={{ ...th, width: 56, textAlign: 'center' }}>ক্রম</th>
                  <th style={th}>কর্মীর নাম *</th>
                  <th style={{ ...th, width: 130 }}>কার্ড নং</th>
                  <th style={{ ...th, width: 180 }}>পদবী</th>
                  <th style={{ ...th, width: 180 }}>সেকশন</th>
                </tr>
              </thead>
              <tbody>
                {data.committeeMembers.map((m, i) => {
                  const invalid = !m.name.trim() && showAll;
                  return (
                    <tr key={i} data-field={`member${i}`} data-invalid={invalid ? 'true' : undefined}>
                      <td style={{ ...td, textAlign: 'center' }}>
                        <span style={{ display: 'inline-flex', width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: '#e8eef7', color: NAVY, fontWeight: 800, fontSize: 12.5 }}>
                          {toBanglaNumber(m.slNo)}
                        </span>
                      </td>
                      <td style={td}>
                        <input aria-label={`সদস্য ${m.slNo} নাম`} className={inputCls} style={cell} value={m.name} onChange={e => change(i, 'name', e.target.value)} />
                      </td>
                      <td style={td}><input aria-label={`সদস্য ${m.slNo} কার্ড`} className={inputCls} style={cell} value={m.cardNo} onChange={e => change(i, 'cardNo', e.target.value)} /></td>
                      <td style={td}><input aria-label={`সদস্য ${m.slNo} পদবী`} className={inputCls} style={cell} value={m.designation} onChange={e => change(i, 'designation', e.target.value)} /></td>
                      <td style={td}><input aria-label={`সদস্য ${m.slNo} সেকশন`} className={inputCls} style={cell} value={m.section} onChange={e => change(i, 'section', e.target.value)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </FormSection>

      {deadline && (
        <Notice tone="warn">
          তদন্ত সময়সীমা: কারণ দর্শানোর তারিখ ({formatDateBn(data.showCauseDate)}) + {toBanglaNumber(CASE_RULES.enquiryWorkdays)} কর্মদিবস (শুক্রবার ও ছুটি বাদে) = <b>{formatDateBn(deadline)}</b>
        </Notice>
      )}
    </FormPage>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ধাপ ৫ — মূল্যায়ন (প্রতিবেদন ও সুপারিশ). Rich text matches what the print output renders.
// ═════════════════════════════════════════════════════════════════════════════

export function EvaluationForm({ data, setData }: FormProps) {
  const set = <K extends keyof DisciplinaryActionData>(field: K, value: DisciplinaryActionData[K]) =>
    setData({ ...data, [field]: value });

  const checks: FormCheck[] = [
    { name: 'evaluationDate', label: 'প্রতিবেদনের তারিখ', section: 'date', ok: !!data.evaluationDate },
    { name: 'investigationReportSummary', label: 'সারাংশ', section: 'report', ok: plain(data.investigationReportSummary) !== '' },
    { name: 'recommendation', label: 'সুপারিশ', section: 'report', ok: plain(data.recommendation) !== '' },
  ];

  return (
    <FormPage step="৫" title="মূল্যায়ন" subtitle="তদন্ত কমিটির প্রতিবেদনের সারাংশ ও সুপারিশ" data={data} checks={checks}>
      <FormSection id="date" no="১" title="প্রতিবেদনের তারিখ">
        <div className="da-form-grid">
          <Field label="প্রতিবেদনের তারিখ" required name="evaluationDate" missing={!data.evaluationDate}
            hint={data.evaluationDate ? `${formatDateBn(data.evaluationDate)} ইং` : undefined}>
            <DateField label="প্রতিবেদনের তারিখ" value={data.evaluationDate} onChange={v => set('evaluationDate', v)} />
          </Field>
        </div>
      </FormSection>

      <FormSection id="report" no="২" title="প্রতিবেদন ও সুপারিশ" hint="বিস্তারিত সারাংশ এবং কমিটির সুপারিশ — উভয়ই নোটিশে ছাপা হবে">
        <div className="da-form-grid">
          <Field label="সারাংশ (বিস্তারিত প্রতিবেদন)" required wide name="investigationReportSummary" missing={plain(data.investigationReportSummary) === ''}>
            <RichTextArea
              value={data.investigationReportSummary}
              onChange={v => set('investigationReportSummary', v)}
              rows={6}
              placeholder="গত ২ জুলাই ২০২৬ইং তারিখ ... তদন্ত কমিটির পর্যালোচনার ভিত্তিতে ..."
            />
          </Field>
          <Field label="সুপারিশ" required wide name="recommendation" missing={plain(data.recommendation) === ''}>
            <RichTextArea
              value={data.recommendation}
              onChange={v => set('recommendation', v)}
              rows={4}
              placeholder="তদন্ত কমিটির সুপারিশ লিখুন..."
            />
          </Field>
        </div>
      </FormSection>
    </FormPage>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ধাপ ৬ — চূড়ান্ত সিদ্ধান্ত (Notice 4). Notice 4's date is derived from the evaluation date.
// ═════════════════════════════════════════════════════════════════════════════

export function FinalDecisionForm({ data, setData, festivalHolidays }: HolidayProps) {
  const set = <K extends keyof DisciplinaryActionData>(field: K, value: DisciplinaryActionData[K]) =>
    setData({ ...data, [field]: value });

  const notice4Date = calculateNotice4Date(data.evaluationDate, festivalHolidays);

  const checks: FormCheck[] = [
    { name: 'finalDecision', label: 'চূড়ান্ত সিদ্ধান্ত', section: 'decision', ok: plain(data.finalDecision) !== '' },
    { name: 'punishmentType', label: 'শাস্তি / দণ্ড', section: 'decision', ok: !!data.punishmentType },
    { name: 'evaluationDate', label: 'মূল্যায়নের তারিখ', section: 'decision', ok: !!data.evaluationDate },
  ];

  return (
    <FormPage step="৬" title="চূড়ান্ত সিদ্ধান্ত" subtitle="কর্তৃপক্ষের সিদ্ধান্ত ও শাস্তির ধরন — নোটিশ ৪ এ ছাপা হবে" data={data} checks={checks}>
      {!data.evaluationDate && (
        <Notice tone="warn">প্রথমে «মূল্যায়ন» ধাপে প্রতিবেদনের তারিখ দিন — নোটিশ ৪-এর তারিখ সেখান থেকে স্বয়ংক্রিয়ভাবে হিসাব হবে।</Notice>
      )}

      <FormSection id="decision" no="১" title="চূড়ান্ত সিদ্ধান্ত ও শাস্তি">
        <div className="da-form-grid">
          <Field label="চূড়ান্ত সিদ্ধান্ত" required wide name="finalDecision" missing={plain(data.finalDecision) === ''}>
            <RichTextArea
              value={data.finalDecision}
              onChange={v => set('finalDecision', v)}
              rows={5}
              placeholder="কর্তৃপক্ষের চূড়ান্ত সিদ্ধান্ত লিখুন..."
            />
          </Field>
          <Field label="শাস্তি / দণ্ড" required span={2} name="punishmentType" missing={!data.punishmentType} hint="নোটিশ ৪-এ এই শাস্তিই ছাপা হবে">
            <select className={inputCls} style={inputStyle} value={data.punishmentType || ''} onChange={e => set('punishmentType', e.target.value)}>
              <option value="">— শাস্তি নির্বাচন করুন —</option>
              {PUNISHMENT_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="মূল্যায়নের তারিখ" required name="evaluationDate" missing={!data.evaluationDate} hint="«মূল্যায়ন» ধাপ থেকে আসে">
            <ReadOnly>{data.evaluationDate ? `${formatDateBn(data.evaluationDate)} ইং` : '—'}</ReadOnly>
          </Field>
          <Field label="নোটিশ ৪ ইস্যুর তারিখ" hint="মূল্যায়নের পরবর্তী কর্মদিবস — স্বয়ংক্রিয়">
            <ReadOnly>{notice4Date ? `${formatDateBn(notice4Date)} ইং` : '—'}</ReadOnly>
          </Field>
        </div>
      </FormSection>
    </FormPage>
  );
}
