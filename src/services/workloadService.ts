import type { JiraClient } from './jiraClient';
import { getSprintIssues, type SprintIssuesOptions } from './jiraService';
import { buildWorkloadReport, type WorkloadReport } from '../shared/workload';
import { buildSprintAnalysis, type SprintAnalysis } from '../shared/analysis';
import {
  buildRecommendations,
  type RecommendationOptions,
  type RecommendationReport,
} from '../shared/recommendations';
import type { ServiceResult, SprintIssuesData } from '../shared/jiraTypes';
import type { AppSettings } from '../shared/types';
import type { FieldCache } from '../storage/fieldCache';

/**
 * Orkestrasi Stage 3+4: ambil issue sprint → muat settings →
 * resolusi mode estimasi → bangun WorkloadReport / SprintAnalysis.
 *
 * Jika konfigurasi proyek menentukan storyPointsFieldId berbeda dari
 * hasil deteksi, issue diambil ulang dengan field override tersebut.
 * Fetch Jira hanya dilakukan sekali per permintaan service.
 */

export interface WorkloadDeps {
  fieldCache?: FieldCache | null;
  loadSettings: () => Promise<AppSettings>;
  /** Origin situs Jira tepercaya untuk browseUrl (opsional). */
  siteUrl?: string;
}

function isValidSprintId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

async function loadAppSettings(
  deps: WorkloadDeps,
): Promise<ServiceResult<AppSettings>> {
  try {
    return { ok: true, data: await deps.loadSettings() };
  } catch (err) {
    return {
      ok: false,
      error: {
        code: 'storage-error',
        message: `Gagal memuat settings: ${err instanceof Error ? err.message : String(err)}`,
      },
    };
  }
}

/**
 * Ambil SprintIssuesData lengkap (termasuk pass-2 override field SP).
 * Dipakai bersama oleh getSprintWorkload dan getSprintAnalysis agar
 * issue sprint tidak di-fetch dua kali untuk satu permintaan.
 */
async function fetchSprintIssuesData(
  client: JiraClient,
  sprintId: number,
  appSettings: AppSettings,
  deps: WorkloadDeps,
): Promise<ServiceResult<SprintIssuesData>> {
  // Pass 1: issue dengan field Story Points hasil deteksi.
  let issuesResult = await getSprintIssues(client, sprintId, deps.fieldCache, {
    siteUrl: deps.siteUrl,
  });
  if (!issuesResult.ok) return issuesResult;

  // projectId dari issue pertama (sprint praktis selalu satu proyek).
  const projectId = issuesResult.data.issues[0]?.projectId ?? '';
  const configuredFieldId = appSettings.estimation[projectId]?.storyPointsFieldId;
  const detectedFieldId = issuesResult.data.storyPointsField?.id ?? null;

  // Pass 2 (opsional): override field SP dari konfigurasi proyek.
  if (
    configuredFieldId !== undefined &&
    configuredFieldId !== null &&
    configuredFieldId !== detectedFieldId
  ) {
    const options: SprintIssuesOptions = {
      storyPointsFieldId: configuredFieldId,
      siteUrl: deps.siteUrl,
    };
    const refetched = await getSprintIssues(
      client,
      sprintId,
      deps.fieldCache,
      options,
    );
    if (refetched.ok) issuesResult = refetched;
    // Jika refetch gagal, pertahankan hasil pass 1 daripada gagal total.
  }

  return issuesResult;
}

function validateSprintId(
  sprintId: number,
): ServiceResult<never> | null {
  if (!isValidSprintId(sprintId)) {
    return {
      ok: false,
      error: {
        code: 'invalid-input',
        message: 'sprintId harus berupa integer positif.',
      },
    };
  }
  return null;
}

export async function getSprintWorkload(
  client: JiraClient,
  sprintId: number,
  deps: WorkloadDeps,
): Promise<ServiceResult<WorkloadReport>> {
  const invalid = validateSprintId(sprintId);
  if (invalid) return invalid;

  const settings = await loadAppSettings(deps);
  if (!settings.ok) return settings;

  const issuesResult = await fetchSprintIssuesData(
    client,
    sprintId,
    settings.data,
    deps,
  );
  if (!issuesResult.ok) return issuesResult;

  const report = buildWorkloadReport(
    issuesResult.data,
    settings.data,
    sprintId,
  );
  return { ok: true, data: report };
}

/**
 * SprintAnalysis untuk sebuah sprint (Stage 4): WorkloadReport yang
 * diperkaya klasifikasi utilisasi, evidence issue, dan detail
 * unassigned — tetap read-only, satu fetch issue per request.
 */
export async function getSprintAnalysis(
  client: JiraClient,
  sprintId: number,
  deps: WorkloadDeps,
): Promise<ServiceResult<SprintAnalysis>> {
  const invalid = validateSprintId(sprintId);
  if (invalid) return invalid;

  const settings = await loadAppSettings(deps);
  if (!settings.ok) return settings;

  const issuesResult = await fetchSprintIssuesData(
    client,
    sprintId,
    settings.data,
    deps,
  );
  if (!issuesResult.ok) return issuesResult;

  const report = buildWorkloadReport(
    issuesResult.data,
    settings.data,
    sprintId,
  );
  const analysis = buildSprintAnalysis(report, settings.data.thresholds);
  return { ok: true, data: analysis };
}

/**
 * Rekomendasi redistribusi workload untuk sebuah sprint (Stage 5).
 * Reuse pipeline fetchSprintIssuesData yang sama — satu fetch issue
 * per request; murni komputasi di atas SprintAnalysis, read-only.
 */
export async function getSprintRecommendations(
  client: JiraClient,
  sprintId: number,
  deps: WorkloadDeps,
  options?: RecommendationOptions,
): Promise<ServiceResult<RecommendationReport>> {
  const invalid = validateSprintId(sprintId);
  if (invalid) return invalid;

  const settings = await loadAppSettings(deps);
  if (!settings.ok) return settings;

  const issuesResult = await fetchSprintIssuesData(
    client,
    sprintId,
    settings.data,
    deps,
  );
  if (!issuesResult.ok) return issuesResult;

  const report = buildWorkloadReport(
    issuesResult.data,
    settings.data,
    sprintId,
  );
  const analysis = buildSprintAnalysis(report, settings.data.thresholds);
  const recommendations = buildRecommendations(analysis, options);
  return { ok: true, data: recommendations };
}
