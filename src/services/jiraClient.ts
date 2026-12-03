import api, { type Route } from '@forge/api';
import type { ServiceError } from '../shared/jiraTypes';
import { classifyJiraStatus } from '../shared/jiraErrors';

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
    code?: ServiceError['code'],
  ) {
    super(message);
    this.name = 'JiraApiError';
    // Tanpa code eksplisit → turunkan dari status HTTP agar
    // pemetaan status→kode selalu konsisten (satu sumber: classifyJiraStatus).
    this.code =
      code ??
      (status !== undefined ? classifyJiraStatus(status) : 'jira-api-error');
  }
  public readonly code: ServiceError['code'];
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
        );
      }
      return response.json();
    },
  };
}
