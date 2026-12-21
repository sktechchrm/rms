// ─────────────────────────────────────────────────────────────────────────────
// policyTemplates.ts — the template library and the engine that turns a template into a full policy.
//
//   · A template is DATA: title, purpose, scope, statement, requirements, procedure steps and the standards it cites, in Bangla
//     and English. Add one object to TEMPLATES and a new policy type exists everywhere (form, statement, import, print).
//   · The engine adds the sections every global-standard policy needs (ISO 37301 / 37002 style): purpose, scope, policy statement,
//     management commitment, requirements, procedure, roles, communication and training, monitoring and review, records and
//     confidentiality, compliance. A template can also carry a `full` text that replaces the engine for one language
//     (Whistleblowing has the complete Bangla policy: policyTemplates.wb.ts, generated from the finished Word file).
//   · Tokens in the text ({ack} {inv} {fb} {ret} {esc} …) are replaced from the form's parameters at show / print time.
// Path: src/components/modules/policyManagement/policyTemplates.ts
// ─────────────────────────────────────────────────────────────────────────────

import { generateEntryId } from './policy.types';
import type { PolicyFormData, PolicyLang, PolicySection, PolicyItem, SectionSeed, SeedItem } from './policy.types';
import { WB_FULL_BN } from './policyTemplates.wb';

interface TplText { title: string; purpose: string; scope: string; statement: string; req: string[]; proc: string[] }
export interface PolicyTemplate {
  id: string; icon: string; ready?: boolean; standards: string[];
  en: TplText; bn: TplText;
  /** Complete hand-written text for a language: replaces the engine for that language. */
  full?: Partial<Record<PolicyLang, SectionSeed[]>>;
}

// ─── Engine strings (both languages) ─────────────────────────────────────────

