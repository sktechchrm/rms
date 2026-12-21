// ─────────────────────────────────────────────────────────────────────────────
// AckSheet.tsx — Acknowledgment & Training Register: every worker signs that the policy was explained to them. One A4 page.
// Path: src/components/modules/policyManagement/PrintFiles/AckSheet.tsx
// ─────────────────────────────────────────────────────────────────────────────

import type { PolicyFormData } from '../policy.types';
import { PolicyHeader, POLICY_PRINT_CSS, dig } from './PolicyHeader';

const ROWS = 20;
const T = {
  bn: { title: 'নীতি অবগতি ও প্রশিক্ষণ রেজিস্টার', stmt: 'আমি এই নীতিমালা পেয়েছি / আমাকে বুঝিয়ে দেওয়া হয়েছে। আমি জানি কীভাবে উদ্বেগ বা অভিযোগ জানাতে হয় এবং জানি যে সদ্ভাবনায় জানালে আমি সুরক্ষিত থাকব।',
    head: ['ক্রম', 'নাম', 'কার্ড / আইডি নং', 'সেকশন / লাইন', 'তারিখ', 'স্বাক্ষর'], trainer: 'প্রশিক্ষক / বুঝিয়ে দেওয়া ব্যক্তি', date: 'তারিখ', method: 'পদ্ধতি (ইনডাকশন / রিফ্রেশার / নোটিশ বোর্ড)' },
  en: { title: 'Policy Acknowledgment and Training Register', stmt: 'I have received this policy and it was explained to me. I know how to raise a concern and that I am protected when I do so in good faith.',
    head: ['SL', 'Name', 'Card / ID no.', 'Section / Line', 'Date', 'Signature'], trainer: 'Trainer / person who explained', date: 'Date', method: 'Method (induction / refresher / notice board)' },
} as const;

export default function AckSheet({ formData: f, logo }: { formData: PolicyFormData; logo?: string }) {
  const lang = f.language, t = T[lang];
  const w = [6, 28, 17, 19, 12, 18];
  return (
    <div className="nl-page pl-doc">
      <style>{POLICY_PRINT_CSS}</style>
      <div className="nl-wrap">
        <PolicyHeader f={f} lang={lang} pages={1} title={t.title} logo={logo} />
        <p>{t.stmt}</p>
        <p>{t.trainer}: ________________________ &nbsp; {t.date}: ____________ &nbsp; {t.method}: ________________</p>
        <table className="pl-t">
          <colgroup>{w.map((x, i) => <col key={i} style={{ width: `${x}%` }} />)}</colgroup>
          <thead><tr>{t.head.map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{Array.from({ length: ROWS }, (_, i) => <tr key={i}><td className="pl-center" style={{ height: 24 }}>{dig(i + 1, lang)}</td><td /><td /><td /><td /><td /></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
