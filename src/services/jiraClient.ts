import api, { type Route } from '@forge/api';
import type { ServiceError } from '../shared/jiraTypes';

/**
 * Klien HTTP minimal ke Jira Cloud REST API.
 * SELALU menggunakan api.asUser() — akses data dibatasi permission
 * pengguna yang sedang login (lihat AGENT.md bagian Security).
 *
 * Route WAJIB dibuat dengan tagged template `route` dari @forge/api
 * di call site — string path mentah tidak boleh diteruskan ke sini
 * (Forge menolak interpolasi path utuh sebagai "path manipulation").
 */

export interface JiraClient {
  /** GET route Jira yang sudah divalidasi. Return parsed JSON. */
  get(jiraRoute: Route): Promise<unknown>;
}

export class JiraApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code: ServiceError['code'] = 'jira-api-error',
  ) {
    super(message);
    this.name = 'JiraApiError';
  }
}

function classifyStatus(status: number): ServiceError['code'] {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not-found';
  if (status === 429) return 'rate-limited';
  return 'jira-api-error';
}

/** Buat klien Jira untuk request sebagai pengguna saat ini (asUser). */
export function createUserJiraClient(): JiraClient {
  return {
    async get(jiraRoute: Route): Promise<unknown> {
      const response = await api.asUser().requestJira(jiraRoute);
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new JiraApiError(
          `Jira API ${response.status}: ${body.slice(0, 300)}`,
          response.status,
          classifyStatus(response.status),
        );
      }
      return response.json();
    },
  };
}
