import type { MemberAnalysis, SprintAnalysis } from './analysis';
import type { EstimationMode } from './types';

/**
 * Agregasi Dashboard Stage 6b. Pure function — tanpa fetch, tanpa KVS,
 * tanpa waktu sistem. Sumber tunggal adalah SprintAnalysis Stage 4
 * sehingga angka dashboard identik dengan Analisis Sprint.
 */

export interface DashboardKpis {
  /** Total workload sprint dalam unit mode estimasi aktif. */
  totalWorkload: number;
  /** Jumlah anggota overloaded — dari klasifikasi SprintAnalysis. */
  overloadedCount: number;
  /** Jumlah issue unfinished tanpa assignee — dari sumber analisis. */
  unassignedCount: number;
  /**
   * Rata-rata utilisationExact anggota dengan kapasitas valid.
   * null jika tidak ada anggota yang memenuhi syarat — bukan 0.
   */
  averageUtilization: number | null;
  /** Jumlah anggota yang menjadi dasar averageUtilization. */
  averageUtilizationMemberCount: number;
}

export interface DashboardMemberCard {
  accountId: string;
  displayName: string;
  issueCount: number;
  issuesMissingEstimate: number;
  workload: number;
  capacity: number | null;
  capacityConfigured: boolean;
  capacityIsSuggested: boolean;
  /** Utilisasi presisi penuh; null jika kapasitas tidak valid. */
  utilizationExact: number | null;
  /** Utilisasi pembulatan 1 desimal untuk tampilan. */
  utilizationPercent: number | null;
  classification: MemberAnalysis['classification'];
  classificationIsSuggested: boolean;
}

export interface DashboardSummary {
  sprintId: number;
  estimationMode: EstimationMode;
  estimationSource: SprintAnalysis['estimationSource'];
  memberCount: number;
  complete: boolean;
  stoppedReason?: SprintAnalysis['stoppedReason'];
  kpis: DashboardKpis;
  members: DashboardMemberCard[];
}

/**
 * Bangun ringkasan dashboard dari SprintAnalysis.
 * Tidak ada perhitungan ulang klasifikasi maupun workload — hanya
 * agregasi field yang sudah dihasilkan Stage 3–4.
 */
export function buildDashboardSummary(
  analysis: SprintAnalysis,
): DashboardSummary {
  const cards: DashboardMemberCard[] = analysis.members.map((m) => ({
    accountId: m.accountId,
    displayName: m.displayName,
    issueCount: m.issueCount,
    issuesMissingEstimate: m.issuesMissingEstimate,
    workload: m.workload,
    capacity: m.capacity,
    capacityConfigured: m.capacityConfigured,
    capacityIsSuggested: m.capacityIsSuggested,
    utilizationExact: m.utilizationExact,
    utilizationPercent: m.utilizationPercent,
    classification: m.classification,
    classificationIsSuggested: m.classificationIsSuggested,
  }));

  // Average hanya dari anggota dengan utilisationExact !== null —
  // kapasitas nol/tidak valid sudah direpresentasikan null oleh Stage 3.
  let utilSum = 0;
  let utilCount = 0;
  for (const m of analysis.members) {
    if (m.utilizationExact !== null && Number.isFinite(m.utilizationExact)) {
      utilSum += m.utilizationExact;
      utilCount += 1;
    }
  }

  return {
    sprintId: analysis.sprintId,
    estimationMode: analysis.estimationMode,
    estimationSource: analysis.estimationSource,
    memberCount: analysis.totals.memberCount,
    complete: analysis.complete,
    stoppedReason: analysis.stoppedReason,
    kpis: {
      totalWorkload: analysis.totals.workload,
      overloadedCount: analysis.overloadedCount,
      unassignedCount: analysis.totals.unassignedCount,
      averageUtilization: utilCount > 0 ? utilSum / utilCount : null,
      averageUtilizationMemberCount: utilCount,
    },
    members: cards,
  };
}