interface Common {
  purpose: string; scope: string; statement: string; commit: string; commitText: string; req: string; proc: string; roles: string;
  train: string; kpi: string; records: string; comply: string; roleHead: string[]; roles4: [string, string][];
  trainText: string[]; kpiText: string[]; recText: string[]; compText: string[];
}
const COMMON: Record<PolicyLang, Common> = {
  en: {
    purpose: 'Purpose', scope: 'Scope and applicability', statement: 'Policy statement', commit: 'Management commitment',
    commitText: 'Top management approves this policy, provides the people, time and budget to apply it, and commits that concerns about senior leaders or owners are handled independently.',
    req: 'Requirements', proc: 'Procedure', roles: 'Roles and responsibilities', train: 'Communication and training', kpi: 'Monitoring and review',
    records: 'Records and confidentiality', comply: 'Compliance and breach', roleHead: ['Role', 'Responsibility'],
    roles4: [['Board / Managing Director', 'Approves the policy, provides resources and reviews performance.'], ['HR and Compliance', 'Runs the process, keeps records and reports to management.'],
      ['Managers and supervisors', 'Apply the policy daily and act on concerns within {esc} hours.'], ['All workers', 'Follow the policy and raise concerns in good faith.']],
    trainText: ['The policy is explained at induction and refreshed at least once a year, in simple language and pictures where needed.', 'Managers and committee members receive role-specific training.', 'The policy is displayed on notice boards and shared with suppliers and contractors.'],
    kpiText: ['Management reviews results every quarter and the Board every year.', 'The policy is reviewed at least once a year and after any serious incident or change in law or buyer requirements.', 'Indicators: cases received, {ack}-day acknowledgement rate, on-time closure, repeat issues, worker awareness.'],
    recText: ['Records are kept securely with limited access for at least {ret} years after closure, or longer if law requires.', 'Personal data is used only for the stated purpose and the minimum necessary.'],
    compText: ['Where national law or a buyer code is stricter, the stricter rule applies.', 'Breach of this policy is misconduct and may lead to disciplinary or legal action.', 'No contract or agreement can waive the protections in this policy.'],
  },
  bn: {
    purpose: 'উদ্দেশ্য', scope: 'প্রযোজ্যতা ও পরিধি', statement: 'নীতিমালা', commit: 'ব্যবস্থাপনার অঙ্গীকার',
    commitText: 'সর্বোচ্চ ব্যবস্থাপনা এই নীতি অনুমোদন করছে, বাস্তবায়নের জন্য জনবল, সময় ও বাজেট নিশ্চিত করছে এবং ঊর্ধ্বতন বা মালিকপক্ষের বিরুদ্ধে অভিযোগ স্বাধীনভাবে নিষ্পত্তির অঙ্গীকার করছে।',
    req: 'মূলনীতি ও আবশ্যকতা', proc: 'পদ্ধতি', roles: 'দায়িত্ব ও কর্তব্য', train: 'যোগাযোগ ও প্রশিক্ষণ', kpi: 'পর্যবেক্ষণ ও পর্যালোচনা',
    records: 'নথি সংরক্ষণ ও গোপনীয়তা', comply: 'আইনের প্রাধান্য ও লঙ্ঘন', roleHead: ['দায়িত্বপ্রাপ্ত', 'মূল দায়িত্ব'],
    roles4: [['পরিচালনা পর্ষদ / ব্যবস্থাপনা পরিচালক', 'নীতি অনুমোদন, সম্পদ নিশ্চিত করা ও কার্যকারিতা পর্যালোচনা।'], ['HR ও Compliance', 'প্রক্রিয়া পরিচালনা, নথি সংরক্ষণ ও ব্যবস্থাপনাকে প্রতিবেদন প্রদান।'],
      ['ম্যানেজার ও সুপারভাইজার', 'নীতি প্রয়োগ এবং {esc} ঘণ্টার মধ্যে উদ্বেগের বিষয়ে ব্যবস্থা নেওয়া।'], ['সকল কর্মী ও শ্রমিক', 'নীতি মেনে চলা এবং সদ্ভাবনায় উদ্বেগ জানানো।']],
    trainText: ['নিয়োগের সময় নীতি বুঝিয়ে দেওয়া হবে এবং বছরে অন্তত একবার সহজ ভাষায় রিফ্রেশার প্রশিক্ষণ হবে।', 'ম্যানেজার ও কমিটি সদস্যদের জন্য ভূমিকাভিত্তিক বিশেষ প্রশিক্ষণ থাকবে।', 'নীতি নোটিশ বোর্ডে প্রদর্শিত হবে এবং সরবরাহকারী ও ঠিকাদারদের জানানো হবে।'],
    kpiText: ['ব্যবস্থাপনা প্রতি ত্রৈমাসিকে এবং পর্ষদ বছরে একবার ফলাফল পর্যালোচনা করবে।', 'নীতি বছরে অন্তত একবার এবং গুরুতর ঘটনা বা আইন/ক্রেতার শর্ত পরিবর্তনের পর পর্যালোচিত হবে।', 'সূচক: প্রাপ্ত অভিযোগ, {ack} কর্মদিবসে প্রাপ্তি স্বীকারের হার, সময়মতো নিষ্পত্তি, পুনরাবৃত্তি, কর্মীদের সচেতনতা।'],
    recText: ['নথি নিরাপদে ও সীমিত প্রবেশাধিকারে কেস বন্ধের পর অন্তত {ret} বছর সংরক্ষিত হবে; আইন চাইলে আরও বেশি।', 'ব্যক্তিগত তথ্য কেবল নির্দিষ্ট উদ্দেশ্যে ও ন্যূনতম প্রয়োজনে ব্যবহৃত হবে।'],
    compText: ['আইন বা ক্রেতার শর্ত কঠোর হলে সেটিই প্রযোজ্য হবে।', 'এই নীতি লঙ্ঘন অসদাচরণ এবং এর জন্য শৃঙ্খলামূলক বা আইনগত ব্যবস্থা নেওয়া হবে।', 'কোনো চুক্তি দিয়ে এই নীতির সুরক্ষা বাতিল করা যাবে না।'],
  },
};

// ─── The library ─────────────────────────────────────────────────────────────

const T = (title: string, purpose: string, scope: string, statement: string, req: string[], proc: string[]): TplText => ({ title, purpose, scope, statement, req, proc });

