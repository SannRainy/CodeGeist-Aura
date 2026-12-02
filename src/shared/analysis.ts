import {
  classifyUtilization,
  DEFAULT_CLASSIFICATION_THRESHOLDS,
  type ClassificationThresholds,
  type WorkloadClassification,
} from './calculations';
import type { JiraIssueRecord } from './jiraTypes';
import type { EstimationMode } from './types';
import {
  ESTIMATION_UNIT_LABEL,
  issueEstimate,
  type MemberWorkload,
  type WorkloadReport,
} from './workload';

/**
 * Analisis workload Stage 4: klasifikasi utilisasi, evidence issue-level,
 * dan detail issue belum ditugaskan. Murni dan deterministik — tanpa
 * Forge/React agar dapat diuji unit (lihat docs/TASK.md Tahap 4).
 */

/** Klasifikasi anggota termasuk kondisi "tidak diketahui". */
export type MemberClassification = WorkloadClassification | 'unknown';

export const CLASSIFICATION_LABEL: Record<MemberClassification, string> = {
  'on-track': 'On-track',
  watch: 'Watch',
  overloaded: 'Overloaded',
  unknown: 'Unknown',
};

export interface IssueEvidence {
  key: string;
  summary: string;
  status: string;
  statusCategory?: string;
  priority?: string;
  issueType: string;
  /** null jika issue belum ditugaskan. */
  assigneeName: string | null;
  /** Nilai estimasi dalam unit mode aktif; null jika tidak tersedia. */
  estimateValue: number | null;
  /** Satuan estimasi, mis. "story points" / "jam" / "isu". */
  estimateUnit: string;
  /** URL browse Jira tervalidasi; undefined jika tidak tersedia. */
  browseUrl?: string;
}

export interface MemberAnalysis extends MemberWorkload {
  classification: MemberClassification;
  /** true jika klasifikasi dihitung dari kapasitas saran (bukan manual). */
  classificationIsSuggested: boolean;
  evidence: IssueEvidence[];
}

export interface SprintAnalysis {
  sprintId: number;
  estimationMode: EstimationMode;
  estimationSource: WorkloadReport['estimationSource'];
  storyPointsField: WorkloadReport['storyPointsField'];
  /** Threshold yang benar-benar dipakai setelah validasi. */
  thresholdsUsed: ClassificationThresholds;
  members: MemberAnalysis[];
  unassignedIssues: IssueEvidence[];
  totals: WorkloadReport['totals'];
  /** Jumlah anggota per klasifikasi — ringkasan untuk UI. */
  classificationCounts: Record<MemberClassification, number>;
  /** Jumlah anggota overloaded. */
  overloadedCount: number;
  complete: boolean;
  stoppedReason?: WorkloadReport['stoppedReason'];
}

/**
 * Sanitasi threshold dari settings. Nilai invalid (non-finite, negatif,
 * atau overload <= watch) fallback ke default agar klasifikasi tidak
 * menghasilkan hasil yang keliru.
 */
export function sanitizeThresholds(
  thresholds: Partial<ClassificationThresholds> | undefined | null,
): ClassificationThresholds {
  const watch = thresholds?.watchPercent;
  const overload = thresholds?.overloadPercent;
  if (
    typeof watch === 'number' &&
    typeof overload === 'number' &&
    Number.isFinite(watch) &&
    Number.isFinite(overload) &&
    watch >= 0 &&
    overload > watch
  ) {
    return { watchPercent: watch, overloadPercent: overload };
  }
  return { ...DEFAULT_CLASSIFICATION_THRESHOLDS };
}

/**
 * Klasifikasi utilisasi anggota. null → 'unknown' (bukan 'on-track')
 * karena kapasitas tidak valid — sesuai keputusan owner Stage 4.
 */
export function classifyMember(
  utilizationPercent: number | null,
  thresholds: ClassificationThresholds,
): MemberClassification {
  if (utilizationPercent === null) return 'unknown';
  return classifyUtilization(utilizationPercent, thresholds);
}

function toEvidence(
  issue: JiraIssueRecord,
  mode: EstimationMode,
): IssueEvidence {
  const value = issueEstimate(issue, mode);
  return {
    key: issue.key,
    summary: issue.summary,
    status: issue.status,
    statusCategory: issue.statusCategory,
    priority: issue.priority,
    issueType: issue.issueType,
    assigneeName: issue.assignee?.displayName ?? null,
    estimateValue: value === null ? null : Math.round(value * 10) / 10,
    estimateUnit: ESTIMATION_UNIT_LABEL[mode],
    browseUrl: issue.browseUrl,
  };
}

/**
 * Bangun SprintAnalysis dari WorkloadReport Stage 3.
 * Deterministik: evidence mengikuti urutan issue report; unassigned
 * diurutkan by key; tidak ada fetch/API di dalam fungsi ini.
 */
export function buildSprintAnalysis(
  report: WorkloadReport,
  thresholds?: Partial<ClassificationThresholds> | null,
): SprintAnalysis {
  const thresholdsUsed = sanitizeThresholds(thresholds);

  const members: MemberAnalysis[] = report.members.map((m) => {
    // Klasifikasi memakai utilisasi presisi penuh, bukan nilai
    // yang sudah dibulatkan untuk tampilan.
    const classification = classifyMember(m.utilizationExact, thresholdsUsed);
    return {
      ...m,
      classification,
      // Kapasitas suggested → klasifikasi tetap dihitung tetapi ditandai
      // agar tidak disajikan sebagai overload aktual yang terkonfirmasi.
      classificationIsSuggested: m.capacityIsSuggested,
      evidence: m.issues.map((issue) => toEvidence(issue, report.estimationMode)),
    };
  });

  const unassignedIssues = [...report.unassignedIssues]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((issue) => toEvidence(issue, report.estimationMode));

  const classificationCounts: Record<MemberClassification, number> = {
    'on-track': 0,
    watch: 0,
    overloaded: 0,
    unknown: 0,
  };
  for (const m of members) classificationCounts[m.classification] += 1;

  return {
    sprintId: report.sprintId,
    estimationMode: report.estimationMode,
    estimationSource: report.estimationSource,
    storyPointsField: report.storyPointsField,
    thresholdsUsed,
    members,
    unassignedIssues,
    totals: report.totals,
    classificationCounts,
    overloadedCount: classificationCounts.overloaded,
    complete: report.complete,
    stoppedReason: report.stoppedReason,
  };
}
