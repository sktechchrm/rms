/* eslint-disable react-refresh/only-export-components */
// ─────────────────────────────────────────────────────────────────────────────
// PolicyHeader.tsx — what every printed policy document shares: the boxed top block (logo · company · prepared / approved ·
// address · policy no / revision / pages · title · effective date · distribution · next review), the {token} resolver,
// the Bangla/English labels, the signature block and the print CSS.
// The top block follows the factory's own policy format (see the Anti-Forced Labour Policy header).
// Path: src/components/modules/policyManagement/PrintFiles/PolicyHeader.tsx
// ─────────────────────────────────────────────────────────────────────────────

import type { PolicyFormData, PolicyLang } from '../policy.types';
import { toBn } from '../policyTemplates';
import { formatDMY } from '../policyModel';

export const dig = (v: string | number, lang: PolicyLang): string => (lang === 'bn' ? toBn(v) : String(v));
export const dmy = (iso: string, lang: PolicyLang): string => (iso ? dig(formatDMY(iso), lang) : '__/__/____');

/** Replaces {ack} {inv} {fb} {ret} {esc} {hotline} {email} {company} {committee} from the form (digits follow the language). */
export function resolveText(textIn: string, f: PolicyFormData, lang: PolicyLang): string {
  const map: Record<string, string> = {
    ack: dig(f.ackDays || '__', lang), inv: dig(f.resolveDays || '__', lang), fb: dig(f.feedbackDays || '__', lang), ret: dig(f.retentionYears || '__', lang),
    esc: dig(f.escalationHours || '__', lang), hotline: f.hotline || '________', email: f.email || '________', company: f.companyName || '________', committee: f.committeeName || '________',
  };
  return textIn.replace(/\{(\w+)\}/g, (m, k: string) => (k in map ? map[k] : m));
}

export const LBL = {
  bn: { prepared: 'প্রস্তুতকারীর নাম ও পদবী ঃ', approved: 'অনুমোদনকারীর নাম ও পদবী ঃ', policyNo: 'নীতি নং ঃ', revision: 'সংস্করণ ঃ', pages: 'মোট পৃষ্ঠা -', effective: 'কার্যকরী তারিখ:',
    distribution: 'বিতরণ ঃ', review: 'পরবর্তী পর্যালোচনা ঃ', sign: ['পর্যবেক্ষণের তারিখ', 'প্রস্তুতকারী', 'অনুমোদনকারী'], signature: 'স্বাক্ষর:', refs: 'সূত্র ঃ', extra: 'অতিরিক্ত শর্ত', note: 'নীতিটি সকল কর্মকর্তা, কর্মচারী, শ্রমিক এবং সংশ্লিষ্ট অংশীজনের জন্য প্রযোজ্য।' },
  en: { prepared: 'Prepared by:', approved: 'Approved by:', policyNo: 'Policy no.:', revision: 'Revision:', pages: 'Total pages -', effective: 'Effective date:',
    distribution: 'Distribution:', review: 'Next review:', sign: ['Review date', 'Prepared by', 'Approved by'], signature: 'Signature:', refs: 'References:', extra: 'Additional requirements', note: 'This policy applies to all officers, employees, workers and relevant stakeholders.' },
} as const;

/** National helplines shown on the worker notice — VERIFY the numbers before posting (they can change). */
export const HELPLINES: { bn: string; en: string; no: string }[] = [
  { bn: 'জাতীয় জরুরি সেবা', en: 'National emergency', no: '999' }, { bn: 'দুর্নীতি দমন কমিশন', en: 'Anti-Corruption Commission', no: '106' },
  { bn: 'নারী ও শিশু নির্যাতন প্রতিরোধ', en: 'Violence against women and children', no: '109' }, { bn: 'কলকারখানা ও প্রতিষ্ঠান পরিদর্শন অধিদপ্তর', en: 'Dept. of Inspection for Factories and Establishments', no: '16357' },
];

