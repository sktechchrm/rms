/* eslint-disable react-refresh/only-export-components */
// ─────────────────────────────────────────────────────────────────────────────
// FormPage.tsx — the shared FORM KIT of every Disciplinary step (merged with the old formStyles.ts).
//   • styles:      font · NAVY · labelStyle · inputStyle · hintStyle · OUTPUT_NOTE
//   • layout:      FormPage (case header + step tracker + sticky progress bar) · FormSection · Field
//   • helpers:     Notice · ReadOnly · StatTile · DateField · Icon
// Look: one clean card per step — title + "ধাপ n / ৬" tracker + the employee strip (so every step shows WHOSE case it is),
// numbered collapsible sections that show "সম্পূর্ণ ✓ / n বাকি", a 4-column grid of 40px rounded fields, dd-mm-yyyy dates.
// Required fields show a red star; an empty one turns red ("আবশ্যক") after you leave it or after "ঘর খুঁজুন".
// No action buttons inside a form — the command-bar buttons only move the cursor or fold sections.
// Path: src/components/modules/disciplinaryAction/FormPage.tsx
// ─────────────────────────────────────────────────────────────────────────────

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, CSSProperties } from 'react';
import { DateFieldDMY } from '../correctiveAction/CorrectiveActionForm';
import type { DisciplinaryActionData } from './types';

// ─── Styles ──────────────────────────────────────────────────────────────────

export const font = "'Noto Sans Bengali', Arial, sans-serif";
export const NAVY = '#1e3a5f';
const ACCENT = '#2563eb', ERR = '#dc2626', OK = '#15803d', LINE = '#cbd5e1', SOFT = '#e2e8f0', MUTE = '#64748b';

export const labelStyle: CSSProperties = {
  fontSize: 12.5, fontWeight: 600, fontFamily: font, color: '#334155', display: 'block', marginBottom: 6,
};
export const inputStyle: CSSProperties = {
  width: '100%', height: 40, padding: '0 12px', border: `1px solid ${LINE}`, borderRadius: 9, fontSize: 13,
  fontFamily: font, background: '#fff', color: '#0f172a', outline: 'none', boxSizing: 'border-box',
};
export const hintStyle: CSSProperties = { fontSize: 11.5, fontFamily: font, color: MUTE, marginTop: 5, lineHeight: 1.5 };

/** Shown at the bottom of every form that has an output. */
export const OUTPUT_NOTE = 'নোটিশ / প্রতিবেদন / ফ্লোচার্ট তৈরি বাম পাশের «ফলাফল» তালিকা থেকে করুন।';

const TOTAL_STEPS = 6;
const BN = '০১২৩৪৫৬৭৮৯';
const toBn = (n: number | string) => String(n).replace(/\d/g, c => BN[Number(c)]);
const toNum = (s: string) => Number(s.replace(/[০-৯]/g, c => String(BN.indexOf(c)))) || 0;

// ─── Icons ───────────────────────────────────────────────────────────────────

const PATHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  x:     <path d="M6 6l12 12M18 6L6 18" />,
  alert: <><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></>,
  info:  <><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5" /></>,
  user:  <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  lock:  <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  chev:  <path d="M6 9l6 6 6-6" />,
};
export type IconName = keyof typeof PATHS;
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>{PATHS[name]}</svg>
  );
}

// ─── Context ─────────────────────────────────────────────────────────────────

/** One required field. `name` matches the Field's `name`; `section` is the FormSection id it sits in; `ok` = has a value. */
export interface FormCheck { name: string; label: string; section?: string; ok: boolean }

interface Ctx { showAll: boolean; closed: Record<string, boolean>; active: string; toggle: (id: string) => void; checks: FormCheck[] }
const FormCtx = createContext<Ctx>({ showAll: false, closed: {}, active: '', toggle: () => {}, checks: [] });

/** For controls that are not wrapped in a Field (e.g. table cells): tells them whether "ঘর খুঁজুন" was pressed. */
export function useFormState(): { showAll: boolean } { return useContext(FormCtx); }