export const TEMPLATES: PolicyTemplate[] = [
  { id: 'whistleblowing', icon: '📣', ready: true,
    standards: ['iso37002', 'eu1937', 'ilo-190', 'ungp', 'bd-piid', 'bd-labour', 'bd-acc', 'bsci', 'smeta'],
    full: { bn: WB_FULL_BN },
    en: T('Whistleblowing Policy', 'To let anyone raise concerns about misconduct safely and confidentially, to investigate them fairly and to protect people from retaliation.',
      'All employees, workers, former staff, applicants, contractors, suppliers and community members.',
      'We take every good-faith concern seriously. Retaliation against anyone who reports, witnesses or helps is not tolerated.',
      ['Reports may be made verbally, in writing or anonymously through the hotline, email, complaint box, HR/Compliance or the Managing Director.',
        'The reporter’s identity is shared only on a need-to-know basis; trying to identify an anonymous reporter is prohibited.',
        'No dismissal, demotion, transfer, pay cut, threat or isolation because of a report; the company must show any adverse action is unrelated.',
        'The accused is presumed innocent, informed at the right stage and heard before any decision.',
        'Concerns about management go to the Board or an independent person.', 'Reports to regulators and buyers are never restricted by any NDA.',
        'A written retaliation risk assessment is completed for every report within 5 working days and updated when the risk changes.'],
      ['Acknowledge every report within {ack} working days.', 'Assess risk and conflicts within 5 working days; life-safety cases within {esc} hours.',
        'Investigate impartially and close within {inv} working days (up to 45 for complex cases).', 'Give the reporter feedback within {fb} days and monitor for retaliation for 12 months.',
        'Agree corrective and preventive actions with owners and dates.']),
    bn: T('হুইসেলব্লোয়িং (অনিয়ম প্রকাশ ও সুরক্ষা) নীতিমালা', 'নিরাপদ ও গোপনীয়ভাবে অনিয়ম জানানোর সুযোগ দেওয়া, ন্যায্য তদন্ত করা এবং প্রতিশোধ থেকে সুরক্ষা নিশ্চিত করা।',
      'সকল কর্মকর্তা, কর্মচারী, শ্রমিক, পূর্বতন কর্মী, চাকরিপ্রার্থী, ঠিকাদার, সরবরাহকারী ও স্থানীয় জনগোষ্ঠী।',
      'সদ্ভাবনায় প্রতিটি উদ্বেগ গুরুত্বসহকারে গ্রহণ করা হবে। অভিযোগকারী, সাক্ষী বা সহায়তাকারীর বিরুদ্ধে প্রতিশোধ বরদাশত করা হবে না।', [], []) },
  { id: 'anti-forced-labour', icon: '⛓️', standards: ['ilo-fl', 'bd-labour', 'bsci', 'smeta', 'sa8000', 'ungp', 'buyer'],
    en: T('Anti-Forced Labour Policy', 'To ensure all work is voluntary and that no form of forced, bonded or trafficked labour exists in our operations or supply chain.', 'All sites, recruitment agents, contractors and suppliers.',
      'Every worker is free to leave, to refuse overtime and to keep personal documents.',
      ['No original identity or educational documents are held by the company.', 'No recruitment fees or deposits are charged to workers; any fee paid is refunded.', 'No threats, penalties, confinement or restriction of movement.', 'Overtime is voluntary and within legal limits.', 'Workers may resign with reasonable notice without penalty.'],
      ['Check recruitment agents before engagement and review them yearly.', 'Hold worker interviews at least twice a year.', 'Raise any suspected case through the grievance or whistleblowing channel.', 'Remediate within {inv} working days and repay any unlawful deductions.']),
    bn: T('জবরদস্তিমূলক শ্রম বিরোধী নীতিমালা', 'সকল কাজ স্বেচ্ছামূলক হওয়া এবং আমাদের কার্যক্রম ও সরবরাহ শৃঙ্খলে জোরপূর্বক, বন্ধকি বা পাচারকৃত শ্রম না থাকা নিশ্চিত করা।', 'সকল কারখানা, নিয়োগ এজেন্ট, ঠিকাদার ও সরবরাহকারী।',
      'প্রতিটি শ্রমিক স্বাধীনভাবে চাকরি ছাড়তে, ওভারটাইম প্রত্যাখ্যান করতে এবং নিজের ব্যক্তিগত নথি নিজের কাছে রাখতে পারবেন।',
      ['শ্রমিকের মূল পরিচয়পত্র বা শিক্ষাগত সনদ কোম্পানি নিজের হেফাজতে রাখবে না।', 'নিয়োগে কোনো ফি বা জামানত নেওয়া হবে না; নেওয়া হয়ে থাকলে ফেরত দেওয়া হবে।', 'হুমকি, শাস্তি, আটকে রাখা বা চলাচলে বাধা দেওয়া যাবে না।', 'ওভারটাইম স্বেচ্ছামূলক এবং আইনের সীমার মধ্যে থাকবে।', 'যুক্তিসঙ্গত নোটিশ দিয়ে শ্রমিক কোনো জরিমানা ছাড়া পদত্যাগ করতে পারবেন।'],
      ['নিয়োগের আগে রিক্রুটিং এজেন্ট যাচাই এবং বছরে একবার পর্যালোচনা।', 'বছরে অন্তত দুইবার শ্রমিক সাক্ষাৎকার।', 'সন্দেহজনক ঘটনা অভিযোগ বা হুইসেলব্লোয়িং মাধ্যমে জানাতে হবে।', '{inv} কর্মদিবসের মধ্যে প্রতিকার এবং অবৈধ কর্তন ফেরত।']) },
  { id: 'anti-bribery', icon: '🤝', standards: ['iso37001', 'uncac', 'ukba', 'fcpa', 'bd-acc', 'bd-aml', 'buyer'],
    en: T('Anti-Bribery and Corruption Policy', 'To prevent bribery in every dealing and meet anti-corruption laws.', 'Directors, employees, agents, suppliers and anyone acting on our behalf.',
      'We do not offer, give, ask for or accept bribes, and we do not pay facilitation fees.',
      ['Gifts and hospitality must be modest, transparent and recorded in a register.', 'No payments to public officials to speed up or influence decisions.', 'Conflicts of interest are declared in writing.', 'Due diligence is done on agents and high-risk suppliers.', 'Political and charitable donations need written approval.', 'A written bribery risk assessment is reviewed every year and after any major change.', 'Gifts above a value set by the Board need prior written approval from Compliance.'],
      ['Report suspected bribery to Compliance within {esc} hours.', 'Investigate and close within {inv} working days.', 'Inform authorities or buyers where law or contract requires.']),
    bn: T('ঘুষ ও দুর্নীতি বিরোধী নীতিমালা', 'প্রতিটি লেনদেনে ঘুষ প্রতিরোধ করা এবং দুর্নীতিবিরোধী আইন মেনে চলা।', 'পরিচালক, কর্মী, এজেন্ট, সরবরাহকারী এবং আমাদের পক্ষে কাজ করা সকলে।',
      'আমরা ঘুষ দিই না, চাই না, নিই না এবং দ্রুত কাজ করানোর জন্য অনানুষ্ঠানিক অর্থ দিই না।',
      ['উপহার ও আপ্যায়ন নামমাত্র, স্বচ্ছ এবং নিবন্ধনে লিপিবদ্ধ হবে।', 'সিদ্ধান্ত প্রভাবিত করতে বা দ্রুত করাতে সরকারি কর্মকর্তাকে কোনো অর্থ দেওয়া যাবে না।', 'স্বার্থের সংঘাত লিখিতভাবে ঘোষণা করতে হবে।', 'এজেন্ট ও ঝুঁকিপূর্ণ সরবরাহকারীর বিষয়ে যথাযথ যাচাই (due diligence) করতে হবে।', 'রাজনৈতিক ও দাতব্য অনুদানে লিখিত অনুমোদন লাগবে।', 'বছরে একবার এবং বড় পরিবর্তনের পর লিখিত ঘুষ-ঝুঁকি মূল্যায়ন পর্যালোচিত হবে।', 'পর্ষদ নির্ধারিত মূল্যের বেশি উপহারে Compliance-এর আগাম লিখিত অনুমোদন লাগবে।'],
      ['সন্দেহজনক ঘুষের ঘটনা {esc} ঘণ্টার মধ্যে Compliance-কে জানাতে হবে।', '{inv} কর্মদিবসের মধ্যে তদন্ত শেষ করতে হবে।', 'আইন বা চুক্তি চাইলে কর্তৃপক্ষ বা ক্রেতাকে অবহিত করা হবে।']) },
  { id: 'anti-harassment', icon: '🛡️', standards: ['ilo-190', 'ilo-nd', 'bd-hc', 'bd-labour', 'bsci', 'smeta'],
    en: T('Anti-Harassment and Violence Policy', 'To keep every workplace free from harassment, violence and gender-based abuse.', 'All workers on site, in transport, in housing and in work-related online communication.',
      'We do not tolerate harassment of any kind, and complaints are handled confidentially.',
      ['A complaints committee with majority women members, a woman chair and an external member.', 'Complainants may choose a woman officer and a support person.', 'Interim protection measures are available from day one.', 'No retaliation against complainants or witnesses.'],
      ['Register the complaint and acknowledge it within {ack} working days.', 'Committee inquiry completed within {inv} working days.', 'Report the outcome and actions to the complainant and management.']),
    bn: T('যৌন হয়রানি ও সহিংসতা প্রতিরোধ নীতিমালা', 'প্রতিটি কর্মস্থলকে হয়রানি, সহিংসতা ও লিঙ্গভিত্তিক নির্যাতনমুক্ত রাখা।', 'কারখানা, পরিবহন, আবাসন এবং কর্মসংশ্লিষ্ট অনলাইন যোগাযোগসহ সকল স্থান।',
      'কোনো ধরনের হয়রানি সহ্য করা হবে না এবং অভিযোগ গোপনীয়তার সঙ্গে নিষ্পত্তি করা হবে।',
      ['হাইকোর্টের নির্দেশনা অনুযায়ী অধিকাংশ নারী সদস্য, নারী প্রধান এবং একজন বাইরের সদস্যসহ অভিযোগ কমিটি থাকবে।', 'অভিযোগকারী নারী কর্মকর্তা ও সহায়তাকারী ব্যক্তি বেছে নিতে পারবেন।', 'প্রথম দিন থেকেই অন্তর্বর্তী সুরক্ষা ব্যবস্থা পাওয়া যাবে।', 'অভিযোগকারী ও সাক্ষীর বিরুদ্ধে প্রতিশোধ নেওয়া যাবে না।'],
      ['অভিযোগ নিবন্ধন করে {ack} কর্মদিবসের মধ্যে প্রাপ্তি স্বীকার।', '{inv} কর্মদিবসের মধ্যে কমিটির অনুসন্ধান সম্পন্ন।', 'ফলাফল ও গৃহীত ব্যবস্থা অভিযোগকারী ও ব্যবস্থাপনাকে জানানো।']) },
  { id: 'child-labour', icon: '🧒', standards: ['ilo-cl', 'bd-labour', 'bsci', 'sa8000', 'buyer'],
    en: T('Child Labour and Young Workers Policy', 'To prevent child labour and protect young workers.', 'All sites and all tiers of the supply chain.',
      'We do not employ anyone below the legal minimum age and we protect workers under 18 from hazardous work.',
      ['Age is verified with reliable documents at hiring.', 'Young workers (age 14 to 17) have medical fitness certificates, limited hours and no hazardous work.', 'If a child is found, the child’s best interests guide remediation, not dismissal alone.'],
      ['Stop work immediately and inform Compliance within {esc} hours.', 'Agree a remediation plan with family and school support within {inv} working days.']),
    bn: T('শিশুশ্রম ও কিশোর শ্রমিক নীতিমালা', 'শিশুশ্রম প্রতিরোধ এবং কিশোর শ্রমিকদের সুরক্ষা নিশ্চিত করা।', 'সকল কারখানা ও সরবরাহ শৃঙ্খলের সকল স্তর।',
      'আইনসম্মত ন্যূনতম বয়সের কম কাউকে নিয়োগ দেওয়া হবে না এবং ১৮ বছরের কম বয়সীদের ঝুঁকিপূর্ণ কাজ থেকে রক্ষা করা হবে।',
      ['নিয়োগের সময় নির্ভরযোগ্য নথিতে বয়স যাচাই করা হবে।', 'কিশোর শ্রমিকের (১৪ থেকে ১৭ বছর) ডাক্তারি ফিটনেস সনদ থাকবে, কর্মঘণ্টা সীমিত থাকবে এবং ঝুঁকিপূর্ণ কাজ করানো যাবে না।', 'কোনো শিশু পাওয়া গেলে শুধু বরখাস্ত নয়, শিশুর সর্বোত্তম স্বার্থ বিবেচনায় প্রতিকার করা হবে।'],
      ['কাজ তাৎক্ষণিক বন্ধ করে {esc} ঘণ্টার মধ্যে Compliance-কে জানানো।', '{inv} কর্মদিবসের মধ্যে পরিবার ও শিক্ষা সহায়তাসহ প্রতিকার পরিকল্পনা ঠিক করা।']) },
  { id: 'non-discrimination', icon: '⚖️', standards: ['ilo-nd', 'bd-labour', 'bsci', 'smeta', 'sa8000'],
    en: T('Non-Discrimination and Equal Opportunity Policy', 'To ensure fair treatment in hiring, pay, promotion and discipline.', 'All employment decisions and workplace practices.',
      'Decisions are based on skills and conduct, not gender, religion, ethnicity, disability, age or union membership.',
      ['Equal pay for work of equal value.', 'Job advertisements and interviews are free of bias.', 'Reasonable adjustments for workers with disabilities.', 'Pregnancy and maternity rights are respected in full.'],
      ['Raise a complaint through HR or the grievance channel.', 'Review within {inv} working days with a written outcome.']),
    bn: T('বৈষম্যহীনতা ও সমান সুযোগ নীতিমালা', 'নিয়োগ, মজুরি, পদোন্নতি ও শৃঙ্খলায় ন্যায্য আচরণ নিশ্চিত করা।', 'সকল নিয়োগ সিদ্ধান্ত ও কর্মক্ষেত্রের চর্চা।',
      'সিদ্ধান্ত দক্ষতা ও আচরণের ভিত্তিতে হবে; লিঙ্গ, ধর্ম, জাতিগত পরিচয়, প্রতিবন্ধিতা, বয়স বা ইউনিয়ন সদস্যপদের ভিত্তিতে নয়।',
      ['সমান মূল্যের কাজে সমান মজুরি।', 'চাকরির বিজ্ঞাপন ও সাক্ষাৎকার পক্ষপাতমুক্ত হবে।', 'প্রতিবন্ধী কর্মীদের জন্য যুক্তিসঙ্গত সুবিধা দেওয়া হবে।', 'গর্ভাবস্থা ও মাতৃত্বকালীন অধিকার পূর্ণভাবে রক্ষা করা হবে।'],
      ['অভিযোগ HR বা অভিযোগ ব্যবস্থার মাধ্যমে জানানো যাবে।', '{inv} কর্মদিবসের মধ্যে পর্যালোচনা করে লিখিত ফলাফল জানানো হবে।']) },
  { id: 'grievance', icon: '💬', standards: ['ungp', 'bsci', 'smeta', 'bd-labour', 'sa8000'],
    en: T('Worker Grievance Mechanism Policy', 'To give workers a simple and trusted way to raise workplace complaints and get a fair answer.', 'All workers, including contract and migrant workers.',
      'Every complaint receives a response. Raising a grievance never leads to punishment.',
      ['Several channels: supervisor, welfare officer, box, helpline and worker committee.', 'Channels work for workers who cannot read or write.', 'Anonymous grievances are accepted.', 'Workers can appeal an outcome.'],
      ['Acknowledge within {ack} working days.', 'Resolve within {inv} working days.', 'Record, track trends and review quarterly.']),
    bn: T('শ্রমিক অভিযোগ নিষ্পত্তি নীতিমালা', 'শ্রমিকদের কর্মস্থলের অভিযোগ জানানোর সহজ ও বিশ্বস্ত পথ দেওয়া এবং ন্যায্য জবাব নিশ্চিত করা।', 'চুক্তিভিত্তিক ও অভিবাসী শ্রমিকসহ সকল শ্রমিক।',
      'প্রতিটি অভিযোগের জবাব দেওয়া হবে। অভিযোগ করার কারণে কাউকে শাস্তি দেওয়া হবে না।',
      ['একাধিক মাধ্যম: সুপারভাইজার, ওয়েলফেয়ার অফিসার, বাক্স, হেল্পলাইন ও শ্রমিক কমিটি।', 'নিরক্ষর শ্রমিকরাও যেন ব্যবহার করতে পারেন, সেভাবে মাধ্যম সাজানো হবে।', 'বেনামি অভিযোগ গ্রহণ করা হবে।', 'ফলাফলের বিরুদ্ধে শ্রমিক আপিল করতে পারবেন।'],
      ['{ack} কর্মদিবসের মধ্যে প্রাপ্তি স্বীকার।', '{inv} কর্মদিবসের মধ্যে নিষ্পত্তি।', 'নথিভুক্ত করে প্রবণতা বিশ্লেষণ এবং ত্রৈমাসিক পর্যালোচনা।']) },
  { id: 'data-privacy', icon: '🔒', standards: ['iso27001', 'gdpr', 'iso37301'],
    en: T('Data Privacy Policy', 'To protect personal data of workers, applicants and partners.', 'All systems, paper files and third parties handling our data.',
      'Personal data is collected for clear purposes, kept accurate and secure, and kept only as long as needed.',
      ['Collect only the data needed for a stated purpose.', 'Restrict access by role and log access.', 'Share data with third parties only under written agreements.', 'People may ask to see or correct their data.'],
      ['Report a data breach to Compliance immediately.', 'Assess and contain within 72 hours; notify those affected where required.']),
    bn: T('তথ্য গোপনীয়তা নীতিমালা', 'কর্মী, চাকরিপ্রার্থী ও অংশীদারদের ব্যক্তিগত তথ্য সুরক্ষিত রাখা।', 'সকল তথ্য ব্যবস্থা, কাগুজে ফাইল এবং আমাদের তথ্য ব্যবহারকারী তৃতীয় পক্ষ।',
      'ব্যক্তিগত তথ্য স্পষ্ট উদ্দেশ্যে সংগ্রহ, সঠিক ও নিরাপদ রাখা হবে এবং প্রয়োজনের বেশি সময় সংরক্ষণ করা হবে না।',
      ['নির্দিষ্ট উদ্দেশ্যের জন্য প্রয়োজনীয় তথ্যই শুধু সংগ্রহ করা হবে।', 'ভূমিকা অনুযায়ী প্রবেশাধিকার সীমিত এবং প্রবেশের লগ রাখা হবে।', 'তৃতীয় পক্ষের সঙ্গে লিখিত চুক্তি ছাড়া তথ্য শেয়ার করা যাবে না।', 'ব্যক্তি নিজের তথ্য দেখতে ও সংশোধন চাইতে পারবেন।'],
      ['তথ্য ফাঁসের ঘটনা তাৎক্ষণিক Compliance-কে জানাতে হবে।', '৭২ ঘণ্টার মধ্যে ঘটনা মূল্যায়ন ও নিয়ন্ত্রণ এবং আইন চাইলে ক্ষতিগ্রস্তদের জানানো।']) },
  { id: 'ohs', icon: '🦺', standards: ['iso45001', 'ilo-155', 'bd-labour', 'rsc', 'bsci', 'smeta'],
    en: T('Occupational Health and Safety Policy', 'To prevent accidents and ill health and provide a safe workplace.', 'All factories, buildings, housing, transport and contractors.',
      'Life and health come before production targets. Workers may leave dangerous work without penalty.',
      ['Fire, building and electrical safety are maintained and exits are always open and marked.', 'Risk assessments are done at least yearly and after every major change.', 'A safety committee is formed as the law requires and meets regularly.', 'Chemicals and machinery are used safely and protective equipment is free of charge.'],
      ['Record every accident and near miss within {esc} hours.', 'Root-cause analysis and corrective action within {inv} working days.', 'At least two fire and rescue drills every year.']),
    bn: T('কর্মক্ষেত্রে স্বাস্থ্য ও নিরাপত্তা নীতিমালা', 'কর্মস্থলে দুর্ঘটনা ও অসুস্থতা প্রতিরোধ করা এবং নিরাপদ কর্মপরিবেশ নিশ্চিত করা।', 'সকল কারখানা, ভবন, আবাসন, পরিবহন এবং ঠিকাদার।',
      'প্রত্যেকের জীবন ও স্বাস্থ্য উৎপাদন লক্ষ্যের আগে। শ্রমিক বিপজ্জনক কাজ থেকে সরে আসার অধিকার রাখেন এবং এজন্য শাস্তি পাবেন না।',
      ['অগ্নি, ভবন ও বৈদ্যুতিক নিরাপত্তা বজায় থাকবে এবং জরুরি নির্গমন পথ সব সময় খোলা ও চিহ্নিত থাকবে।', 'ঝুঁকি মূল্যায়ন বছরে অন্তত একবার ও প্রতিটি বড় পরিবর্তনে হবে।', 'নিরাপত্তা কমিটি আইন অনুযায়ী গঠিত হবে ও নিয়মিত সভা করবে।', 'রাসায়নিক ও যন্ত্রপাতির নিরাপদ ব্যবহার নিশ্চিত হবে এবং ব্যক্তিগত সুরক্ষা সরঞ্জাম বিনামূল্যে দেওয়া হবে।'],
      ['প্রতিটি দুর্ঘটনা ও নিয়ার-মিস {esc} ঘণ্টার মধ্যে নথিভুক্ত করা।', 'মূল কারণ বিশ্লেষণসহ {inv} কর্মদিবসের মধ্যে সংশোধনমূলক ব্যবস্থা।', 'বছরে কমপক্ষে দুইবার অগ্নি ও উদ্ধার মহড়া।']) },
  { id: 'custom', icon: '🧩', standards: ['iso37301'],
    en: T('Custom Policy', '[State why this policy exists.]', '[Who and where it applies.]', '[One clear commitment from top management.]', ['[Requirement 1]', '[Requirement 2]'], ['[Step 1 with timeline]', '[Step 2 with owner]']),
    bn: T('কাস্টম নীতিমালা', '[এই নীতি কেন প্রয়োজন তা লিখুন।]', '[কাদের জন্য ও কোথায় প্রযোজ্য।]', '[সর্বোচ্চ ব্যবস্থাপনার একটি স্পষ্ট অঙ্গীকার।]', ['[আবশ্যকতা ১]', '[আবশ্যকতা ২]'], ['[ধাপ ১ ও সময়সীমা]', '[ধাপ ২ ও দায়িত্বপ্রাপ্ত ব্যক্তি]']) },
];

