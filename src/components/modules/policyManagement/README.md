# Policy Management module (নীতিমালা ব্যবস্থাপনা)

Built the same way as the Employee Personal File module. Copy this folder to `src/components/modules/policyManagement/`
and register `PolicyFileSystem` (default export) wherever the other managers are registered (collection name: `policies`).

| File | Role (Employee module equivalent) |
|---|---|
| `policy.types.ts` | record type, section model, standards catalogue, initial data (`employee_types.ts`) |
| `policyTemplates.ts` + `policyTemplates.wb.ts` | template library and generation engine; the complete Bangla Whistleblowing text (new) |
| `policyModel.ts` | rows, completeness, review-date tracking, filters, sort, summary, field catalogue (`employeeModel.ts`) |
| `policyExcel.ts` | list / profile / template export, Excel import incl. Sections and Review Log sheets (`employeeExcel.ts`) |
| `PolicyForm.tsx` | single-page form: template picker, header, parameters, standards, section editor, review log (`EmployeeForm.tsx`) |
| `PolicyStatement.tsx`, `PolicyFilterUi.tsx` | saved-policy list with KPIs, chips, column filters, review badges (`EmployeeStatement.tsx`) |
| `PolicyImportPage.tsx` | bulk import: one Excel row generates one complete policy (`EmployeeImportPage.tsx`) |
| `PolicyListPrintView.tsx` | A4 landscape register (`EmployeeListPrintView.tsx`) |
| `PolicyFileSystem.tsx`, `policyPrint.ts` | manager on `ModuleShell`; print / PDF helpers |
| `PrintFiles/*` | Policy, Worker Notice, Acknowledgment Register, Review Record, Standards Check |

## Used from the existing project (same imports as the Employee module)
`ModuleShell`, `useDatabase`, `useFactory`, `useAuth`, `AuthorizationBlock`, `printCSS`, `pdfExport`, `dateUtils.toDateInput`,
`factories/FactoryRegistry`, `livingWage/ui`, `finalSettlement/excelKit`. Packages: `xlsx`, `exceljs`.
Optional: `factory.logo` (URL or data URI) is printed in the header; without it the company's initials are shown.

## Add a new policy type
Add one object to `TEMPLATES` in `policyTemplates.ts` (titles, purpose, scope, statement, requirements, procedure, standards,
Bangla + English). It appears in the form, the Excel import (`Policy Type` column) and every print. For a hand-written full text,
add `full: { bn: [...] }` as the Whistleblowing template does.

## Things to know
- Text tokens `{ack} {inv} {fb} {ret} {esc} {hotline} {email} {company} {committee}` follow the form's parameters.
- Cross-references inside the Whistleblowing text ("১২ থেকে ১৫ ধারা", "সংযুক্তি-ছ") are fixed words: keep the section titles
  unchanged, or update the references when you rename or reorder sections.
- Helpline numbers (`HELPLINES` in `PrintFiles/PolicyHeader.tsx`) and the ISO 37002 clause list (`PrintFiles/StandardsCheck.tsx`)
  were written from memory: verify before use. Legal references need a Bangladeshi lawyer's review.
- The web module prints Unicode Bangla (Noto Sans Bengali). SutonnyMJ (Bijoy) Word files are a separate export.
- Whole File PDF uses the shared `exportToPDF`; for exact page breaks use Print, then Save as PDF.
