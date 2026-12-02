/**
 * Tipe data Jira yang dibagikan antara service backend (src/services/),
 * resolver (src/index.ts), dan frontend Custom UI.
 * Semua field opsional berarti "tidak tersedia dari Jira" — jangan
 * mengubahnya menjadi nol secara diam-diam (lihat AGENT.md).
 */

export interface JiraProject {
  id: string;
  key: string;
  name: string;
  projectTypeKey?: string;
}

export interface JiraBoard {
  id: number;
  name: string;
  type: string;
}

export type SprintState = 'future' | 'active' | 'closed';

export interface JiraSprint {
  id: number;
  name: string;
  state: SprintState;
  startDate?: string;
  endDate?: string;
  completeDate?: string;
  originBoardId?: number;
}

export interface JiraAssignee {
  accountId: string;
  displayName: string;
  avatarUrl?: string;
  active?: boolean;
}

export interface JiraIssueRecord {
  id: string;
  key: string;
  summary: string;
  status: string;
  /** Kategori status Jira: new | indeterminate | done. */
  statusCategory?: string;
  priority?: string;
  assignee: JiraAssignee | null;
  projectId: string;
  projectKey: string;
  issueType: string;
  /** null = belum resolved; string = nama resolusi. */
  resolution: string | null;
  /** null = field Story Points tidak ada/tidak terisi untuk issue ini. */
  storyPoints: number | null;
  /** null = Original Time Estimate tidak diisi. */
  originalEstimateSeconds: number | null;
  created?: string;
  updated?: string;
  /** URL halaman issue Jira (diturunkan dari self link, tervalidasi). */
  browseUrl?: string;
}

/** Hasil deteksi field Story Points dari metadata Jira. */
export interface StoryPointsFieldDetection {
  /** Field terpilih, atau null jika tidak ada kandidat. */
  selected: { id: string; name: string } | null;
  /** Semua kandidat yang cocok dengan heuristik — untuk transparansi UI. */
  candidates: { id: string; name: string }[];
}

export interface FieldCacheEntry {
  detection: StoryPointsFieldDetection;
  /** ISO timestamp kapan metadata diambil. */
  fetchedAt: string;
}

export interface SprintIssuesData {
  issues: JiraIssueRecord[];
  /** false jika pagination terpotong (batas halaman/error) — data TIDAK lengkap. */
  complete: boolean;
  pagesFetched: number;
  /** Total issue unik yang diterima (setelah deduplikasi by id). */
  uniqueIssues: number;
  /** Total record mentah yang terlihat termasuk duplikat. */
  rawRecords: number;
  stoppedReason?: 'max-pages' | 'error' | 'empty-next-token';
  storyPointsField?: { id: string; name: string } | null;
}

export type ServiceErrorCode =
  | 'invalid-input'
  | 'storage-error'
  | 'jira-api-error'
  | 'unauthorized'
  | 'not-found'
  | 'forbidden'
  | 'rate-limited'
  | 'network-error'
  | 'invalid-response';

export interface ServiceError {
  code: ServiceErrorCode;
  message: string;
  status?: number;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ServiceError };