export const getTemplate = (id: string): PolicyTemplate | undefined => TEMPLATES.find(t => t.id === id);
export const categoryTitle = (id: string, lang: PolicyLang = 'bn'): string => getTemplate(id)?.[lang].title ?? id;

// ─── Engine ──────────────────────────────────────────────────────────────────

const BN = '০১২৩৪৫৬৭৮৯';
export const toBn = (s: string | number): string => String(s).replace(/\d/g, d => BN[Number(d)]);
const mark = (i: number, lang: PolicyLang): string => (lang === 'bn' ? `${toBn(String(i + 1).padStart(2, '0'))}।` : `${i + 1}.`);
const para = (text: string): SeedItem => ({ kind: 'p', text });
const clauses = (list: string[], lang: PolicyLang): SeedItem[] => list.map((text, i) => ({ kind: 'c', marker: mark(i, lang), text }));

/** The sections of a template in one language: its hand-written text when it has one, otherwise the engine's. */
export function buildSeeds(tpl: PolicyTemplate, lang: PolicyLang): SectionSeed[] {
  const full = tpl.full?.[lang];
  if (full) return full;
  const c = COMMON[lang], t = tpl[lang];
  return [
    { key: 'purpose', title: c.purpose, auto: true, items: [para(t.purpose)] },
    { key: 'scope', title: c.scope, auto: true, items: [para(t.scope)] },
    { key: 'statement', title: c.statement, auto: true, items: [para(t.statement)] },
    { key: 'commitment', title: c.commit, auto: true, items: [para(c.commitText)] },
    ...(t.req.length ? [{ key: 'requirements', title: c.req, auto: true, items: clauses(t.req, lang) }] : []),
    ...(t.proc.length ? [{ key: 'procedure', title: c.proc, auto: true, items: clauses(t.proc, lang) }] : []),
    { key: 'roles', title: c.roles, auto: true, items: [{ kind: 'table', widths: [32, 68], head: c.roleHead, rows: c.roles4.map(r => [...r]) }] },
    { key: 'training', title: c.train, auto: true, items: clauses(c.trainText, lang) },
    { key: 'monitoring', title: c.kpi, auto: true, items: clauses(c.kpiText, lang) },
    { key: 'records', title: c.records, auto: true, items: clauses(c.recText, lang) },
    { key: 'compliance', title: c.comply, auto: true, items: clauses(c.compText, lang) },
  ];
}

