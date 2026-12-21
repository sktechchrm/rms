// ─────────────────────────────────────────────────────────────────────────────
// StandardsCheck.tsx — Standards Alignment Check: one row per standard the policy cites, with space to note where it is
// addressed, its status and the evidence; plus the ISO 37002:2021 clause list when that standard is cited.
// (The clause numbers are the author's reading of ISO 37002:2021 — check them against your own copy of the standard.)
// Path: src/components/modules/policyManagement/PrintFiles/StandardsCheck.tsx
// ─────────────────────────────────────────────────────────────────────────────

import type { PolicyFormData } from '../policy.types';
import { STANDARDS } from '../policy.types';
import { PolicyHeader, POLICY_PRINT_CSS, dig } from './PolicyHeader';

const ISO_37002: [string, string][] = [
  ['4.1', 'Context of the organization'], ['4.2', 'Needs and expectations of interested parties'], ['4.3', 'Scope of the system'], ['4.4', 'Whistleblowing management system'],
  ['5.1', 'Leadership and commitment'], ['5.2', 'Whistleblowing policy'], ['5.3', 'Roles, responsibilities and authorities'],
  ['6.1', 'Risks and opportunities'], ['6.2', 'Objectives'], ['6.3', 'Planning of changes'],
  ['7.1', 'Resources'], ['7.2', 'Competence'], ['7.3', 'Awareness'], ['7.4', 'Communication'], ['7.5', 'Documented information'],
  ['8.1', 'Operational planning and control'], ['8.2', 'Receiving reports'], ['8.3', 'Assessing reports'], ['8.4', 'Addressing reports'], ['8.5', 'Concluding cases'],
  ['9.1', 'Monitoring and evaluation'], ['9.2', 'Internal audit'], ['9.3', 'Management review'], ['10.1', 'Continual improvement'], ['10.2', 'Nonconformity and corrective action'],
];
const T = {
  bn: { title: 'মানদণ্ড সামঞ্জস্য যাচাই তালিকা', std: 'অনুসৃত মানদণ্ড', head: ['ক্রম', 'মানদণ্ড', 'নীতির কোন ধারায়', 'অবস্থা', 'প্রমাণ / নথি', 'দায়িত্বপ্রাপ্ত'], status: '☐ আছে ☐ আংশিক ☐ নেই', iso: 'ISO 37002:2021 ধারাভিত্তিক যাচাই',
    isoHead: ['ধারা', 'প্রয়োজনীয়তা', 'নীতির ধারা', 'অবস্থা', 'প্রমাণ'], none: 'কোনো মানদণ্ড নির্বাচন করা হয়নি।' },
  en: { title: 'Standards Alignment Check', std: 'Standards cited', head: ['SL', 'Standard', 'Policy section', 'Status', 'Evidence', 'Owner'], status: '☐ Covered ☐ Partial ☐ Gap', iso: 'ISO 37002:2021 clause check',
    isoHead: ['Clause', 'Requirement', 'Policy section', 'Status', 'Evidence'], none: 'No standard selected.' },
} as const;

export default function StandardsCheck({ formData: f, logo }: { formData: PolicyFormData; logo?: string }) {
  const lang = f.language, t = T[lang];
  const chosen = f.standards.map(id => STANDARDS.find(s => s.id === id)).filter((s): s is typeof STANDARDS[number] => Boolean(s));
  return (
    <div className="nl-page pl-doc" data-multipage="true">
      <style>{POLICY_PRINT_CSS}</style>
      <div className="nl-wrap">
        <PolicyHeader f={f} lang={lang} pages={f.standards.includes('iso37002') ? 2 : 1} title={t.title} logo={logo} />
        <div className="pl-h">{t.std}</div>
        {chosen.length === 0 ? <p>{t.none}</p> : (
          <table className="pl-t">
            <colgroup><col style={{ width: '6%' }} /><col style={{ width: '32%' }} /><col style={{ width: '14%' }} /><col style={{ width: '18%' }} /><col style={{ width: '18%' }} /><col style={{ width: '12%' }} /></colgroup>
            <thead><tr>{t.head.map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{chosen.map((s, i) => <tr key={s.id}><td className="pl-center">{dig(i + 1, lang)}</td><td>{s.label}</td><td /><td style={{ fontSize: 9.5 }}>{t.status}</td><td /><td /></tr>)}</tbody>
          </table>
        )}
        {f.standards.includes('iso37002') && (
          <>
            <div className="pl-h pl-brk">{t.iso}</div>
            <table className="pl-t">
              <colgroup><col style={{ width: '8%' }} /><col style={{ width: '34%' }} /><col style={{ width: '16%' }} /><col style={{ width: '20%' }} /><col style={{ width: '22%' }} /></colgroup>
              <thead><tr>{t.isoHead.map(h => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{ISO_37002.map(([c, r]) => <tr key={c}><td className="pl-center">{c}</td><td>{r}</td><td /><td style={{ fontSize: 9.5 }}>{t.status}</td><td /></tr>)}</tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
