import Resolver from '@forge/resolver';
import {
  AppInfo,
  AppSettings,
} from './shared/types';
import { sanitizeAppSettings } from './shared/settingsOps';
import type { SprintState } from './shared/jiraTypes';
import { loadSettings, saveSettings } from './storage/settingsStore';
import { createKvsFieldCache } from './storage/fieldCache';
import { createUserJiraClient } from './services/jiraClient';
import {
  getBoards,
  getProjects,
  getSprintIssues,
  getSprints,
  getStoryPointsField,
} from './services/jiraService';
import {
  getSprintAnalysis,
  getSprintRecommendations,
  getSprintWorkload,
} from './services/workloadService';

/**
 * Entry point fungsi Forge — diekspos via modul `function` di manifest.yml.
 * Frontend Custom UI memanggil fungsi di sini melalui `invoke()` dari
 * @forge/bridge. Resolver didefinisikan dengan handler `index.handler`.
 *
 * Semua akses Jira menggunakan api.asUser() — data dibatasi permission
 * pengguna yang sedang login. Aplikasi read-only.
 */

const resolver = new Resolver();

const APP_INFO: AppInfo = {
  name: 'Codegeist-Aura',
  version: '0.2.0',
  description: 'Balance the work. Empower the team.',
};

// ---------- App & settings (existing) ----------

resolver.define('getAppInfo', (): AppInfo => APP_INFO);

resolver.define('getSettings', async (): Promise<AppSettings> => {
  try {
    return await loadSettings();
  } catch (err) {
    // Jangan bocorkan detail internal KVS ke frontend.
    throw new Error(
      `Gagal memuat pengaturan: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
});

resolver.define('setSettings', async (req: { payload: AppSettings }): Promise<void> => {
  // Validasi server-side sebelum KVS write (Stage 7b) — payload
  // malformed ditolak, tidak ada penyimpanan parsial.
  const sanitized = sanitizeAppSettings(req?.payload);
  if (!sanitized.ok) {
    throw new Error(`Payload settings tidak valid: ${sanitized.error}`);
  }
  try {
    await saveSettings(sanitized.settings);
  } catch (err) {
    throw new Error(
      `Gagal menyimpan pengaturan: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
});

// ---------- Jira data acquisition (Stage 2) ----------

/** Daftar proyek Jira yang dapat diakses pengguna saat ini. */
resolver.define('getBootstrap', async () => {
  return getProjects(createUserJiraClient());
});

/** Board untuk sebuah proyek (projectKey atau projectId). */
resolver.define('getBoards', async (req: { payload: { projectKeyOrId: string } }) => {
  return getBoards(createUserJiraClient(), req.payload.projectKeyOrId);
});

/** Sprint untuk sebuah board; states opsional ['active','future','closed']. */
resolver.define('getSprints', async (req: { payload: { boardId: number; states?: SprintState[] } }) => {
  return getSprints(createUserJiraClient(), req.payload.boardId, req.payload.states);
});

/** Ambil siteUrl opsional dari payload (divalidasi ulang di mapper). */
function payloadSiteUrl(payload: unknown): string | undefined {
  if (payload && typeof payload === 'object') {
    const value = (payload as { siteUrl?: unknown }).siteUrl;
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return undefined;
}

/** Issue dalam sprint + metadata kelengkapan pagination. */
resolver.define(
  'getSprintIssues',
  async (req: { payload: { sprintId: number; siteUrl?: string } }) => {
    return getSprintIssues(createUserJiraClient(), req.payload.sprintId, createKvsFieldCache(), {
      siteUrl: payloadSiteUrl(req.payload),
    });
  },
);

/** Deteksi field Story Points (cached 24 jam di KVS). */
resolver.define('getStoryPointsField', async () => {
  return getStoryPointsField(createUserJiraClient(), createKvsFieldCache());
});

/**
 * Workload report untuk sebuah sprint (Stage 3).
 * Read-only: hanya membaca issue Jira + settings KVS.
 */
resolver.define(
  'getSprintWorkload',
  async (req: { payload: { sprintId: number; siteUrl?: string } }) => {
    return getSprintWorkload(createUserJiraClient(), req.payload.sprintId, {
      fieldCache: createKvsFieldCache(),
      loadSettings,
      siteUrl: payloadSiteUrl(req.payload),
    });
  },
);

/**
 * Sprint analysis untuk sebuah sprint (Stage 4): workload + klasifikasi
 * utilisasi + evidence issue + detail unassigned. Read-only.
 */
resolver.define(
  'getSprintAnalysis',
  async (req: { payload: { sprintId: number; siteUrl?: string } }) => {
    return getSprintAnalysis(createUserJiraClient(), req.payload.sprintId, {
      fieldCache: createKvsFieldCache(),
      loadSettings,
      siteUrl: payloadSiteUrl(req.payload),
    });
  },
);

/**
 * Rekomendasi redistribusi workload untuk sebuah sprint (Stage 5).
 * Advisory read-only: tidak mengubah assignee/data Jira.
 * maxRecommendations opsional dari payload (divalidasi di service).
 */
resolver.define(
  'getSprintRecommendations',
  async (req: {
    payload: { sprintId: number; siteUrl?: string; maxRecommendations?: unknown };
  }) => {
    const max = req.payload.maxRecommendations;
    return getSprintRecommendations(
      createUserJiraClient(),
      req.payload.sprintId,
      {
        fieldCache: createKvsFieldCache(),
        loadSettings,
        siteUrl: payloadSiteUrl(req.payload),
      },
      typeof max === 'number' ? { maxRecommendations: max } : undefined,
    );
  },
);

export const handler = resolver.getDefinitions();
