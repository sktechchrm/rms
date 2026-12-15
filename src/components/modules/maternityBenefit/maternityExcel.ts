// ─────────────────────────────────────────────────────────────────────────────
// maternityExcel.ts — Excel export for the Maternity Benefit module (same look as the Final Settlement / Employee files:
// English headers, navy header row, frozen header, thin lines, number formats; needs `npm i exceljs`).
//   exportMaternityList : the filtered Statement, one row per record + a totals row.
//   exportMaternityBill : one record's bill — every earning line with its basis.
// Path: src/components/modules/maternityBenefit/maternityExcel.ts
// ─────────────────────────────────────────────────────────────────────────────

import type { MaternityFormData } from './MaternityBenefitTypes';
import type { MaternityRow, MaternityCalc, InstView } from './maternityModel';
import { formatDMY, STATUS_STYLE } from './maternityModel';
import { newWorkbook, download, styleHeaderRow, thin, SOFT, NAVY, GREEN, MONEY } from '../finalSettlement/excelKit';

const round2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;
const dateOrDash = (iso?: string): string => (iso ? formatDMY(iso) : '—');

/** One installment as three columns: time limit, status (paid / due) and amount. */
const instStatus = (v: InstView, eligible: boolean): string => (!eligible ? '—' : v.paid ? 'পরিশোধিত' : 'বকেয়া');
const instDate = (v: InstView, eligible: boolean): string => (!eligible ? '—' : v.paid ? dateOrDash(v.paidDate) : dateOrDash(v.due));
const instAmount = (v: InstView, eligible: boolean): number => (eligible ? v.amount : 0);

/** One Statement column: header, width, how to read it from a row, and whether the totals row sums it. */
interface ListCol { head: string; width: number; value: (r: MaternityRow, i: number) => string | number; sum?: boolean; money?: boolean }

// The order here IS the column order of the sheet; headers, widths, rows and the totals row all come from this one list.
const LIST_COLS: ListCol[] = [
  { head: 'SL',                        width: 5,  value: (_r, i) => i + 1 },
  { head: 'Card No',                   width: 10, value: r => r.cardNo },
  { head: 'Name',                      width: 24, value: r => r.name },
  { head: 'Designation',               width: 18, value: r => r.designation },
  { head: 'Section',                   width: 16, value: r => r.section },
  { head: 'Alive Children',           width: 10, value: r => r.aliveChildren },
  { head: 'Eligibility',               width: 14, value: r => r.eligibility },
  { head: 'Notice Date',               width: 13, value: r => dateOrDash(r.notice) },
  { head: 'Expected Delivery',         width: 15, value: r => dateOrDash(r.delivery) },
  { head: 'Leave Start',               width: 13, value: r => dateOrDash(r.leaveStart) },
  { head: 'Leave End',                 width: 13, value: r => dateOrDash(r.leaveEnd) },
  { head: 'Service',                   width: 20, value: r => r.service },
  { head: 'Monthly Wage',              width: 13, value: r => r.wage, money: true },
  { head: 'Daily Wage',                width: 11, value: r => round2(r.daily), money: true },
  { head: '1st Installment Status',    width: 16, value: r => instStatus(r.first, r.eligible) },
  { head: '1st Inst. Paid / Due Date', width: 18, value: r => instDate(r.first, r.eligible) },
  { head: '1st Inst. Amount',          width: 14, value: r => instAmount(r.first, r.eligible), sum: true },
  { head: '2nd Installment Status',    width: 16, value: r => instStatus(r.second, r.eligible) },
  { head: '2nd Inst. Paid / Due Date', width: 18, value: r => instDate(r.second, r.eligible) },
  { head: '2nd Inst. Amount',          width: 14, value: r => instAmount(r.second, r.eligible), sum: true },
  { head: 'Total Paid',                width: 14, value: r => r.totalPaid, sum: true },
  { head: 'Pending Amount',            width: 14, value: r => r.pendingAmount, sum: true },
  { head: 'Payment Status',            width: 16, value: r => STATUS_STYLE[r.status].label },
];

