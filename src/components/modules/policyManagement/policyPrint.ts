// ─────────────────────────────────────────────────────────────────────────────
// policyPrint.ts — print / PDF helpers of the Policy manager (the same behaviour as EmployeeFileSystem.tsx, written once here).
//   fitPrintContentToOnePage : shrink-to-fit of a single-page document (`.nl-wrap`); a document marked data-multipage="true"
//                              (the policy itself, the standards check) is left unscaled and flows over as many pages as it needs;
//                              inside "Whole File" every `.nl-print-page-block` is fitted on its own, with errors isolated per block.
//   printPortrait / printLandscape : hidden iframe → fonts loaded → fit → print dialog (no new tab or window ever opens).
//   exportPortraitPdf        : fit → the shared exportToPDF → reset, so the screen is never left shrunk.
// Path: src/components/modules/policyManagement/policyPrint.ts
// ─────────────────────────────────────────────────────────────────────────────

import { exportToPDF } from '../../../utils/pdfExport';

export const PRINT_PAGE_MARGIN_MM = 8;
const PX_PER_MM = 96 / 25.4;
const FONT_LINK = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap">';

export function fitPrintContentToOnePage(containerEl: Document | HTMLElement): () => void {
  const root: HTMLElement = 'body' in containerEl ? (containerEl as Document).body : (containerEl as HTMLElement);   // duck-typed: an iframe's Document is another JS realm
  const availH = (297 - PRINT_PAGE_MARGIN_MM * 2) * PX_PER_MM;
  const availW = (210 - PRINT_PAGE_MARGIN_MM * 2) * PX_PER_MM;

  const fitOne = (scope: HTMLElement): (() => void) => {
    const target = (scope.querySelector('.nl-wrap') || scope.querySelector('.nl-page') || scope.firstElementChild) as HTMLElement | null;
    if (!target) return () => {};
    const pageEl = scope.querySelector('.nl-page') as HTMLElement | null;
    if (pageEl?.dataset.multipage === 'true') {
      // multi-page document: force its own layout over any sibling's leaked single-page CSS, then let it flow
      const undo: (() => void)[] = [];
      const force = (el: HTMLElement, prop: string, value: string) => {
        const prev = el.style.getPropertyValue(prop), prio = el.style.getPropertyPriority(prop);
        el.style.setProperty(prop, value, 'important');
        undo.push(() => { if (prev) el.style.setProperty(prop, prev, prio); else el.style.removeProperty(prop); });
      };
      force(pageEl, 'position', 'static'); force(pageEl, 'height', 'auto'); force(pageEl, 'min-height', 'auto'); force(pageEl, 'overflow', 'visible'); force(pageEl, 'width', '100%');
      if (scope !== pageEl) { force(scope, 'overflow', 'visible'); force(scope, 'min-height', 'auto'); force(scope, 'height', 'auto'); }
      return () => undo.forEach(u => u());
    }
    const scale = Math.max(0.5, Math.min(target.scrollHeight > availH ? availH / target.scrollHeight : 1, target.scrollWidth > availW ? availW / target.scrollWidth : 1));
    const prevT = target.style.transform, prevO = target.style.transformOrigin;
    if (scale < 1) { target.style.transform = `scale(${scale})`; target.style.transformOrigin = 'top center'; }
    return () => { target.style.transform = prevT; target.style.transformOrigin = prevO; };
  };
  const safe = (scope: HTMLElement): (() => void) => { try { return fitOne(scope); } catch (err) { console.error('fit failed for one block — left at natural size', err); return () => {}; } };

  const blocks = Array.from(root.querySelectorAll('.nl-print-page-block')) as HTMLElement[];
  if (blocks.length > 0) { const resets = blocks.map(safe); return () => resets.forEach(r => { try { r(); } catch { /* best effort */ } }); }
  return safe(root);
}

const collectStyles = (): string => Array.from(document.styleSheets).map(ss => { try { return Array.from(ss.cssRules).map(r => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
const waitFor = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

async function waitForFonts(doc: Document): Promise<void> {
  const link = doc.querySelector('link[href*="fonts.googleapis.com"]') as HTMLLinkElement | null;
  if (link) await new Promise<void>(res => { const done = () => res(); link.addEventListener('load', done, { once: true }); link.addEventListener('error', done, { once: true }); setTimeout(done, 1200); });
  const fonts = (doc as unknown as { fonts?: { ready?: Promise<unknown> } }).fonts;
  try { if (fonts?.ready) await fonts.ready; } catch { /* continue with current metrics */ }
  await waitFor(100);
}

/** A4 portrait through a hidden iframe: every document is fitted (or left to flow) first; the print dialog is the last step. */
export async function printPortrait(el: HTMLElement, title: string): Promise<void> {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:210mm;height:297mm;border:none;';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) { document.body.removeChild(iframe); return; }
  doc.open();
  doc.write('<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8">' + FONT_LINK + '<title>' + title.replace(/</g, '&lt;') + '</title><style>' + collectStyles() +
    `@media print{@page{size:A4 portrait;margin:${PRINT_PAGE_MARGIN_MM}mm;}body{margin:0;padding:0;background:#fff;}}` +
    'body{font-family:"Noto Sans Bengali","Segoe UI",system-ui,sans-serif;background:#fff;}' +
    '.nl-print-page-block{page-break-after:always;position:relative;width:210mm;min-height:297mm;overflow:hidden;}.nl-print-page-block:last-child{page-break-after:auto;}' +
    '</style><style>html,body{background:#fff !important;color:#000 !important;}</style></head><body>' + el.innerHTML + '</body></html>');
  doc.close();
  await new Promise<void>(res => { iframe.onload = () => res(); setTimeout(res, 800); });
  await waitForFonts(doc);
  try { fitPrintContentToOnePage(doc); } catch (e) { console.error('fit failed — printing at natural size', e); }
  await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  try { fitPrintContentToOnePage(doc); } catch (e) { console.error('second fit failed', e); }
  const win = iframe.contentWindow;
  if (!win) return;
  win.addEventListener('afterprint', () => { if (iframe.parentNode) document.body.removeChild(iframe); });
  try { win.focus(); win.print(); } catch (e) { console.error('print dialog failed', e); }
}

/** A4 landscape (the Statement list). */
export function printLandscape(el: HTMLElement, title: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:297mm;height:210mm;border:none;';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) { document.body.removeChild(iframe); return; }
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title><style>@page{size:A4 landscape;margin:12mm;}body{margin:0;}${collectStyles()}</style><style>html,body{background:#fff !important;color:#000 !important;}</style></head><body>${el.outerHTML}</body></html>`);
  doc.close();
  const win = iframe.contentWindow;
  if (!win) return;
  win.addEventListener('afterprint', () => { if (iframe.parentNode) document.body.removeChild(iframe); });
  setTimeout(() => { win.focus(); win.print(); }, 250);
}

/** PDF of the open document: fitted like the print path, captured by the shared exporter, then reset. */
export async function exportPortraitPdf(el: HTMLElement, filename: string): Promise<void> {
  if (document.fonts?.ready) { try { await document.fonts.ready; } catch { /* proceed */ } }
  let reset: () => void = () => {};
  try { reset = fitPrintContentToOnePage(el); } catch (e) { console.error('fit failed before PDF — exporting at natural size', e); }
  try { await exportToPDF({ element: el, filename, orientation: 'portrait', scale: 2, rowSafeBreaks: true, printStyle: true }); }
  catch (e) { console.error('PDF export error:', e); }
  finally { reset(); }
}
