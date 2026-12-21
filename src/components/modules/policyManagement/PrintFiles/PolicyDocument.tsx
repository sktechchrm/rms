// ─────────────────────────────────────────────────────────────────────────────
// PolicyDocument.tsx — the full policy, printed in the factory format: boxed top block, numbered sections (clauses, tables),
// references to the standards, signature block. Flows over as many A4 pages as it needs (data-multipage="true": the manager's
// print / PDF code leaves it unscaled and lets the page breaks fall between clauses and table rows).
// Path: src/components/modules/policyManagement/PrintFiles/PolicyDocument.tsx
// ─────────────────────────────────────────────────────────────────────────────

import { useLayoutEffect, useRef, useState } from 'react';
import type { PolicyFormData, PolicyItem } from '../policy.types';
import { standardLabel } from '../policy.types';
import { PolicyHeader, SignBlock, LBL, POLICY_PRINT_CSS, dig, resolveText } from './PolicyHeader';

interface Props { formData: PolicyFormData; logo?: string }

const PAGE_PX = ((297 - 16) * 96) / 25.4;      // printable height of one A4 page (8 mm margins)

export default function PolicyDocument({ formData: f, logo }: Props) {
  const lang = f.language;
  const L = LBL[lang];
  const ref = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  useLayoutEffect(() => { const el = ref.current; if (el) setPages(Math.max(1, Math.ceil(el.scrollHeight / PAGE_PX))); }, [f]);

  const rt = (s: string) => resolveText(s, f, lang);
  const heading = (title: string) => (lang === 'bn' && !title.includes('ঃ') ? `${title} ঃ` : title);

  const item = (it: PolicyItem) => {
    if (it.kind === 'p') return <p key={it.id}>{rt(it.text)}</p>;
    if (it.kind === 'c') return <div key={it.id} className="pl-cl"><span>{it.marker}</span><span>{rt(it.text)}</span></div>;
    const tot = it.widths.reduce((a, b) => a + b, 0) || 1;
    return (
      <table key={it.id} className="pl-t">
        <colgroup>{it.widths.map((w, i) => <col key={i} style={{ width: `${(w / tot) * 100}%` }} />)}</colgroup>
        {it.head && <thead><tr>{it.head.map((h, i) => <th key={i}>{rt(h)}</th>)}</tr></thead>}
        <tbody>{it.rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci}>{c.trim() ? rt(c) : '\u00a0'}</td>)}</tr>)}</tbody>
      </table>
    );
  };

  let n = 0;
  const sections = f.sections.filter(s => s.enabled);
  return (
    <div className="nl-page pl-doc" data-multipage="true">
      <style>{POLICY_PRINT_CSS}</style>
      <div className="nl-wrap" ref={ref}>
        <PolicyHeader f={f} lang={lang} pages={pages} logo={logo} />
        {sections.length === 0 && <p className="pl-center">{lang === 'bn' ? 'এখনো কোনো ধারা যোগ করা হয়নি।' : 'No sections yet.'}</p>}
        {sections.map(s => {
          const title = s.auto ? `${dig(++n, lang)}. ${s.title}` : s.title;
          return (
            <section key={s.id} className={s.breakBefore ? 'pl-brk' : undefined}>
              <div className="pl-h">{heading(title)}</div>
              {s.items.map(item)}
            </section>
          );
        })}
        {f.extraClause.trim() && (
          <section><div className="pl-h">{heading(`${dig(++n, lang)}. ${L.extra}`)}</div><p>{rt(f.extraClause)}</p></section>
        )}
        {f.standards.length > 0 && (
          <section>
            <div className="pl-h">{L.refs}</div>
            {f.standards.map((id, i) => <div key={id} className="pl-cl"><span>{dig(String(i + 1).padStart(2, '0'), lang)}{lang === 'bn' ? '।' : '.'}</span><span>{standardLabel(id)}</span></div>)}
          </section>
        )}
        <SignBlock f={f} lang={lang} />
        <p className="pl-center" style={{ marginTop: 8 }}><b>{L.note}</b></p>
      </div>
    </div>
  );
}
