import { calculateUtilizationPercent } from './calculations';
import type { IssueEvidence, MemberAnalysis, SprintAnalysis } from './analysis';
import { ESTIMATION_UNIT_LABEL } from './workload';

/**
 * Rekomendasi redistribusi workload Stage 5 — deterministik, murni,
 * tanpa Forge/React (docs/TASK.md Tahap 5, FINAL v4).
 *
 * Aturan utama:
 * - Sumber: hanya anggota classification 'overloaded' + issue unassigned.
 * - Urutan kandidat = urutan hasil: unassigned dulu, lalu issue overloaded;
 *   dalam tiap grup estimateValue desc → issueKey asc. Tidak ada sort kedua.
 * - Simulasi berurutan: setiap rekomendasi diterima mengubah projected
 *   workload sumber DAN tujuan; kandidat berikutnya melihat state terbaru.
 * - Berhenti setelah maxRecommendations rekomendasi berhasil (default 5).
 * - Sumber yang proyeksi utilisasinya < overloadPercent → skipped
 *   'sumber-tidak-lagi-overload'.
 * - Penerima: kapasitas valid, bukan diri sendiri, dan utilisasi proyeksi
 *   setelah pemindahan tetap < overloadPercent. Kapasitas saran boleh
 *   menjadi penerima tetapi selalu ditandai.
 */

export type SkippedReason =
  | 'tanpa-estimasi'
  | 'sumber-tidak-lagi-overload'
  | 'tidak-ada-penerima-kapasitas';

export const SKIPPED_REASON_LABEL: Record<SkippedReason, string> = {
  'tanpa-estimasi': 'Estimasi tidak tersedia atau nol',
  'sumber-tidak-lagi-overload': 'Sumber sudah tidak overload setelah rekomendasi sebelumnya',
  'tidak-ada-penerima-kapasitas': 'Tidak ada anggota dengan sisa kapasitas yang memenuhi syarat',
};

export interface RedistributionRecommendation {
  issueKey: string;
  summary: string;
  browseUrl?: string;
  estimateValue: number;
  estimateUnit: string;
  /** null untuk issue unassigned (rekomendasi penempatan). */
  fromMember: { accountId: string; displayName: string } | null;
  toMember: { accountId: string; displayName: string };
  reason: string;
  /** Utilisasi proyeksi sumber sebelum/sesudah; null untuk unassigned. */
  sourceUtilizationBefore: number | null;
  sourceUtilizationAfter: number | null;
  recipientUtilizationBefore: number;
  recipientUtilizationAfter: number;
  recipientCapacityIsSuggested: boolean;
  /** true jika sumber atau tujuan memakai kapasitas saran. */
  involvesSuggestedCapacity: boolean;
}

export interface RecommendationReport {
  /** Urutan rekomendasi = urutan penerimaan simulasi (bukan di-sort ulang). */
  recommendations: RedistributionRecommendation[];
  skipped: { issueKey: string; reason: SkippedReason }[];
  /** true jika analysis.complete === false — rekomendasi dari data parsial. */
  partialData: boolean;
  maxRecommendations: number;
  estimationUnit: string;
}

export interface RecommendationOptions {
  maxRecommendations?: number;
}

const DEFAULT_MAX_RECOMMENDATIONS = 5;

