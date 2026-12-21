// ─────────────────────────────────────────────────────────────────────────────
// policy.types.ts — Policy Management module: record type, section model, standards catalogue, initial data.
// Same role as employee_types.ts. One saved policy = one flat record (see buildRecord in PolicyFileSystem.tsx) whose three
// lists (sections, standards, review log) are stored as JSON text fields: sectionsJson / standardsJson / reviewLogJson.
// Path: src/components/modules/policyManagement/policy.types.ts
// ─────────────────────────────────────────────────────────────────────────────

import { FACTORY_NAME_BN, FACTORY_ADDRESS_BN } from '../../../factories/FactoryRegistry';

export const generateEntryId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

// ─── Content model ───────────────────────────────────────────────────────────
// A policy is a list of sections; a section is a list of items: plain paragraph, numbered clause or table.
// Text may contain tokens — {ack} {inv} {fb} {ret} {esc} {hotline} {email} {company} {committee} — replaced from the
// form's parameters when the policy is shown or printed (resolveText in PrintFiles/PolicyHeader.tsx).
export type PolicyItem =
  | { id: string; kind: 'p'; text: string }
  | { id: string; kind: 'c'; marker: string; text: string }
  | { id: string; kind: 'table'; widths: number[]; head: string[] | null; rows: string[][] };

export interface PolicySection {
  id: string;
  key: string;
  title: string;
  /** true: the printed title gets an automatic running number (1. 2. 3.); false: the title carries its own number ("১২.ক …", "সংযুক্তি-ক ঃ …"). */
  auto: boolean;
  enabled: boolean;
  /** Starts on a new printed page (used by the first annex). */
  breakBefore: boolean;
  items: PolicyItem[];
}

/** Template text before ids are assigned. */
type Distribute<T> = T extends unknown ? Omit<T, 'id'> : never;
export type SeedItem = Distribute<PolicyItem>;
export interface SectionSeed { key: string; title: string; auto?: boolean; breakBefore?: boolean; items: SeedItem[] }

export interface ReviewEntry { id: string; version: string; date: string; change: string; approver: string }

export type PolicyLang = 'bn' | 'en';
export type PolicyStatusId = 'Draft' | 'Under Review' | 'Approved' | 'Published' | 'Retired';

export interface PolicyFormData {
  /** Document date — shown/edited via ModuleShell's header date picker */
  date: string;
  // Identity
  templateId: string;      // library template the content started from ('' = written from scratch)
  category: string;        // same ids as the templates: whistleblowing, anti-forced-labour, …
  language: PolicyLang;
  status: PolicyStatusId;
  title: string;           // English title
  titleBn: string;         // Bangla title
  policyNo: string;
  revision: string;
  // Header block of the printed policy
  preparedBy: string;
  preparedByDesignation: string;
  approvedBy: string;
  approvedByDesignation: string;
  effectiveDate: string;
  nextReviewDate: string;
  reviewCycleMonths: string;
  distribution: string;
  companyName: string;
  companyAddress: string;
  // Parameters that feed the {tokens} of the text
  ackDays: string;         // acknowledge a report within … working days
  resolveDays: string;     // close a case within … working days
  feedbackDays: string;    // feedback to the person who raised it within … days
  retentionYears: string;  // records kept … years
  escalationHours: string; // urgent matters escalated within … hours
  // Channels
  hotline: string;
  email: string;
  complaintBox: string;
  committeeName: string;
  commitmentBy: string;    // signatory of the management commitment (usually the Managing Director)
  // Content
  extraClause: string;
  notes: string;
  standards: string[];     // ids from STANDARDS
  sections: PolicySection[];
  reviewLog: ReviewEntry[];
}

export const initialFormData: PolicyFormData = {
  date: '',
  templateId: '', category: '', language: 'bn', status: 'Draft', title: '', titleBn: '', policyNo: '', revision: '01',
  preparedBy: '', preparedByDesignation: '', approvedBy: '', approvedByDesignation: '',
  effectiveDate: '', nextReviewDate: '', reviewCycleMonths: '12', distribution: '',
  companyName: FACTORY_NAME_BN, companyAddress: FACTORY_ADDRESS_BN,
  ackDays: '3', resolveDays: '15', feedbackDays: '90', retentionYears: '5', escalationHours: '24',
  hotline: '', email: '', complaintBox: '', committeeName: '', commitmentBy: '',
  extraClause: '', notes: '',
  standards: [], sections: [], reviewLog: [],
};