// ─── Page ────────────────────────────────────────────────────────────────────

type CaseInfo = Pick<DisciplinaryActionData, 'employeeName' | 'cardNo' | 'designation' | 'section' | 'referenceNo'>;

const PAGE_CSS = `
  .da-form-grid { display: grid; grid-template-columns: repeat(var(--da-cols, 4), minmax(0, 1fr)); gap: 16px 18px; align-items: start; }
  .da-form-wide { grid-column: 1 / -1; }
  .da-s2 { grid-column: span 2; }
  .da-s3 { grid-column: span 3; }
  .da-in::placeholder { color: #a3b1c2; }
  .da-in:hover:not(:focus) { border-color: #94a3b8; }
  .da-in:focus { border-color: ${ACCENT} !important; box-shadow: 0 0 0 3px rgba(37,99,235,.16); outline: none; }
  [data-invalid="true"] input, [data-invalid="true"] select, [data-invalid="true"] textarea, [data-invalid="true"] .rta-editable,
  [data-invalid="true"] .da-date > * { border-color: ${ERR} !important; background: #fff8f8 !important; }
  .da-tbl tbody tr:hover td { background: #f8fbff; }
  .da-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
  .da-btn:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
  @media (max-width: 1100px) { .da-form-grid { --da-cols: 3; } .da-s3 { grid-column: 1 / -1; } }
  @media (max-width: 760px)  { .da-form-grid { --da-cols: 2; } }
  @media (max-width: 480px)  { .da-form-grid { --da-cols: 1; } .da-s2, .da-s3 { grid-column: 1 / -1; } }
`;

