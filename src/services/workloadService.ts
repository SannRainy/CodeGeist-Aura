import type { JiraClient } from './jiraClient';
import { getSprintIssues, type SprintIssuesOptions } from './jiraService';
import { buildWorkloadReport, type WorkloadReport } from '../shared/workload';
import type { ServiceResult } from '../shared/jiraTypes';
import type { AppSettings } from '../shared/types';
import type { FieldCache } from '../storage/fieldCache';

/**
 * Orkestrasi Stage 3: ambil issue sprint → muat settings →
 * resolusi mode estimasi → bangun WorkloadReport.
 *
 * Jika konfigurasi proyek menentukan storyPointsFieldId berbeda dari
 * hasil deteksi, issue diambil ulang dengan field override tersebut.
 */

export interface WorkloadDeps {
  fieldCache?: FieldCache | null;
  loadSettings: () => Promise<AppSettings>;
}

function isValidSprintId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export async function getSprintWorkload(
  client: JiraClient,
  sprintId: number,
  deps: WorkloadDeps,
): Promise<ServiceResult<WorkloadReport>> {
  if (!isValidSprintId(sprintId)) {
    return {
      ok: false,
      error: {
        code: 'invalid-input',
        message: 'sprintId harus berupa integer positif.',
      },
    };
  }

  const settings = await deps.loadSettings().catch((err) => {
    return {
      ok: false as const,
      error: {
        code: 'storage-error' as const,
        message: `Gagal memuat settings: ${err instanceof Error ? err.message : String(err)}`,
      },
    };
  });
  if ('ok' in settings && settings.ok === false) {
    return settings as ServiceResult<WorkloadReport>;
  }
  const appSettings = settings as AppSettings;

  // Pass 1: issue dengan field Story Points hasil deteksi.
  let issuesResult = await getSprintIssues(client, sprintId, deps.fieldCache);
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

  const report = buildWorkloadReport(
    issuesResult.data,
    appSettings,
    sprintId,
  );
  return { ok: true, data: report };
}
