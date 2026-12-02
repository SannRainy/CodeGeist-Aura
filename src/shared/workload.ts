import type {
  AppSettings,
  EstimationConfig,
  EstimationMode,
} from './types';
import type { JiraIssueRecord, SprintIssuesData } from './jiraTypes';
import {
  calculateUtilizationPercent,
  suggestEqualCapacity,
} from './calculations';

/**
 * Model hasil perhitungan workload — murni, tanpa Forge/React.
 * Lihat docs/REQUIREMENTS.md bagian 5 (Business Rules) dan
 * docs/TASK.md Tahap 3.
 */

export type EstimationSource = 'config' | 'auto';

export interface MemberWorkload {
  accountId: string;
  displayName: string;
  avatarUrl?: string;
  /** Total beban dalam unit mode estimasi aktif. */
  workload: number;
  /** Jumlah issue eligible yang berkontribusi. */
  issueCount: number;
  /** Issue eligible tanpa nilai estimasi pada mode aktif (dihitung 0). */
  issuesMissingEstimate: number;
  /** Issue keys untuk traceability. */
  issueKeys: string[];
  /** Record issue lengkap yang membentuk workload anggota ini (Stage 4 evidence). */
  issues: JiraIssueRecord[];
  /** Kapasitas efektif yang dipakai (configured atau suggested). */
  capacity: number | null;
  /** true jika kapasitas berasal dari input pengguna (KVS). */
  capacityConfigured: boolean;
  /** true jika kapasitas adalah nilai saran pembagian merata. */
  capacityIsSuggested: boolean;
  /**
   * Utilisasi presisi penuh (workload/capacity*100, tidak dibulatkan).
   * Dipakai untuk klasifikasi — pembulatan hanya untuk tampilan.
   */
  utilizationExact: number | null;
  /** Utilisasi dibulatkan 1 desimal untuk tampilan; null jika kapasitas tidak valid. */
  utilizationPercent: number | null;
}

export interface WorkloadReport {
  sprintId: number;
  /** Mode estimasi efektif yang dipakai seluruh laporan. */
  estimationMode: EstimationMode;
  estimationSource: EstimationSource;
  /** Field Story Points yang dipakai (null jika mode bukan points). */
  storyPointsField: { id: string; name: string } | null;
  members: MemberWorkload[];
  /** Issue unfinished tanpa assignee — dipisah dari workload anggota. */
  unassignedIssues: JiraIssueRecord[];
  totals: {
    workload: number;
    memberCount: number;
    eligibleIssueCount: number;
    unassignedCount: number;
  };
  /** false jika data issue parsial (pagination terpotong). */
  complete: boolean;
  stoppedReason?: SprintIssuesData['stoppedReason'];
}

/** Unit tampilan per mode estimasi. */
export const ESTIMATION_UNIT_LABEL: Record<EstimationMode, string> = {
  points: 'story points',
  time: 'jam',
  count: 'isu',
};

/**
 * Issue eligible = unfinished. Status category 'done' atau resolution
 * terisi berarti selesai — bukan workload aktif.
 */
export function isIssueEligible(issue: JiraIssueRecord): boolean {
  if (issue.statusCategory === 'done') return false;
  if (issue.resolution !== null && issue.resolution !== undefined) return false;
  return true;
}

interface ResolvedMode {
  mode: EstimationMode;
  source: EstimationSource;
  spFieldId: string | null;
}

/**
 * Resolusi mode estimasi untuk satu laporan.
 *
 * Prioritas: konfigurasi eksplisit per proyek (settings.estimation[projectId])
 * jika mode-nya didukung data; jika tidak, resolusi otomatis:
 *   points → time → count, dengan syarat minimal data tersedia.
 * Mode 'points'/'time' otomatis hanya dipilih jika minimal satu issue
 * eligible memiliki nilai — mencegah laporan semua-nol yang menyesatkan.
 */
function resolveEstimationMode(
  eligible: JiraIssueRecord[],
  config: EstimationConfig | undefined,
  detectedSpFieldId: string | null,
): ResolvedMode {
  const hasSpValue = eligible.some((i) => i.storyPoints !== null);
  const hasTimeValue = eligible.some((i) => i.originalEstimateSeconds !== null);

  if (config?.mode) {
    const spFieldId =
      config.mode === 'points'
        ? config.storyPointsFieldId ?? detectedSpFieldId
        : null;
    // Konfigurasi eksplisit dihormati; field SP untuk mode points
    // berasal dari override config atau hasil deteksi.
    if (config.mode !== 'points' || spFieldId !== null) {
      return { mode: config.mode, source: 'config', spFieldId };
    }
    // mode 'points' dikonfigurasi tapi tidak ada field sama sekali → auto.
  }

  if (detectedSpFieldId !== null && hasSpValue) {
    return { mode: 'points', source: 'auto', spFieldId: detectedSpFieldId };
  }
  if (hasTimeValue) {
    return { mode: 'time', source: 'auto', spFieldId: null };
  }
  return { mode: 'count', source: 'auto', spFieldId: null };
}

