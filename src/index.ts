import Resolver from '@forge/resolver';
import {
  AppInfo,
  AppSettings,
} from './shared/types';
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
import { getSprintWorkload } from './services/workloadService';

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
  return loadSettings();
});

resolver.define('setSettings', async (req: { payload: AppSettings }): Promise<void> => {
  await saveSettings(req.payload);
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

/** Issue dalam sprint + metadata kelengkapan pagination. */
resolver.define('getSprintIssues', async (req: { payload: { sprintId: number } }) => {
  return getSprintIssues(createUserJiraClient(), req.payload.sprintId, createKvsFieldCache());
});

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
  async (req: { payload: { sprintId: number } }) => {
    return getSprintWorkload(createUserJiraClient(), req.payload.sprintId, {
      fieldCache: createKvsFieldCache(),
      loadSettings,
    });
  },
);

export const handler = resolver.getDefinitions();
