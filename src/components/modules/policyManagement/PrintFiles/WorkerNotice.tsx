// ─────────────────────────────────────────────────────────────────────────────
// WorkerNotice.tsx — ONE A4 page for the notice board, in plain language: what the policy promises, how to raise a concern
// (the channels typed in the form), what happens next (the day counts of the parameters) and the national helplines.
// Its text comes from the policy itself: the worker guide annex when the policy has one (Whistleblowing), otherwise the
// policy statement and the first requirements.
// Path: src/components/modules/policyManagement/PrintFiles/WorkerNotice.tsx
// ─────────────────────────────────────────────────────────────────────────────

import type { PolicyFormData } from '../policy.types';
import { PolicyHeader, POLICY_PRINT_CSS, HELPLINES, dig, resolveText } from './PolicyHeader';

const T = {
  bn: { promise: 'আমাদের অঙ্গীকার', how: 'কীভাবে জানাবেন', next: 'এরপর কী হবে', help: 'প্রয়োজনে বাইরেও জানাতে পারেন', hotline: 'হটলাইন', email: 'ই-মেইল', box: 'অভিযোগ বাক্স', who: 'দায়িত্বপ্রাপ্ত', anon: 'নাম না জানিয়েও এবং মৌখিকভাবেও জানানো যাবে। আপনার পরিচয় গোপন রাখা হবে।',
    n1: 'কর্মদিবসের মধ্যে আপনার অভিযোগের প্রাপ্তি স্বীকার', n2: 'কর্মদিবসের মধ্যে যাচাই ও তদন্ত শেষ করার চেষ্টা', n3: 'দিনের মধ্যে আপনাকে ফলাফলের সারসংক্ষেপ জানানো', safe: 'অভিযোগ করার কারণে কেউ আপনার ক্ষতি করতে পারবে না।' },
  en: { promise: 'Our promise', how: 'How to raise a concern', next: 'What happens next', help: 'You can also report outside', hotline: 'Hotline', email: 'Email', box: 'Complaint box', who: 'Responsible', anon: 'You may report without giving your name, and verbally. Your identity is kept confidential.',
    n1: 'working days: we acknowledge your report', n2: 'working days: we aim to finish the review', n3: 'days: you get a summary of the outcome', safe: 'No one may harm you for raising a concern.' },
} as const;

export default function WorkerNotice({ formData: f, logo }: { formData: PolicyFormData; logo?: string }) {
  const lang = f.language, t = T[lang];
  const rt = (s: string) => resolveText(s, f, lang);
  const sec = (key: string) => f.sections.find(s => s.enabled && s.key === key);
  const guide = f.sections.find(s => s.enabled && s.title.startsWith('সংযুক্তি-চ') && s.title.includes('শ্রমিক'));
  const promise = guide ? guide.items.filter(i => i.kind === 'c' && !/১০৬|\b106\b/.test(i.text)) :   // the helplines have their own box below
    [...(sec('statement')?.items ?? []).filter(i => i.kind === 'p'), ...(sec('requirements')?.items ?? []).filter(i => i.kind === 'c').slice(0, 4)];
  const channels = [[t.hotline, f.hotline], [t.email, f.email], [t.box, f.complaintBox], [t.who, f.committeeName]].filter(([, v]) => v);
  const name = (lang === 'bn' ? f.titleBn || f.title : f.title || f.titleBn) || '—';
  const box = { border: '1.5px solid #000', padding: '8px 12px', margin: '10px 0', breakInside: 'avoid' as const };
  return (
    <div className="nl-page pl-doc">
      <style>{POLICY_PRINT_CSS}</style>
      <div className="nl-wrap">
        <PolicyHeader f={f} lang={lang} pages={1} title={name} logo={logo} />
        <h2 className="pl-center" style={{ fontSize: 22, margin: '8px 0 4px' }}>{name}</h2>
        <div style={box}>
          <div className="pl-h" style={{ marginTop: 0, fontSize: 14 }}>{t.promise}</div>
          {promise.length === 0 && <p>{t.safe}</p>}
          {promise.map(i => (i.kind === 'c'
            ? <div key={i.id} className="pl-cl" style={{ fontSize: 13 }}><span>{i.marker}</span><span>{rt(i.text)}</span></div>
            : i.kind === 'p' ? <p key={i.id} style={{ fontSize: 13 }}>{rt(i.text)}</p> : null))}
        </div>
        <div style={box}>
          <div className="pl-h" style={{ marginTop: 0, fontSize: 14 }}>{t.how}</div>
          {channels.length === 0 && <p>________________</p>}
          {channels.map(([k, v]) => <div key={k} className="pl-cl" style={{ fontSize: 14 }}><span style={{ flex: '0 0 110px' }}><b>{k}</b></span><span>{v}</span></div>)}
          <p style={{ fontSize: 12 }}>{t.anon}</p>
        </div>
        <div style={box}>
          <div className="pl-h" style={{ marginTop: 0, fontSize: 14 }}>{t.next}</div>
          <div className="pl-cl" style={{ fontSize: 13 }}><span style={{ flex: '0 0 44px' }}><b>{dig(f.ackDays || '__', lang)}</b></span><span>{t.n1}</span></div>
          <div className="pl-cl" style={{ fontSize: 13 }}><span style={{ flex: '0 0 44px' }}><b>{dig(f.resolveDays || '__', lang)}</b></span><span>{t.n2}</span></div>
          <div className="pl-cl" style={{ fontSize: 13 }}><span style={{ flex: '0 0 44px' }}><b>{dig(f.feedbackDays || '__', lang)}</b></span><span>{t.n3}</span></div>
          <p style={{ fontSize: 13 }}><b>{t.safe}</b></p>
        </div>
        <div style={box}>
          <div className="pl-h" style={{ marginTop: 0, fontSize: 14 }}>{t.help}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 24px', fontSize: 13 }}>
            {HELPLINES.map(h => <span key={h.no}>{lang === 'bn' ? h.bn : h.en}: <b>{dig(h.no, lang)}</b></span>)}
          </div>
        </div>
      </div>
    </div>
  );
}
