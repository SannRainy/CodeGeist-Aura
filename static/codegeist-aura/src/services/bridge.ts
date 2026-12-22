import { invoke, view } from '@forge/bridge';
declare const __LOCAL_DEMO__: boolean;
export const isDemo = __LOCAL_DEMO__;
import type {
  AppInfo,
  AppSettings,
} from '../../../../src/shared/types';
import type {
  JiraBoard,
  JiraProject,
  JiraSprint,
  ServiceResult,
  SprintIssuesData,
  SprintState,
  StoryPointsFieldDetection,
} from '../../../../src/shared/jiraTypes';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import type { RecommendationReport } from '../../../../src/shared/recommendations';
import type { WorkloadReport } from '../../../../src/shared/workload';

/**
 * Pembungkus tipis untuk komunikasi frontend ↔ resolver Forge.
 * Semua panggilan ke backend harus lewat fungsi di file ini agar
 * kontrak `invoke()` tetap terpusat (lihat docs/ARCHITECTURE.md).
 *
 * Catatan: `invoke()` mengembalikan `InvokeResponse<T>` (union dengan varian
 * bermetadata); pada runtime nilai yang diterima adalah payload resolver,
 * sehingga hasil di-cast ke tipe payload.
 */

export async function getAppInfo(): Promise<AppInfo> {
  return (await invoke('getAppInfo')) as AppInfo;
}

export async function getSettings(): Promise<AppSettings> {
  return (await invoke('getSettings')) as AppSettings;
}

export async function setSettings(settings: AppSettings): Promise<void> {
  // invoke(key, payload) — argumen kedua LANGSUNG menjadi req.payload
  // di resolver, jangan dibungkus { payload: ... }.
  await invoke('setSettings', settings);
}

/**
 * Origin situs Jira dari konteks Forge — di-cache karena konstan selama
 * sesi. Dikirim ke resolver agar backend dapat membentuk browseUrl yang
 * valid ketika self link Jira berupa gateway api.atlassian.com.
 */
let siteUrlPromise: Promise<string | undefined> | null = null;

function getSiteUrl(): Promise<string | undefined> {
  siteUrlPromise ??= view
    .getContext()
    .then((ctx) => (typeof ctx.siteUrl === 'string' ? ctx.siteUrl : undefined))
    .catch(() => undefined);
  return siteUrlPromise;
}

// ---------- Jira data acquisition ----------

/** Bootstrap: daftar proyek yang dapat diakses pengguna. */
export async function getBootstrap(): Promise<ServiceResult<JiraProject[]>> {
  return (await invoke('getBootstrap')) as ServiceResult<JiraProject[]>;
}

export async function getBoards(
  projectKeyOrId: string,
): Promise<ServiceResult<JiraBoard[]>> {
  return (await invoke('getBoards', { projectKeyOrId })) as ServiceResult<
    JiraBoard[]
  >;
}

export async function getSprints(
  boardId: number,
  states?: SprintState[],
): Promise<ServiceResult<JiraSprint[]>> {
  return (await invoke('getSprints', { boardId, states })) as ServiceResult<
    JiraSprint[]
  >;
}

export async function getSprintIssues(
  sprintId: number,
): Promise<ServiceResult<SprintIssuesData>> {
  return (await invoke('getSprintIssues', {
    sprintId,
    siteUrl: await getSiteUrl(),
  })) as ServiceResult<SprintIssuesData>;
}

export async function getStoryPointsField(): Promise<
  ServiceResult<StoryPointsFieldDetection>
> {
  return (await invoke('getStoryPointsField')) as ServiceResult<StoryPointsFieldDetection>;
}

/** Workload report per anggota untuk sebuah sprint (Stage 3). */
export async function getSprintWorkload(
  sprintId: number,
): Promise<ServiceResult<WorkloadReport>> {
  return (await invoke('getSprintWorkload', {
    sprintId,
    siteUrl: await getSiteUrl(),
  })) as ServiceResult<WorkloadReport>;
}

/** Analisis workload sprint: klasifikasi + evidence + unassigned (Stage 4). */
export async function getSprintAnalysis(
  sprintId: number,
): Promise<ServiceResult<SprintAnalysis>> {
  return (await invoke('getSprintAnalysis', {
    sprintId,
    siteUrl: await getSiteUrl(),
  })) as ServiceResult<SprintAnalysis>;
}

/** Rekomendasi redistribusi workload sprint (Stage 5, advisory read-only). */
export async function getSprintRecommendations(
  sprintId: number,
): Promise<ServiceResult<RecommendationReport>> {
  return (await invoke('getSprintRecommendations', {
    sprintId,
    siteUrl: await getSiteUrl(),
  })) as ServiceResult<RecommendationReport>;
}
