// ─────────────────────────────────────────────────────────────────────────────
// PolicyFileSystem.tsx — Policy Management (নীতিমালা ব্যবস্থাপনা): the manager of the module, built exactly like
// EmployeeFileSystem.tsx on ModuleShell.
//
// STRUCTURE
//   - Statement (every saved policy) is the first sidebar item: PolicyStatement.tsx. Its filters / sort are owned HERE, so the
//     same filtered rows feed the screen, Print Preview, PDF and Excel.
//   - Outputs: Statement · five documents (Policy · Worker Notice · Acknowledgment Register · Review Record · Standards Check) ·
//     Whole File · Print Preview of the Statement (A4 landscape).
//   - Header Print / PDF / Excel follow the open view: a document → that document (portrait; the policy itself flows over several
//     pages, the others shrink to one); Statement / Print Preview → the filtered list (landscape); Excel → the list, or the open policy.
//   - Save is DISABLED until the required fields are filled (a title and the effective date); after a save the Statement opens.
//   - Extra actions of this module: "নতুন সংস্করণ" (⧉ in the Statement) copies a saved policy into a new draft with the next
//     revision number; "Excel থেকে নীতি ইমপোর্ট" creates many policies at once — one row can generate a complete policy from a template.
//
// DATA: collection 'policies'. One record = the flat PolicyFormData + sectionsJson / standardsJson / reviewLogJson (buildRecord).
// LOGO: the printed header shows the factory logo when `factory.logo` exists (a URL / data URI), else the company's initials.
// Path: src/components/modules/policyManagement/PolicyFileSystem.tsx
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useRef, useMemo } from 'react';
import type { ChangeEvent } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useDatabase } from '../../../hooks/useDatabase';
import { useFactory } from '../../../hooks/useFactory';
import ModuleShell from '../../shell/ModuleShell';
import { DEFAULT_AUTHORIZATION } from '../../common/AuthorizationBlock';
import type { AuthorizationState } from '../../common/AuthorizationBlock';
import { BASE_PRINT_CSS, PAGE_A4_PORTRAIT } from '../../../utils/printCSS';
import { initialFormData, generateEntryId } from './policy.types';
import type { PolicyFormData, PolicyLang, PolicyStatusId, ReviewEntry } from './policy.types';
import PolicyForm, { restoreLists } from './PolicyForm';
import PolicyStatement from './PolicyStatement';
import PolicyImportPage from './PolicyImportPage';
import type { ImportOutcome } from './PolicyImportPage';
import PolicyListPrintView from './PolicyListPrintView';
import { exportPolicyList, exportPolicyProfile, rowsToSections } from './policyExcel';
import type { ImportedPolicy } from './policyExcel';
import type { PolicyFilters } from './policyModel';
import { buildPolicyRows, filterRows, EMPTY_POLICY_FILTERS, countActiveFilters, todayIso, text, derivePolicyValues, REQUIRED_FIELDS, POLICY_STATUSES } from './policyModel';
import { ensureContent } from './policyTemplates';
import { printPortrait, printLandscape, exportPortraitPdf } from './policyPrint';
import { exportToPDF } from '../../../utils/pdfExport';
import PolicyDocument from './PrintFiles/PolicyDocument';
import WorkerNotice from './PrintFiles/WorkerNotice';
import AckSheet from './PrintFiles/AckSheet';
import ReviewRecord from './PrintFiles/ReviewRecord';
import StandardsCheck from './PrintFiles/StandardsCheck';

// The whole policy file is ONE single-page form (PolicyForm.tsx), so there is a single step.
type StepId = 'form';
type OutputId = 'policy_doc' | 'worker_notice' | 'ack_sheet' | 'review_record' | 'standards_check' | 'whole_file';
type ListViewId = 'statement' | 'printList';

const STEPS: { id: StepId; label: string; icon: string; fieldCount?: number }[] = [
  { id: 'form', label: 'নীতিমালা এন্ট্রি', icon: 'ti-file-text', fieldCount: REQUIRED_FIELDS.length },
];