/** Nilai estimasi satu issue dalam unit mode — null jika tidak tersedia. */
export function issueEstimate(
  issue: JiraIssueRecord,
  mode: EstimationMode,
): number | null {
  switch (mode) {
    case 'points':
      return issue.storyPoints;
    case 'time':
      return issue.originalEstimateSeconds === null
        ? null
        : issue.originalEstimateSeconds / 3600;
    case 'count':
      return 1;
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Bangun WorkloadReport dari data sprint (SprintIssuesData).
 * Deterministik: member diurutkan workload desc lalu accountId;
 * tidak ada unit estimasi yang dicampur dalam satu laporan.
 */
export function buildWorkloadReport(
  data: SprintIssuesData,
  settings: AppSettings,
  sprintId: number,
): WorkloadReport {
  const eligible = data.issues.filter(isIssueEligible);

  // Dedup defensif by id — SprintIssuesData sudah dedup, tapi jangan
  // andalkan caller.
  const seen = new Set<string>();
  const uniqueEligible = eligible.filter((i) => {
    if (seen.has(i.id)) return false;
    seen.add(i.id);
    return true;
  });

  const unassignedIssues = uniqueEligible.filter((i) => i.assignee === null);
  const assigned = uniqueEligible.filter((i) => i.assignee !== null);

  // projectId dari issue pertama — sprint praktis selalu satu proyek.
  const projectId = uniqueEligible[0]?.projectId ?? '';
  const estimationConfig = settings.estimation[projectId];
  const detectedSpFieldId = data.storyPointsField?.id ?? null;

  const resolved = resolveEstimationMode(
    uniqueEligible,
    estimationConfig,
    detectedSpFieldId,
  );

  // Kelompokkan per accountId.
  const byMember = new Map<
    string,
    {
      accountId: string;
      displayName: string;
      avatarUrl?: string;
      workload: number;
      issueCount: number;
      issuesMissingEstimate: number;
      issueKeys: string[];
      issues: JiraIssueRecord[];
    }
  >();

  for (const issue of assigned) {
    const assignee = issue.assignee!;
    let entry = byMember.get(assignee.accountId);
    if (!entry) {
      entry = {
        accountId: assignee.accountId,
        displayName: assignee.displayName,
        avatarUrl: assignee.avatarUrl,
        workload: 0,
        issueCount: 0,
        issuesMissingEstimate: 0,
        issueKeys: [],
        issues: [],
      };
      byMember.set(assignee.accountId, entry);
    }
    const value = issueEstimate(issue, resolved.mode);
    if (value === null) {
      entry.issuesMissingEstimate += 1;
    } else {
      entry.workload += value;
    }
    entry.issueCount += 1;
    entry.issueKeys.push(issue.key);
    entry.issues.push(issue);
  }

  const totalWorkload = round1(
    [...byMember.values()].reduce((sum, m) => sum + m.workload, 0),
  );
  const memberCount = byMember.size;

  const capacityMap = settings.capacity[String(sprintId)] ?? {};

  const members: MemberWorkload[] = [...byMember.values()]
    .map((m) => {
      const configured = capacityMap[m.accountId];
      let capacity: number | null;
      let capacityConfigured = false;
      let capacityIsSuggested = false;

      if (configured && Number.isFinite(configured.capacity) && configured.capacity > 0) {
        capacity = configured.capacity;
        capacityConfigured = true;
        capacityIsSuggested = configured.isSuggested;
      } else {
        // Kapasitas belum dikonfigurasi → saran pembagian merata.
        // Satuan suggested = unit workload (kompatibel), ditandai jelas.
        capacity = suggestEqualCapacity(totalWorkload, memberCount);
        capacityIsSuggested = true;
      }

      // Presisi penuh dari workload mentah — klasifikasi Stage 4
      // tidak boleh bergantung pada nilai yang sudah dibulatkan.
      const utilizationExact = calculateUtilizationPercent(
        m.workload,
        capacity,
      );

      return {
        accountId: m.accountId,
        displayName: m.displayName,
        avatarUrl: m.avatarUrl,
        workload: round1(m.workload),
        issueCount: m.issueCount,
        issuesMissingEstimate: m.issuesMissingEstimate,
        issueKeys: m.issueKeys,
        issues: m.issues,
        capacity,
        capacityConfigured,
        capacityIsSuggested,
        utilizationExact,
        utilizationPercent:
          utilizationExact === null ? null : round1(utilizationExact),
      };
    })
    .sort(
      (a, b) =>
        b.workload - a.workload ||
        a.accountId.localeCompare(b.accountId),
    );

  return {
    sprintId,
    estimationMode: resolved.mode,
    estimationSource: resolved.source,
    storyPointsField:
      resolved.mode === 'points' && resolved.spFieldId
        ? { id: resolved.spFieldId, name: data.storyPointsField?.name ?? resolved.spFieldId }
        : null,
    members,
    unassignedIssues,
    totals: {
      workload: totalWorkload,
      memberCount,
      eligibleIssueCount: uniqueEligible.length - unassignedIssues.length,
      unassignedCount: unassignedIssues.length,
    },
    complete: data.complete,
    stoppedReason: data.stoppedReason,
  };
}