interface Candidate {
  issue: IssueEvidence;
  from: MemberAnalysis | null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function estimateSortValue(issue: IssueEvidence): number {
  // null/non-finite diperlakukan terendah agar issue valid didahulukan;
  // urutan akhir tetap deterministik via issueKey asc.
  const v = issue.estimateValue;
  return v === null || !Number.isFinite(v) ? Number.NEGATIVE_INFINITY : v;
}

function compareCandidates(a: Candidate, b: Candidate): number {
  const diff = estimateSortValue(b.issue) - estimateSortValue(a.issue);
  if (diff !== 0) return diff;
  return a.issue.key.localeCompare(b.issue.key);
}

function sanitizeMax(value: number | undefined): number {
  if (value === undefined) return DEFAULT_MAX_RECOMMENDATIONS;
  if (!Number.isFinite(value) || value < 0) return DEFAULT_MAX_RECOMMENDATIONS;
  return Math.floor(value);
}

function formatPercent(value: number): string {
  return `${round1(value)}%`;
}

function buildReason(
  issue: IssueEvidence,
  from: MemberAnalysis | null,
  to: MemberAnalysis,
  sourceBefore: number | null,
  sourceAfter: number | null,
  toBefore: number,
  toAfter: number,
): string {
  const estimate = `${issue.estimateValue} ${issue.estimateUnit}`;
  const recipientPart =
    `${to.displayName} (${formatPercent(toBefore)} → ${formatPercent(toAfter)})` +
    (to.capacityIsSuggested ? ' · kapasitas saran' : '');
  if (from === null) {
    return (
      `Tetapkan ${issue.key} (${estimate}) ke ${recipientPart}` +
      ' — issue belum memiliki assignee.'
    );
  }
  const sourcePart =
    `${from.displayName} (${formatPercent(sourceBefore ?? 0)} → ${formatPercent(sourceAfter ?? 0)})` +
    (from.capacityIsSuggested ? ' · kapasitas saran' : '');
  return `Pindahkan ${issue.key} (${estimate}) dari ${sourcePart} ke ${recipientPart}.`;
}

/**
 * Bangun rekomendasi redistribusi dari SprintAnalysis Stage 4.
 * Murni & deterministik: tidak ada Date/random/API; input tidak dimutasi.
 */
export function buildRecommendations(
  analysis: SprintAnalysis,
  options?: RecommendationOptions,
): RecommendationReport {
  const maxRecommendations = sanitizeMax(options?.maxRecommendations);
  const overloadPercent = analysis.thresholdsUsed.overloadPercent;
  const estimationUnit = ESTIMATION_UNIT_LABEL[analysis.estimationMode];

  // State simulasi — projected workload per accountId.
  const projWorkload = new Map<string, number>();
  const memberById = new Map<string, MemberAnalysis>();
  for (const m of analysis.members) {
    projWorkload.set(m.accountId, m.workload);
    memberById.set(m.accountId, m);
  }

  const projUtilization = (accountId: string): number | null => {
    const member = memberById.get(accountId);
    if (!member || member.capacity === null) return null;
    const workload = projWorkload.get(accountId) ?? member.workload;
    return calculateUtilizationPercent(workload, member.capacity);
  };

  // Kandidat grup A: unassigned. Grup B: evidence anggota overloaded.
  const unassignedCandidates: Candidate[] = analysis.unassignedIssues.map(
    (issue) => ({ issue, from: null }),
  );
  const overloadedCandidates: Candidate[] = analysis.members
    .filter((m) => m.classification === 'overloaded')
    .flatMap((m) => m.evidence.map((issue) => ({ issue, from: m })));

  const candidates = [
    ...unassignedCandidates.sort(compareCandidates),
    ...overloadedCandidates.sort(compareCandidates),
  ];

  const recommendations: RedistributionRecommendation[] = [];
  const skipped: { issueKey: string; reason: SkippedReason }[] = [];

  for (const cand of candidates) {
    if (recommendations.length >= maxRecommendations) break;
    const { issue, from } = cand;

    // Issue tanpa estimasi valid tidak memiliki dampak terukur.
    // Number.isFinite menolak NaN/±Infinity secara eksplisit agar nilai
    // non-finite tidak pernah masuk ke simulasi workload proyeksi.
    if (
      issue.estimateValue === null ||
      !Number.isFinite(issue.estimateValue) ||
      issue.estimateValue <= 0
    ) {
      skipped.push({ issueKey: issue.key, reason: 'tanpa-estimasi' });
      continue;
    }
    const value = issue.estimateValue;

    // Validasi sumber: proyeksi utilisasi saat ini harus masih overloaded.
    if (from !== null) {
      const sourceUtil = projUtilization(from.accountId);
      if (sourceUtil === null || sourceUtil < overloadPercent) {
        skipped.push({ issueKey: issue.key, reason: 'sumber-tidak-lagi-overload' });
        continue;
      }
    }

    // Pilih penerima: utilisasi proyeksi setelah pemindahan terendah,
    // tetap di bawah ambang overload; bukan anggota sumber itu sendiri.
    let best: MemberAnalysis | null = null;
    let bestUtilAfter = Number.POSITIVE_INFINITY;
    for (const m of analysis.members) {
      if (from !== null && m.accountId === from.accountId) continue;
      if (m.capacity === null || m.capacity <= 0) continue;
      const projected = (projWorkload.get(m.accountId) ?? m.workload) + value;
      const utilAfter = calculateUtilizationPercent(projected, m.capacity);
      if (utilAfter === null || utilAfter >= overloadPercent) continue;
      if (
        utilAfter < bestUtilAfter ||
        (utilAfter === bestUtilAfter && best !== null &&
          m.accountId.localeCompare(best.accountId) < 0)
      ) {
        best = m;
        bestUtilAfter = utilAfter;
      }
    }

    if (best === null) {
      skipped.push({ issueKey: issue.key, reason: 'tidak-ada-penerima-kapasitas' });
      continue;
    }

    // Rekam before/after pada state simulasi saat rekomendasi diterima.
    const sourceBefore = from === null ? null : projUtilization(from.accountId);
    const recipientBefore = projUtilization(best.accountId);

    projWorkload.set(
      best.accountId,
      (projWorkload.get(best.accountId) ?? best.workload) + value,
    );
    if (from !== null) {
      projWorkload.set(
        from.accountId,
        Math.max(0, (projWorkload.get(from.accountId) ?? from.workload) - value),
      );
    }

    const sourceAfter = from === null ? null : projUtilization(from.accountId);
    const recipientAfter = projUtilization(best.accountId);

    const involvesSuggested =
      best.capacityIsSuggested || (from?.capacityIsSuggested ?? false);

    recommendations.push({
      issueKey: issue.key,
      summary: issue.summary,
      browseUrl: issue.browseUrl,
      estimateValue: value,
      estimateUnit: issue.estimateUnit,
      fromMember:
        from === null
          ? null
          : { accountId: from.accountId, displayName: from.displayName },
      toMember: { accountId: best.accountId, displayName: best.displayName },
      reason: buildReason(
        issue,
        from,
        best,
        sourceBefore,
        sourceAfter,
        recipientBefore ?? 0,
        recipientAfter ?? 0,
      ),
      sourceUtilizationBefore: sourceBefore === null ? null : round1(sourceBefore),
      sourceUtilizationAfter: sourceAfter === null ? null : round1(sourceAfter),
      recipientUtilizationBefore: round1(recipientBefore ?? 0),
      recipientUtilizationAfter: round1(recipientAfter ?? 0),
      recipientCapacityIsSuggested: best.capacityIsSuggested,
      involvesSuggestedCapacity: involvesSuggested,
    });
  }

  return {
    recommendations,
    skipped,
    partialData: !analysis.complete,
    maxRecommendations,
    estimationUnit,
  };
}