const waitFor = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const today = () => new Date().toISOString().split('T')[0];
/** "01" → "02", "1.0" → "1.1", "A" → "A.1": the revision a new version of a policy gets. */
function nextRevision(rev: string): string {
  const t = rev.trim() || '01';
  if (/^\d+$/.test(t)) return String(parseInt(t, 10) + 1).padStart(t.length, '0');
  const m = /^(.*?)(\d+)$/.exec(t);
  return m ? `${m[1]}${parseInt(m[2], 10) + 1}` : `${t}.1`;
}

function PolicyFileSystem() {
  const factory = useFactory();
  const { user } = useAuth();
  const sheets = useDatabase('policies', factory.id, user?.name ?? 'unknown', 1500);
  const logo = (factory as unknown as { logo?: string }).logo;

  const [authorization, setAuthorization] = useState<AuthorizationState>(DEFAULT_AUTHORIZATION);
  const [touched, setTouched] = useState(false);
  const [formData, setFormData] = useState<PolicyFormData>(initialFormData);
  const [activeView, setView] = useState<StepId | OutputId | ListViewId>('form');
  const [filters, setFilters] = useState<PolicyFilters>(EMPTY_POLICY_FILTERS);
  const [importOpen, setImportOpen] = useState(false);
  // EVERY navigation goes through here and closes the Excel import page (a flag, not a view).
  const setActiveView = (v: StepId | OutputId | ListViewId) => { setImportOpen(false); setView(v); };
  const printAreaRef = useRef<HTMLDivElement>(null);

  // Auto-fill factory info + today's date from the session
  useEffect(() => {
    setFormData(prev => ({ ...prev, companyName: prev.companyName || factory.nameBn, companyAddress: prev.companyAddress || factory.addressBn, date: prev.date || today() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factory.id]);

  const isFormView = activeView === 'form';
  const isListView = activeView === 'statement' || activeView === 'printList';
  const isOutputView = !isFormView && !isListView;   // one of the five documents / Whole File

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleReset = (goto: StepId | ListViewId = 'form') => {
    setImportOpen(false); setTouched(false);
    setFormData(prev => ({ ...initialFormData, companyName: prev.companyName, companyAddress: prev.companyAddress, date: today() }));
    setActiveView(goto);
    sheets.setEditingId(null);
  };

  // ── Record ⇄ form ──────────────────────────────────────────────────────────
  const buildRecord = (): Record<string, string> => {
    const { sections, standards, reviewLog, ...flat } = derivePolicyValues(formData);
    return {
      ...(flat as unknown as Record<string, string>),
      sectionsJson: JSON.stringify(sections ?? []),
      standardsJson: JSON.stringify(standards ?? []),
      reviewLogJson: JSON.stringify(reviewLog ?? []),
    };
  };

  const recordToFormData = (rec: Record<string, unknown>): PolicyFormData => {
    const next: PolicyFormData = { ...initialFormData };
    (Object.keys(initialFormData) as (keyof PolicyFormData)[]).forEach(key => {
      if (key === 'sections' || key === 'standards' || key === 'reviewLog') return;
      if (rec[key] !== undefined) (next as unknown as Record<string, string>)[key as string] = text(rec[key]);
    });
    const lists = restoreLists(rec);
    next.sections = lists.sections; next.standards = lists.standards; next.reviewLog = lists.reviewLog;
    if (next.language !== 'en') next.language = 'bn';
    if (!POLICY_STATUSES.includes(next.status)) next.status = 'Draft';
    // legacy / half-saved records may have blank company fields: fall back to the CURRENT factory
    if (!next.companyName) next.companyName = factory.nameBn;
    if (!next.companyAddress) next.companyAddress = factory.addressBn;
    return next;
  };

  const loadRecord = (rec: Record<string, unknown>, goto: StepId | OutputId = 'form') => {
    sheets.setEditingId(String(rec.id ?? ''));
    setFormData(recordToFormData(rec));
    setTouched(false);
    setActiveView(goto);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const byId = (id: string) => sheets.records.find(r => String(r.id ?? '') === id) as unknown as Record<string, unknown> | undefined;
  const editById = (id: string) => { const r = byId(id); if (r) loadRecord(r, 'form'); };
  const openById = (id: string) => { const r = byId(id); if (r) loadRecord(r, 'whole_file'); };
  /** New version: the saved policy becomes a NEW draft with the next revision number; the old record stays untouched. */
  const cloneById = (id: string) => {
    const r = byId(id); if (!r) return;
    const old = recordToFormData(r);
    const rev = nextRevision(old.revision);
    const entry: ReviewEntry = { id: generateEntryId(), version: rev, date: today(), change: '', approver: '' };
    setFormData({ ...old, revision: rev, status: 'Draft', effectiveDate: '', nextReviewDate: '', date: today(), reviewLog: [entry, ...old.reviewLog] });
    sheets.setEditingId(null);
    setTouched(true);
    setActiveView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const deleteRecord = async (id: string): Promise<boolean> => {
    const ok = await sheets.remove(id);
    if (ok && sheets.editingId === id) handleReset('statement');
    return ok;
  };

  // Excel → many NEW policies (the import page already dropped invalid rows and repeated policy no + revision). Saved one by one so
  // a failure never loses the rest. A row without sections gets the content of its template (ensureContent).
  const importPolicies = async (items: ImportedPolicy[]): Promise<ImportOutcome> => {
    let saved = 0, failed = 0;
    for (const it of items) {
      const v = it.values as Partial<PolicyFormData>;
      const base: PolicyFormData = { ...initialFormData, companyName: factory.nameBn, companyAddress: factory.addressBn, date: today(), ...v, standards: it.standards };
      const sections = it.sectionRows.length ? rowsToSections(it.sectionRows) : [];
      const reviewLog: ReviewEntry[] = it.reviewLog.map(r => ({ id: generateEntryId(), version: r.version ?? '', date: r.date ?? '', change: r.change ?? '', approver: r.approver ?? '' }));
      const lang: PolicyLang = base.language === 'en' ? 'en' : 'bn';
      const status = (POLICY_STATUSES.includes(base.status as PolicyStatusId) ? base.status : 'Draft') as PolicyStatusId;
      const full = ensureContent({ ...base, language: lang, status, sections, reviewLog }) as PolicyFormData;
      const { sections: s2, standards: st2, reviewLog: rl2, ...flat } = derivePolicyValues(full);
      const record = { ...(flat as unknown as Record<string, string>), sectionsJson: JSON.stringify(s2), standardsJson: JSON.stringify(st2), reviewLogJson: JSON.stringify(rl2) };
      if (await sheets.save(record)) saved += 1; else failed += 1;
    }
    return { saved, failed };
  };

  // ── Statement rows: ONE filtered list feeds the screen, Print Preview, PDF and Excel ──
  const allRows = useMemo(() => buildPolicyRows(sheets.records), [sheets.records]);
  const filteredRows = useMemo(() => filterRows(allRows, filters), [allRows, filters]);
  const filterText = countActiveFilters(filters) > 0 ? `Filtered: ${filteredRows.length} of ${allRows.length} records` : '';
  const docTitle = formData.titleBn || formData.title || 'Policy';
  const fileBase = isOutputView ? `${(formData.policyNo ? `${formData.policyNo}_` : '') + (formData.category || 'Policy')}_${formData.revision || '01'}`.replace(/\s+/g, '_') : `Policies_${todayIso()}`;
  const saveDisabled = !((formData.titleBn || formData.title).trim() && String(formData.effectiveDate ?? '').trim());

  // ── Print / PDF ──
  const ensureDocView = async (): Promise<HTMLElement | null> => {
    if (!document.getElementById('printable-area')) { setActiveView('policy_doc'); await waitFor(500); }
    return document.getElementById('printable-area');
  };
  const handlePrintDoc = async () => { const el = await ensureDocView(); if (el) await printPortrait(el, docTitle); };
  const handleExportPDFDoc = async () => { const el = await ensureDocView(); if (el) await exportPortraitPdf(el, fileBase); };
  const handlePrintList = () => {
    const el = printAreaRef.current ?? (document.getElementById('printable-area') as HTMLElement | null);
    if (!el) { window.print(); return; }
    printLandscape(el, fileBase);
  };
  const handleExportListPDF = async () => {
    const el = printAreaRef.current ?? (document.getElementById('printable-area') as HTMLElement | null);
    if (el) await exportToPDF({ element: el, filename: fileBase, orientation: 'landscape', scale: 3, rowSafeBreaks: true, printStyle: true });
  };
  // Header buttons follow the open view.
  const handlePrint = () => { if (isListView) handlePrintList(); else void handlePrintDoc(); };
  const handleExportPDF = async () => { if (isListView) await handleExportListPDF(); else await handleExportPDFDoc(); };
  const handleExcel = () => { if (isListView) void exportPolicyList(filteredRows, fileBase); else void exportPolicyProfile(formData, fileBase); };

  const listView = <PolicyListPrintView rows={filteredRows} factoryName={factory.nameEn} factoryAddress={factory.addressEn} authorization={authorization} filterText={filterText} />;

  // ── Sidebar output items (each carries the id of the view it switches to, so ModuleShell can highlight it) ──
  const billItems: { id: OutputId | ListViewId; label: string; onClick: () => void }[] = [
    { id: 'statement', label: 'স্টেটমেন্ট (তালিকা)', onClick: () => setActiveView('statement') },
    { id: 'policy_doc', label: 'নীতিমালা', onClick: () => setActiveView('policy_doc') },
    { id: 'worker_notice', label: 'শ্রমিক নির্দেশিকা (নোটিশ)', onClick: () => setActiveView('worker_notice') },
    { id: 'ack_sheet', label: 'অবগতি ও প্রশিক্ষণ রেজিস্টার', onClick: () => setActiveView('ack_sheet') },
    { id: 'review_record', label: 'পর্যালোচনা ও সংস্করণ রেকর্ড', onClick: () => setActiveView('review_record') },
    { id: 'standards_check', label: 'মানদণ্ড সামঞ্জস্য যাচাই', onClick: () => setActiveView('standards_check') },
    { id: 'whole_file', label: 'সম্পূর্ণ ফাইল', onClick: () => setActiveView('whole_file') },
    { id: 'printList', label: 'প্রিন্ট প্রিভিউ — স্টেটমেন্ট', onClick: () => setActiveView('printList') },
  ];
  const activeOutputId: OutputId | ListViewId | undefined = isOutputView || isListView ? (activeView as OutputId | ListViewId) : undefined;

  return (
    <>
      <style>{`${BASE_PRINT_CSS}${PAGE_A4_PORTRAIT}`}</style>

      <ModuleShell
        moduleName="নীতিমালা ব্যবস্থাপনা"
        moduleNameEn="Policy Management"
        date={formData.date}
        onDateChange={d => setFormData(prev => ({ ...prev, date: d }))}

        steps={STEPS}
        activeStep={isFormView ? 'form' : ''}
        onStepChange={() => setActiveView('form')}

        billItems={billItems}
        isBillActive={isOutputView || isListView}
        activeBillId={activeOutputId}
        hideBillHeading

        onSave={async () => {
          if (saveDisabled) return false;
          const record = buildRecord();
          const ok = sheets.editingId ? await sheets.update(sheets.editingId, record) : await sheets.save(record);
          if (ok) handleReset('statement');
          return ok;
        }}
        isSaving={sheets.isSaving}
        configured={sheets.configured}
        adapterName={sheets.adapterName}
        saveDisabled={saveDisabled}

        editingId={sheets.editingId}
        onCancelEdit={() => handleReset('form')}
        isDirty={touched}
        onReset={() => handleReset('form')}

        onUpdate={rec => loadRecord(rec)}
        updateModule="policies"
        updateLabel="নীতিমালা রেকর্ড খুঁজুন"
        updateSearchPlaceholder="শিরোনাম বা নীতি নং দিয়ে খুঁজুন..."

        records={sheets.records}
        isLoading={sheets.isLoading}
        onLoadRecord={rec => loadRecord(rec as Record<string, unknown>)}
        onDeleteRecord={sheets.remove}
        onReload={sheets.reload}
        recordLabel={rec => `${text(rec.titleBn) || text(rec.title) || text(rec.id) || '—'}${text(rec.policyNo) ? ` (${text(rec.policyNo)})` : ''}`}

        auth={authorization}
        onAuthChange={setAuthorization}
        onPrint={handlePrint}
        onPDF={handleExportPDF}
        onExcel={handleExcel}
        lang="bn"
      >
        {isFormView && !importOpen && (
          <PolicyForm formData={formData} handleInputChange={handleInputChange} setFormData={updater => setFormData(updater)}
            onDirtyChange={dirty => { if (dirty) setTouched(true); }} onBulkImport={() => setImportOpen(true)} />
        )}

        {importOpen && (
          <PolicyImportPage existing={allRows.map(r => ({ policyNo: r.policyNo, revision: r.revision }))} onImport={importPolicies}
            onClose={() => { void sheets.reload(); handleReset('statement'); }} />
        )}

        {activeView === 'statement' && !importOpen && (
          <PolicyStatement rows={allRows} filters={filters} onFiltersChange={setFilters}
            onEdit={editById} onOpen={openById} onClone={cloneById} onDelete={id => { void deleteRecord(id); }} onAdd={() => handleReset('form')} />
        )}

        {/* Hidden print copy so the header Print / PDF buttons work from the Statement. */}
        {activeView === 'statement' && (
          <div aria-hidden="true" style={{ position: 'absolute', left: -10000, top: 0, width: '297mm', pointerEvents: 'none' }}>
            <div id="printable-area" ref={printAreaRef}>{listView}</div>
          </div>
        )}

        {activeView === 'printList' && <div id="printable-area" ref={printAreaRef}>{listView}</div>}

        {activeView === 'policy_doc' && <div id="printable-area"><PolicyDocument formData={formData} logo={logo} /></div>}
        {activeView === 'worker_notice' && <div id="printable-area"><WorkerNotice formData={formData} logo={logo} /></div>}
        {activeView === 'ack_sheet' && <div id="printable-area"><AckSheet formData={formData} logo={logo} /></div>}
        {activeView === 'review_record' && <div id="printable-area"><ReviewRecord formData={formData} logo={logo} /></div>}
        {activeView === 'standards_check' && <div id="printable-area"><StandardsCheck formData={formData} logo={logo} /></div>}

        {activeView === 'whole_file' && (
          // Combined print: every document, one starting on each page. Each is wrapped in `.nl-print-page-block`, which both
          // fitPrintContentToOnePage() (fits each single-page document on its own; leaves the multi-page ones to flow) and the
          // print stylesheet (page break after each block) key off of.
          <div id="printable-area">
            <div className="nl-print-page-block"><PolicyDocument formData={formData} logo={logo} /></div>
            <div className="nl-print-page-block"><WorkerNotice formData={formData} logo={logo} /></div>
            <div className="nl-print-page-block"><AckSheet formData={formData} logo={logo} /></div>
            <div className="nl-print-page-block"><ReviewRecord formData={formData} logo={logo} /></div>
            <div className="nl-print-page-block"><StandardsCheck formData={formData} logo={logo} /></div>
          </div>
        )}
      </ModuleShell>
    </>
  );
}

export default PolicyFileSystem;