const withId = (it: SeedItem): PolicyItem => ({ ...it, id: generateEntryId() } as PolicyItem);
export const instantiateSections = (seeds: SectionSeed[]): PolicySection[] =>
  seeds.map(s => ({ id: generateEntryId(), key: s.key, title: s.title, auto: s.auto ?? false, enabled: true, breakBefore: s.breakBefore ?? false, items: s.items.map(withId) }));

/** A blank section / clause / table the form can add. */
export const blankSection = (title = ''): PolicySection => ({ id: generateEntryId(), key: `custom-${Date.now()}`, title, auto: true, enabled: true, breakBefore: false, items: [] });
export const blankClause = (n: number, lang: PolicyLang): PolicyItem => ({ id: generateEntryId(), kind: 'c', marker: mark(n, lang), text: '' });
export const blankTable = (): PolicyItem => ({ id: generateEntryId(), kind: 'table', widths: [30, 70], head: ['', ''], rows: [['', '']] });

/** Fills a form with a template: titles, standards and the generated sections. Header, parameters and channels are kept. */
export function applyTemplate(tpl: PolicyTemplate, lang: PolicyLang, prev: PolicyFormData): PolicyFormData {
  return {
    ...prev, templateId: tpl.id, category: tpl.id, language: lang,
    title: tpl.en.title, titleBn: tpl.bn.title, standards: [...tpl.standards],
    sections: instantiateSections(buildSeeds(tpl, lang)),
  };
}

/** Adds a template's content to a record that has none (bulk import by category). */
export function ensureContent<T extends Partial<PolicyFormData>>(f: T): T {
  const tpl = getTemplate(String(f.templateId || f.category || ''));
  if (!tpl) return f;
  const lang: PolicyLang = f.language === 'en' ? 'en' : 'bn';
  return {
    ...f, templateId: tpl.id, category: f.category || tpl.id, title: f.title || tpl.en.title, titleBn: f.titleBn || tpl.bn.title,
    standards: f.standards && f.standards.length ? f.standards : [...tpl.standards],
    sections: f.sections && f.sections.length ? f.sections : instantiateSections(buildSeeds(tpl, lang)),
  };
}