export function FormPage({ step, title, subtitle, data, output = true, checks = [], children }: {
  /** Step number as Bengali digit, e.g. "৩". */
  step: string;
  title: string;
  subtitle?: string;
  /** The case being edited — shown as the employee strip under the title. */
  data?: CaseInfo;
  /** false for steps that produce no printed output (e.g. ধাপ ২). */
  output?: boolean;
  /** Required fields. Drives the progress bar, the section chips and "ঘর খুঁজুন". */
  checks?: FormCheck[];
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  // The scroll container around the form has its own padding; a sticky `top: 0` would stop *below* it and
  // let scrolled content show through the gap. Measure that padding and pull the bar up to the real edge
  // (written straight to the DOM, so no state is set inside the effect).
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    let el: HTMLElement | null = bar.parentElement;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    const cs = el ? getComputedStyle(el) : null;
    const t = cs ? parseFloat(cs.paddingTop) || 0 : 0;
    const x = cs ? Math.min(parseFloat(cs.paddingLeft) || 0, parseFloat(cs.paddingRight) || 0) : 0;
    bar.style.top = `${-t}px`;
    bar.style.margin = `${-t}px ${-x}px 0`;
    bar.style.paddingLeft = bar.style.paddingRight = `${Math.max(x, 12)}px`;
  }, []);
  const [showAll, setShowAll] = useState(false);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [active, setActive] = useState('');

  const total = checks.length;
  const missing = checks.filter(c => !c.ok);
  const done = total - missing.length;
  const pct = total ? Math.round((done / total) * 100) : 100;
  const complete = total > 0 && missing.length === 0;
  const stepNo = toNum(step);

  // the section nearest the top of the viewport is the active one (same scroll-spy as the Left Notice form)
  useEffect(() => {
    const els = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-section]') ?? []);
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(es => {
      const hit = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setActive(hit.target.getAttribute('data-section') ?? '');
    }, { rootMargin: '-8% 0px -70% 0px' });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);

  const toggle = (id: string) => setClosed(p => ({ ...p, [id]: !p[id] }));

  const findMissing = () => {
    setShowAll(true);
    const first = missing[0];
    if (!first) return;
    if (first.section) setClosed(p => ({ ...p, [first.section as string]: false }));
    window.setTimeout(() => {
      const box = rootRef.current?.querySelector<HTMLElement>(`[data-field="${first.name}"]`);
      box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      box?.querySelector<HTMLElement>('input, select, textarea, .rta-editable')?.focus({ preventScroll: true });
    }, 60);
  };

  const toggleAll = () => {
    const ids = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-section]') ?? []).map(e => e.getAttribute('data-section') ?? '').filter(Boolean);
    const allShut = ids.length > 0 && ids.every(id => closed[id]);
    setClosed(allShut ? {} : Object.fromEntries(ids.map(id => [id, true])));
  };

  const ghost: CSSProperties = {
    height: 34, padding: '0 14px', borderRadius: 8, fontFamily: font, fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap',
    border: `1px solid ${LINE}`, background: '#fff', color: '#1e293b', cursor: 'pointer',
  };

  const bar = (
    <div ref={barRef} role="status" aria-live="polite" style={{
      position: 'sticky', top: -16, zIndex: 20, margin: '-16px -20px 0', background: '#fff',
      borderBottom: `1px solid ${SOFT}`, boxShadow: '0 2px 8px rgba(15,23,42,.07)', padding: '8px 20px',
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: font,
    }}>
      <span style={{ fontSize: 12.5, fontWeight: 700, color: NAVY, whiteSpace: 'nowrap' }}>আবশ্যক তথ্য</span>
      <span style={{ flex: '1 1 160px', minWidth: 110, height: 7, background: SOFT, borderRadius: 99, overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${pct}%`, borderRadius: 99, transition: 'width .25s', background: complete ? '#22c55e' : `linear-gradient(90deg,#f59e0b,${ACCENT})` }} />
      </span>
      <span style={{ fontSize: 12.5, fontWeight: 800, color: complete ? OK : NAVY, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {toBn(done)}/{toBn(total)} · {toBn(pct)}%
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
        {total > 0 && (
          <button type="button" className="da-btn" onClick={findMissing} disabled={complete} style={{
            ...ghost, border: complete ? '1px solid #bbf7d0' : 'none', background: complete ? '#dcfce7' : NAVY, color: complete ? '#166534' : '#fff',
            cursor: complete ? 'default' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>{complete ? <><Icon name="check" size={14} /> সব ঘর পূরণ</> : `ঘর খুঁজুন (${toBn(missing.length)})`}</button>
        )}
        <button type="button" className="da-btn" onClick={toggleAll} style={ghost}>{Object.values(closed).some(Boolean) ? 'সব খুলুন' : 'সব বন্ধ করুন'}</button>
      </span>
    </div>
  );

  const hasPerson = !!data?.employeeName?.trim();

  return (
    <FormCtx.Provider value={{ showAll, closed, active, toggle, checks }}>
      <div ref={rootRef} style={{ fontFamily: font, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <style>{PAGE_CSS}</style>
        {bar}

        {/* Case header: step badge · title · tracker · সূত্র নং · employee strip */}
        <div style={{ background: '#fff', border: `1px solid ${SOFT}`, borderRadius: 12, boxShadow: '0 1px 3px rgba(15,23,42,.06)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', flexWrap: 'wrap' }}>
            <span aria-hidden="true" style={{
              width: 44, height: 44, flex: '0 0 44px', borderRadius: 12, background: `linear-gradient(145deg, ${NAVY}, #2c5282)`, color: '#fff',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800,
            }}>{step}</span>
            <div style={{ minWidth: 0, flex: '1 1 220px' }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: NAVY, lineHeight: 1.25 }}>{title}</div>
              {subtitle && <div style={{ fontSize: 12, color: MUTE, marginTop: 2 }}>{subtitle}</div>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <div role="img" aria-label={`ধাপ ${step} / ${toBn(TOTAL_STEPS)}`} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map(n => (
                  <span key={n} style={{
                    width: n === stepNo ? 26 : 14, height: 6, borderRadius: 99, transition: 'width .2s',
                    background: n < stepNo ? '#93a9c8' : n === stepNo ? NAVY : SOFT,
                  }} />
                ))}
                <span style={{ fontSize: 11.5, fontWeight: 700, color: MUTE, marginLeft: 6, whiteSpace: 'nowrap' }}>ধাপ {step} / {toBn(TOTAL_STEPS)}</span>
              </div>
              {data?.referenceNo && (
                <span style={{ fontSize: 11.5, color: '#334155', background: '#f1f5f9', border: `1px solid ${SOFT}`, borderRadius: 8, padding: '3px 10px' }}>
                  সূত্র নং: <b>{data.referenceNo}</b>
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '9px 18px', background: '#f8fafc', borderTop: `1px solid ${SOFT}`, fontSize: 12.5, color: '#334155' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: NAVY, fontWeight: 700 }}>
              <Icon name="user" size={15} />{hasPerson ? data!.employeeName : 'কর্মীর তথ্য এখনো দেওয়া হয়নি'}
            </span>
            {hasPerson && [
              data!.cardNo && `কার্ড নং ${data!.cardNo}`,
              data!.designation,
              data!.section,
            ].filter(Boolean).map(t => (
              <span key={String(t)} style={{ background: '#fff', border: `1px solid ${SOFT}`, borderRadius: 99, padding: '1px 10px', fontSize: 12 }}>{t}</span>
            ))}
            {!hasPerson && stepNo > 1 && <span style={{ color: MUTE }}>— ধাপ ১ «কারণ দর্শানো»-তে কর্মীর নাম ও কার্ড নং দিন</span>}
          </div>
        </div>

        {children}

        {output && <p style={{ margin: '2px 2px 0', fontSize: 12, color: MUTE }}>{OUTPUT_NOTE}</p>}
      </div>
    </FormCtx.Provider>
  );
}

// ─── Section · Field · helpers ───────────────────────────────────────────────

/** A numbered section card. Give it an `id` (and `no`) to get the active highlight, folding, and the "সম্পূর্ণ / n বাকি" chip. */
export function FormSection({ id, no, title, hint, children }: { id?: string; no?: string; title: string; hint?: string; children: ReactNode }) {
  const ctx = useContext(FormCtx);
  const [local, setLocal] = useState(false);
  const shut = id ? !!ctx.closed[id] : local;
  const here = !!id && ctx.active === id;
  const flip = () => (id ? ctx.toggle(id) : setLocal(v => !v));

  const mine = id ? ctx.checks.filter(c => c.section === id) : [];
  const left = mine.filter(c => !c.ok).length;

  return (
    <section data-section={id} id={id ? `sec-${id}` : undefined} style={{
      background: '#fff', border: `1px solid ${here ? '#93c5fd' : SOFT}`, borderRadius: 12, scrollMarginTop: 90,
      boxShadow: here ? '0 2px 10px rgba(37,99,235,.12)' : '0 1px 3px rgba(15,23,42,.05)', overflow: 'hidden', transition: 'box-shadow .15s, border-color .15s',
    }}>
      <div role="button" tabIndex={0} aria-expanded={!shut} onClick={flip}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } }}
        style={{
          display: 'flex', alignItems: 'center', gap: 11, padding: '11px 16px', cursor: 'pointer', userSelect: 'none',
          background: here ? '#f3f8ff' : '#fff', borderBottom: shut ? 'none' : `1px solid ${SOFT}`,
          boxShadow: here ? `inset 3px 0 0 ${ACCENT}` : `inset 3px 0 0 ${NAVY}`,
        }}>
        {no && (
          <span style={{ width: 26, height: 26, flex: '0 0 26px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: NAVY, color: '#fff', borderRadius: '50%', fontSize: 12.5, fontWeight: 700 }}>{no}</span>
        )}
        <span style={{ minWidth: 0, flex: 1 }}>
          <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: NAVY, lineHeight: 1.25 }}>{title}</span>
          {hint && <span style={{ display: 'block', fontSize: 11.5, color: MUTE, marginTop: 1 }}>{hint}</span>}
        </span>
        {mine.length > 0 && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, borderRadius: 99, padding: '2px 9px', whiteSpace: 'nowrap',
            background: left ? '#fffbeb' : '#f0fdf4', color: left ? '#92400e' : '#166534', border: `1px solid ${left ? '#fde68a' : '#bbf7d0'}`,
          }}>{left ? `${toBn(left)} বাকি` : <><Icon name="check" size={12} /> সম্পূর্ণ</>}</span>
        )}
        <span style={{ color: '#475569', display: 'inline-flex', transform: shut ? 'rotate(-90deg)' : 'none', transition: 'transform .15s' }}><Icon name="chev" size={15} /></span>
      </div>
      {!shut && <div style={{ padding: 16 }}>{children}</div>}
    </section>
  );
}

/** Label + control + message. Pass `name` (= FormCheck.name) and `missing` for a required field that is empty. `span` widens it in the grid. */
export function Field({ label, required, hint, error, wide, span, name, missing, children }: {
  label: string; required?: boolean; hint?: ReactNode; error?: string; wide?: boolean; span?: 2 | 3;
  name?: string; missing?: boolean; children: ReactNode;
}) {
  const ctx = useContext(FormCtx);
  const [touched, setTouched] = useState(false);
  const invalid = !!error || (!!missing && (ctx.showAll || touched));
  const msg = error ?? (invalid && missing ? 'আবশ্যক' : undefined);
  const cls = wide ? 'da-form-wide' : span === 2 ? 'da-s2' : span === 3 ? 'da-s3' : undefined;
  return (
    <div className={cls} data-field={name} data-invalid={invalid ? 'true' : undefined} onBlurCapture={() => setTouched(true)} style={{ minWidth: 0 }}>
      <label style={labelStyle}>
        {label}{required && <span style={{ color: ERR, marginLeft: 3 }} aria-hidden="true">*</span>}
      </label>
      {children}
      {msg
        ? <div role="alert" style={{ ...hintStyle, color: ERR, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}><Icon name="alert" size={13} />{msg}</div>
        : hint ? <div style={hintStyle}>{hint}</div> : null}
    </div>
  );
}

/** Info / warning / success / danger strip with an icon. */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'success' | 'danger'; children: ReactNode }) {
  const t = {
    info:    { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1e40af', ic: 'info' as IconName },
    warn:    { bg: '#fffbeb', bd: '#fde68a', fg: '#92400e', ic: 'alert' as IconName },
    success: { bg: '#f0fdf4', bd: '#bbf7d0', fg: '#166534', ic: 'check' as IconName },
    danger:  { bg: '#fef2f2', bd: '#fecaca', fg: '#991b1b', ic: 'alert' as IconName },
  }[tone];
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 14px', background: t.bg, border: `1px solid ${t.bd}`, borderRadius: 10, fontSize: 12.5, color: t.fg, lineHeight: 1.6, fontFamily: font }}>
      <span style={{ marginTop: 2 }}><Icon name={t.ic} size={16} /></span>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

/** A value the system fills in (cannot be edited) — styled like an input, with a lock. */
export function ReadOnly({ children }: { children: ReactNode }) {
  return (
    <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', color: NAVY, fontWeight: 700, borderColor: SOFT }}>
      <span style={{ color: '#94a3b8', display: 'inline-flex' }}><Icon name="lock" size={14} /></span>{children}
    </div>
  );
}

/** A small number tile (e.g. total members / worker representatives). */
export function StatTile({ label, value, sub, tone = NAVY }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div style={{ border: `1px solid ${SOFT}`, borderLeft: `4px solid ${tone}`, borderRadius: 10, padding: '10px 14px', background: '#fff' }}>
      <div style={{ fontSize: 11.5, color: MUTE, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: tone, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: MUTE }}>{sub}</div>}
    </div>
  );
}

/** dd-mm-yyyy date box (typed or from the calendar) — the same control as the Statement and Risk Assessment. */
export function DateField({ value, onChange, label, clearable }: { value: string; onChange: (v: string) => void; label: string; clearable?: boolean }) {
  return (
    <div className="da-date" style={{ display: 'flex', minWidth: 0 }}>
      <DateFieldDMY value={value} onChange={onChange} ariaLabel={label} clearable={clearable} boxStyle={{ ...inputStyle, display: 'flex', alignItems: 'center' }} />
    </div>
  );
}