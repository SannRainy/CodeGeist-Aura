import type { MemberAnalysis, SprintAnalysis } from './analysis';
import type { EstimationMode } from './types';
import type { RedistributionRecommendation } from './recommendations';
import { calculateUtilizationPercent, classifyUtilization } from './calculations';

export function sprintRisk(analysis: SprintAnalysis, projection?: {
  utilization: ReadonlyMap<string, number | null>;
  assignedKeys: ReadonlySet<string>;
}) {
  const { members, unassignedIssues, thresholdsUsed } = analysis;
  const unassigned = unassignedIssues.filter(issue => !projection?.assignedKeys.has(issue.key));
  const missing = unassignedIssues.filter(issue => issue.estimateValue === null);
  const overloaded = [];
  const unknown = [];
  const suggested = [];
  let capacity = 0;
  for (const member of members) {
    const { accountId, displayName, capacityIsSuggested } = member;
    for (const issue of member.evidence) {
      if (issue.estimateValue === null) missing.push(issue);
    }
    const value = projection ? projection.utilization.get(accountId) : member.utilizationExact;
    if (member.capacity === null || !Number.isFinite(member.capacity) || member.capacity <= 0 ||
        value == null || !Number.isFinite(value)) {
      unknown.push(displayName);
      continue;
    }
    capacity += member.capacity;
    if (capacityIsSuggested) suggested.push(displayName);
    if (value >= thresholdsUsed.overloadPercent) {
      overloaded.push({ accountId, displayName, value, capacityIsSuggested });
    }
  }

  // Moving work changes ownership, never the total demand of the sprint.
  const demand = analysis.totals.workload + unassignedIssues.reduce(
    (sum, issue) => sum + (issue.estimateValue ?? 0), 0,
  );
  const teamCapacity = members.length && !unknown.length ? capacity : null;
  const exceedsCapacity = teamCapacity !== null && demand - teamCapacity > 1e-9;
  const hasOverload = overloaded.some(m => !m.capacityIsSuggested);
  const level = hasOverload || (exceedsCapacity && !suggested.length) ? 'high'
    : unassigned.length || missing.length || suggested.length ? 'review'
    : !analysis.complete || teamCapacity === null ? 'unknown' : 'clear';
  return { level, overloaded, unassigned, missing, suggested, unknown, demand, teamCapacity, exceedsCapacity } as const;
}

// Mean absolute deviation in percentage points, not a measure of sprint health.
export function teamBalanceScore(values: readonly (number | null)[]): number | null {
  if (values.length < 2) return null;
  let sum = 0;
  for (const value of values) {
    if (value === null || !Number.isFinite(value) || value < 0) return null;
    sum += value;
  }
  if (!Number.isFinite(sum)) return null;
  const mean = sum / values.length;
  const deviation = values.reduce<number>((total, value) => total + Math.abs(value! - mean), 0);
  return Math.round(Math.max(0, 100 - deviation / values.length) * 10) / 10;
}

// Recommendation percentages include earlier steps, which may be deselected.
export function simulateMoves(analysis: SprintAnalysis, steps: RedistributionRecommendation[]) {
  const workloads = new Map(analysis.members.map(m => [m.accountId, m.workload]));
  const assignedKeys = new Set<string>();
  const changed = new Set<string>();
  let unassignedCount = analysis.totals.unassignedCount;
  for (const step of steps) {
    const { fromMember, toMember, estimateValue } = step;
    changed.add(toMember.accountId);
    if (fromMember) {
      const source = fromMember.accountId;
      changed.add(source);
      workloads.set(source, Math.max(0, workloads.get(source)! - estimateValue));
    } else {
      assignedKeys.add(step.issueKey);
      unassignedCount--;
    }
    workloads.set(toMember.accountId, workloads.get(toMember.accountId)! + estimateValue);
  }

  const utilization = new Map<string, number | null>();
  let overloadedCount = 0;
  for (const { accountId, capacity, utilizationExact } of analysis.members) {
    const value = !changed.has(accountId) ? utilizationExact
      : capacity === null ? null : calculateUtilizationPercent(workloads.get(accountId)!, capacity);
    utilization.set(accountId, value);
    if (classifyUtilization(value, analysis.thresholdsUsed) === 'overloaded') overloadedCount++;
  }
  return { utilization, overloadedCount, unassignedCount, assignedKeys };
}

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