/** The filtered Statement: one row per record + a totals row. */
export async function exportMaternityList(rows: MaternityRow[], filename: string): Promise<void> {
  const wb = await newWorkbook();
  const ws = wb.addWorksheet('Maternity Benefit', { views: [{ state: 'frozen', xSplit: 3, ySplit: 1 }] });
  LIST_COLS.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });
  styleHeaderRow(ws.addRow(LIST_COLS.map(c => c.head)));
  rows.forEach((r, i) => {
    const row = ws.addRow(LIST_COLS.map(c => c.value(r, i)));
    row.eachCell({ includeEmpty: true }, (cell, n) => {
      const c = LIST_COLS[n - 1];
      cell.border = { bottom: thin, right: thin };
      cell.alignment = { vertical: 'middle', horizontal: typeof cell.value === 'number' ? 'right' : 'left' };
      if (c && (c.sum || c.money)) cell.numFmt = MONEY;
    });
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, rows.length + 1), column: LIST_COLS.length } };

  ws.addRow([]);
  const totals = ws.addRow(LIST_COLS.map(c =>
    c.head === 'Name' ? 'Total'
    : c.sum ? round2(rows.reduce((s, r, i) => s + (Number(c.value(r, i)) || 0), 0))
    : ''));
  totals.eachCell({ includeEmpty: true }, (cell, n) => {
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
    cell.border = { top: { style: 'medium', color: { argb: NAVY } } };
    if (LIST_COLS[n - 1]?.sum) { cell.numFmt = MONEY; cell.alignment = { horizontal: 'right' }; }
  });
  await download(wb, filename);
}

/** One record's bill: the selected installment's earning lines with their basis. */
export async function exportMaternityBill(f: MaternityFormData, c: MaternityCalc, filename: string): Promise<void> {
  const inst = f.activeInstallmentType;
  const earn: [string, string, number][] = [
    [`Maternity benefit${inst ? ` (${inst})` : ''}`, `${c.benefitDays} days × ${c.dailyStr}`, c.eligible ? c.benefit : 0],
    ['Current month wage', '', c.salary],
    ['Payable earned leave', '', c.payableEL],
    ['Others', '', c.others],
  ];
  const info: [string, string | number][] = [
    ['Employee', f.employeeName], ['Card No', f.cardNo], ['Designation', f.designation], ['Section', f.section],
    ['Alive children', f.aliveChildren || '0'],
    ['Joining date', formatDMY(f.joiningDate)], ['Notice date', dateOrDash(f.maternityLeavenoticedDate)],
    ['Expected delivery', formatDMY(f.possibleDeliveryDate)], ['Leave', `${dateOrDash(c.leaveStart)} → ${dateOrDash(c.leaveEnd)}`],
    ['Service', `${c.years} y ${c.months} m ${c.days} d`], ['Eligibility', c.eligibility || '—'],
    ['Monthly wage', Number(f.totalMonthlyWage) || 0], ['Daily wage (÷ 26)', c.daily],
    ['Installment', inst || '—'],
    ['1st installment due', dateOrDash(c.firstDue)], ['2nd installment due', dateOrDash(c.secondDue)],
  ];

  const wb = await newWorkbook();
  const ws = wb.addWorksheet('Maternity Bill');
  [52, 34, 16].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const [k, v] of info) {
    const row = ws.addRow([k, v]);
    row.getCell(1).font = { bold: true };
    row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
    row.getCell(2).alignment = { horizontal: 'left' };
    if (typeof v === 'number') row.getCell(2).numFmt = MONEY;
    row.eachCell(cell => { cell.border = { bottom: thin }; });
  }
  ws.addRow([]);

  const head = ws.addRow(['EARNINGS', 'Basis', 'Amount (Tk)']);
  styleHeaderRow(head, NAVY, 22);
  head.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };
  for (const e of earn.filter(x => x[2] > 0)) {
    const row = ws.addRow([e[0], e[1], round2(e[2])]);
    row.getCell(3).numFmt = MONEY;
    row.eachCell(cell => { cell.border = { bottom: thin }; });
  }
  const total = ws.addRow(['TOTAL PAYABLE', '', round2(c.total)]);
  total.height = 24;
  total.eachCell({ includeEmpty: true }, cell => {
    cell.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
    cell.alignment = { vertical: 'middle' };
  });
  total.getCell(3).numFmt = MONEY;
  await download(wb, filename);
}