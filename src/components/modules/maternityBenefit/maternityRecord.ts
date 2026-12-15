// ─────────────────────────────────────────────────────────────────────────────
// maternityRecord.ts — the saved sheet row of a maternity record. ONE builder used by the form's Save and by the Excel import,
// so a record saved either way is identical in shape.
// Path: src/components/modules/maternityBenefit/maternityRecord.ts
// ─────────────────────────────────────────────────────────────────────────────

import type { AuthorizationState } from '../../common/AuthorizationBlock';
import type { MaternityFormData, MaternityInstallment } from './MaternityBenefitTypes';
import type { MaternityCalc } from './maternityModel';

export function buildMaternityRecord(
  data: MaternityFormData, resolved: MaternityFormData, calc: MaternityCalc,
  auth: Pick<AuthorizationState, 'preparedBy' | 'preparedByDesignation'>,
  installments?: MaternityInstallment[],
) {
  return {
    employeeName: data.employeeName.trim(), cardNo: data.cardNo, designation: data.designation, department: data.section,
    joiningDate: data.joiningDate, deliveryDate: data.possibleDeliveryDate,
    leaveStartDate: resolved.maternityLeaveStartDate, leaveEndDate: resolved.maternityLeaveEndDate,
    maternitySymptomDate: data.maternitySymptomDate, maternityLeavenoticedDate: data.maternityLeavenoticedDate ?? '',
    aliveChildren: data.aliveChildren,
    serviceYears: resolved.serviceYears, serviceMonths: resolved.serviceMonths, serviceDays: resolved.serviceDays,
    eligibilityStatus: resolved.eligibilityStatus,
    monthlyWage: data.totalMonthlyWage, dailyGross: resolved.dailyGross, benifitDays: resolved.benifitDays, benefitAmount: resolved.benefitAmount,
    latestMonth: data.latestMonth, latestYear: data.latestYear,
    installmentsJson: JSON.stringify(installments ?? data.installments), activeInstallmentType: data.activeInstallmentType,
    totalPayable: calc.total.toFixed(2), formDate: data.formDate,
    preparedBy: auth.preparedBy, preparedByDesignation: auth.preparedByDesignation,
  };
}