// ─────────────────────────────────────────────────────────────────────────────
// ReviewRecord.tsx — Review & Version Record: version history (from the form's review log), why this review happened, the
// decision, and the sign-off. One A4 page.
// Path: src/components/modules/policyManagement/PrintFiles/ReviewRecord.tsx
// ─────────────────────────────────────────────────────────────────────────────

import type { PolicyFormData } from '../policy.types';
import { PolicyHeader, SignBlock, POLICY_PRINT_CSS, dig, dmy } from './PolicyHeader';

const T = {
  bn: { title: 'নীতি পর্যালোচনা ও সংস্করণ রেকর্ড', hist: 'সংস্করণের ইতিহাস', head: ['সংস্করণ', 'তারিখ', 'পরিবর্তনের বিবরণ', 'অনুমোদনকারী'], why: 'এই পর্যালোচনার কারণ (টিক দিন)',
    reasons: ['বার্ষিক নির্ধারিত পর্যালোচনা', 'আইন বা বিধি পরিবর্তন', 'ক্রেতার শর্ত পরিবর্তন', 'গুরুতর ঘটনা বা অভিযোগের প্রবণতা', 'অডিট বা অভ্যন্তরীণ নিরীক্ষার পর্যবেক্ষণ', 'সাংগঠনিক পরিবর্তন'],
    dec: 'সিদ্ধান্ত', decs: ['অপরিবর্তিত রাখা হলো', 'সংশোধন করা হলো (নতুন সংস্করণ)', 'বাতিল করা হলো'], next: 'পরবর্তী পর্যালোচনার তারিখ', notes: 'মন্তব্য', cur: 'বর্তমান সংস্করণ' },
  en: { title: 'Policy Review and Version Record', hist: 'Version history', head: ['Version', 'Date', 'Change', 'Approver'], why: 'Reason for this review (tick)',
    reasons: ['Scheduled annual review', 'Change in law or regulation', 'Change in buyer requirements', 'Serious incident or complaint trend', 'Audit or internal audit finding', 'Organisational change'],
    dec: 'Decision', decs: ['Kept unchanged', 'Amended (new version)', 'Retired'], next: 'Next review date', notes: 'Remarks', cur: 'Current version' },
} as const;

export default function ReviewRecord({ formData: f, logo }: { formData: PolicyFormData; logo?: string }) {
  const lang = f.language, t = T[lang];
  const log = f.reviewLog.filter(r => r.version || r.change || r.date);
  const rows = [...log, ...Array.from({ length: Math.max(0, 6 - log.length) }, () => null)];
  return (
    <div className="nl-page pl-doc">
      <style>{POLICY_PRINT_CSS}</style>
      <div className="nl-wrap">
        <PolicyHeader f={f} lang={lang} pages={1} title={t.title} logo={logo} />
        <p><b>{t.cur}:</b> {dig(f.revision || '01', lang)} &nbsp;·&nbsp; <b>{t.next}:</b> {dmy(f.nextReviewDate, lang)}</p>
        <div className="pl-h">{t.hist}</div>
        <table className="pl-t">
          <colgroup><col style={{ width: '12%' }} /><col style={{ width: '16%' }} /><col style={{ width: '48%' }} /><col style={{ width: '24%' }} /></colgroup>
          <thead><tr>{t.head.map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td style={{ height: 26 }}>{r ? dig(r.version, lang) : ''}</td><td>{r && r.date ? dmy(r.date, lang) : ''}</td><td>{r?.change ?? ''}</td><td>{r?.approver ?? ''}</td></tr>)}</tbody>
        </table>
        <div className="pl-h">{t.why}</div>
        {t.reasons.map(x => <div key={x} className="pl-cl"><span>☐</span><span>{x}</span></div>)}
        <div className="pl-h">{t.dec}</div>
        {t.decs.map(x => <div key={x} className="pl-cl"><span>☐</span><span>{x}</span></div>)}
        <div className="pl-h">{t.notes}</div>
        <div style={{ border: '1px solid #000', height: 70 }} />
        <SignBlock f={f} lang={lang} />
      </div>
    </div>
  );
}