// ─── Standards catalogue (what a policy can cite) ────────────────────────────
// ONE list: the form's checklist, the printed "References" block and the Standards Check sheet all read it.
export interface StandardDef { id: string; label: string; group: string }
export const STANDARDS: StandardDef[] = [
  { id: 'iso37002', label: 'ISO 37002:2021 — Whistleblowing management systems', group: 'Management systems' },
  { id: 'iso37001', label: 'ISO 37001:2016 — Anti-bribery management systems', group: 'Management systems' },
  { id: 'iso37301', label: 'ISO 37301:2021 — Compliance management systems', group: 'Management systems' },
  { id: 'iso45001', label: 'ISO 45001:2018 — Occupational health and safety', group: 'Management systems' },
  { id: 'iso14001', label: 'ISO 14001:2015 — Environmental management', group: 'Management systems' },
  { id: 'iso27001', label: 'ISO/IEC 27001:2022 — Information security', group: 'Management systems' },
  { id: 'ilo-fl', label: 'ILO C29 / C105 and Forced Labour Protocol (2014)', group: 'ILO and human rights' },
  { id: 'ilo-cl', label: 'ILO C138 / C182 — Minimum age and worst forms of child labour', group: 'ILO and human rights' },
  { id: 'ilo-fa', label: 'ILO C87 / C98 — Freedom of association, collective bargaining', group: 'ILO and human rights' },
  { id: 'ilo-nd', label: 'ILO C100 / C111 — Equal remuneration, non-discrimination', group: 'ILO and human rights' },
  { id: 'ilo-190', label: 'ILO C190 — Violence and harassment', group: 'ILO and human rights' },
  { id: 'ilo-155', label: 'ILO C155 / C187 — Occupational safety and health', group: 'ILO and human rights' },
  { id: 'ungp', label: 'UN Guiding Principles on Business and Human Rights', group: 'ILO and human rights' },
  { id: 'oecd', label: 'OECD Guidelines for Multinational Enterprises', group: 'ILO and human rights' },
  { id: 'eu1937', label: 'EU Directive 2019/1937 (whistleblower protection)', group: 'Laws and conventions' },
  { id: 'uncac', label: 'UN Convention against Corruption (UNCAC)', group: 'Laws and conventions' },
  { id: 'ukba', label: 'UK Bribery Act 2010', group: 'Laws and conventions' },
  { id: 'fcpa', label: 'US Foreign Corrupt Practices Act (FCPA)', group: 'Laws and conventions' },
  { id: 'gdpr', label: 'GDPR principles', group: 'Laws and conventions' },
  { id: 'bd-labour', label: 'Bangladesh Labour Act 2006 and Labour Rules 2015', group: 'Bangladesh' },
  { id: 'bd-piid', label: 'Public Interest Information Disclosure (Protection) Act 2011', group: 'Bangladesh' },
  { id: 'bd-acc', label: 'Anti-Corruption Commission Act 2004', group: 'Bangladesh' },
  { id: 'bd-hc', label: 'High Court guidelines on sexual harassment (2009)', group: 'Bangladesh' },
  { id: 'bd-aml', label: 'Money Laundering Prevention Act 2012', group: 'Bangladesh' },
  { id: 'bsci', label: 'amfori BSCI Code of Conduct', group: 'Buyer and audit schemes' },
  { id: 'smeta', label: 'SMETA / Sedex', group: 'Buyer and audit schemes' },
  { id: 'sa8000', label: 'SA8000', group: 'Buyer and audit schemes' },
  { id: 'wrap', label: 'WRAP', group: 'Buyer and audit schemes' },
  { id: 'rsc', label: 'RMG Sustainability Council (RSC) requirements', group: 'Buyer and audit schemes' },
  { id: 'buyer', label: 'Buyer / brand codes of conduct', group: 'Buyer and audit schemes' },
];
export const standardLabel = (id: string): string => STANDARDS.find(s => s.id === id)?.label ?? id;

/** Review cycle presets (months) shown in the form. */
export const REVIEW_CYCLES = ['6', '12', '24', '36'];