export const POLICY_PRINT_CSS = `
.pl-doc { font-family: 'Noto Sans Bengali','Segoe UI',system-ui,sans-serif; color: #000; font-size: 11px; line-height: 1.55; background: #fff; }
.pl-doc * { box-sizing: border-box; }
.pl-hd { width: 100%; border-collapse: collapse; background: #a5d5e2; margin-bottom: 10px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pl-hd td { border: 1px solid #000; padding: 4px 7px; vertical-align: middle; font-size: 10.5px; }
.pl-hd .pl-logo { width: 13%; text-align: center; }
.pl-hd .pl-logo img { max-width: 100%; max-height: 52px; object-fit: contain; }
.pl-hd .pl-logo span { display: inline-block; border: 2px solid #000; padding: 6px 8px; font-weight: 800; font-size: 15px; background: #fff; }
.pl-hd .pl-co { text-align: center; font-size: 16px; font-weight: 700; }
.pl-hd .pl-c { text-align: center; }
.pl-h { font-weight: 700; margin: 12px 0 3px; font-size: 12px; break-after: avoid; page-break-after: avoid; }
.pl-doc p { margin: 2px 0 4px; text-align: justify; }
.pl-cl { display: flex; gap: 7px; margin: 2px 0 3px; text-align: justify; break-inside: avoid; page-break-inside: avoid; }
.pl-cl > span:first-child { flex: 0 0 34px; }
.pl-t { width: 100%; border-collapse: collapse; margin: 4px 0 8px; }
.pl-t th, .pl-t td { border: 1px solid #000; padding: 3px 6px; vertical-align: top; text-align: left; font-size: 10.5px; }
.pl-t th { background: #a5d5e2; font-weight: 700; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pl-t tr { break-inside: avoid; page-break-inside: avoid; }
.pl-t thead { display: table-header-group; }
.pl-sign td { height: 40px; text-align: center; vertical-align: bottom; }
.pl-brk { break-before: page; page-break-before: always; }
.pl-center { text-align: center; }
@media print { .pl-doc { font-size: 10.5pt; } }
`;

interface HeaderProps { f: PolicyFormData; lang: PolicyLang; pages?: number | string; title?: string; logo?: string }

/** The boxed top block (5 rows, logo spanning all of them). `title` overrides the policy title (for the companion documents). */
export function PolicyHeader({ f, lang, pages, title, logo }: HeaderProps) {
  const L = LBL[lang];
  const name = title ?? ((lang === 'bn' ? f.titleBn || f.title : f.title || f.titleBn) || '—');
  const person = (n: string, d: string) => [n, d].filter(Boolean).join(', ') || '________';
  const initials = (f.companyName || 'LOGO').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase();
  return (
    <table className="pl-hd">
      <tbody>
        <tr>
          <td className="pl-logo" rowSpan={5}>{logo ? <img src={logo} alt="" /> : <span>{initials}</span>}</td>
          <td className="pl-co" rowSpan={2}>{f.companyName || '________'}</td>
          <td colSpan={2}><b>{L.prepared}</b> {person(f.preparedBy, f.preparedByDesignation)}</td>
        </tr>
        <tr><td colSpan={2}><b>{L.approved}</b> {person(f.approvedBy, f.approvedByDesignation)}</td></tr>
        <tr>
          <td className="pl-c">{f.companyAddress}</td>
          <td><b>{L.policyNo}</b> {f.policyNo ? dig(f.policyNo, lang) : '____'}<br /><b>{L.revision}</b> {dig(f.revision || '01', lang)}</td>
          <td><b>{L.pages}</b> {pages ? dig(pages, lang) : '__'}</td>
        </tr>
        <tr>
          <td className="pl-c"><b>{name}</b></td>
          <td className="pl-c" colSpan={2}><b>{L.effective}</b> {dmy(f.effectiveDate, lang)}</td>
        </tr>
        <tr>
          <td className="pl-c">{L.distribution} {f.distribution || '________'}</td>
          <td className="pl-c" colSpan={2}><b>{L.review}</b> {dmy(f.nextReviewDate, lang)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** Review date · Prepared by · Approved by — three boxes with a signature line. */
export function SignBlock({ f, lang }: { f: PolicyFormData; lang: PolicyLang }) {
  const L = LBL[lang];
  const who = [f.preparedBy, f.approvedBy];
  return (
    <table className="pl-t pl-sign" style={{ marginTop: 18, breakInside: 'avoid' }}>
      <thead><tr>{L.sign.map(s => <th key={s}>{s}</th>)}</tr></thead>
      <tbody>
        <tr><td>________________</td><td>{who[0] || '________________'}</td><td>{who[1] || '________________'}</td></tr>
        <tr><td style={{ height: 'auto' }}>{L.signature} ________</td><td style={{ height: 'auto' }}>{L.signature} ________</td><td style={{ height: 'auto' }}>{L.signature} ________</td></tr>
      </tbody>
    </table>
  );
}
