import { route } from '@forge/api';
import {
  extractValues,
  detectStoryPointsField,
  mapBoard,
  mapIssue,
  mapProject,
  mapSprint,
  type JiraFieldMeta,
} from '../shared/jiraMapping';
import { paginateStartAt } from '../shared/pagination';
import { assertSafePathParam } from '../shared/safePath';
import type { PaginatedResult } from '../shared/pagination';
import type {
  JiraBoard,
  JiraIssueRecord,
  JiraProject,
  JiraSprint,
  ServiceError,
  ServiceResult,
  SprintIssuesData,
  SprintState,
  StoryPointsFieldDetection,
} from '../shared/jiraTypes';
import { JiraApiError, type JiraClient } from './jiraClient';
import type { FieldCache } from '../storage/fieldCache';

/**
 * Service akuisisi data Jira Cloud.
 * Semua fungsi menerima JiraClient (diinject) sehingga dapat diuji
 * dengan mock tanpa runtime Forge.
 */

function toError(err: unknown): ServiceError {
  if (err instanceof JiraApiError) {
    return { code: err.code, message: err.message, status: err.status };
  }
  return {
    code: 'network-error',
    message: err instanceof Error ? err.message : String(err),
  };
}

/** ServiceResult gagal untuk input yang tidak valid — request Jira tidak dikirim. */
function invalidInput<T>(message: string): ServiceResult<T> {
  return { ok: false, error: { code: 'invalid-input', message } };
}

/** ID numerik Jira (boardId, sprintId) harus integer positif. */
function isValidJiraId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

// ---------- Projects ----------

interface RawProjectSearch {
  values?: unknown[];
  isLast?: boolean;
}

/** GET /rest/api/3/project/search — paginasi startAt/maxResults. */
export async function getProjects(
  client: JiraClient,
): Promise<ServiceResult<JiraProject[]>> {
  try {
    const result = await paginateStartAt<Parameters<typeof mapProject>[0]>(async (startAt) => {
      const json = (await client.get(
        route`/rest/api/3/project/search?maxResults=50&startAt=${startAt}`,
      )) as RawProjectSearch;
      return {
        values: extractValues<Parameters<typeof mapProject>[0]>(json),
        isLast: json.isLast,
      };
    });

    const projects = result.items
      .map((raw) => mapProject(raw))
      .filter((p): p is JiraProject => p !== null);

    return { ok: true, data: projects };
  } catch (err) {
    return { ok: false, error: toError(err) };
  }
}

// ---------- Boards ----------

interface RawBoardList {
  values?: unknown[];
  isLast?: boolean;
  maxResults?: number;
  startAt?: number;
}

/**
 * GET /rest/agile/1.0/board?projectKeyOrId=...
 * Scope: read:board-scope:jira-software + read:project:jira.
 */
export async function getBoards(
  client: JiraClient,
  projectKeyOrId: string,
): Promise<ServiceResult<JiraBoard[]>> {
  if (typeof projectKeyOrId !== 'string' || projectKeyOrId.trim() === '') {
    return invalidInput('projectKeyOrId wajib diisi (project key atau id).');
  }
  try {
    const result = await paginateStartAt<Parameters<typeof mapBoard>[0]>(async (startAt) => {
      const json = (await client.get(
        route`/rest/agile/1.0/board?projectKeyOrId=${projectKeyOrId}&includePrivate=true&maxResults=100&startAt=${startAt}`,
      )) as RawBoardList;
      return {
        values: extractValues<Parameters<typeof mapBoard>[0]>(json),
        isLast: json.isLast,
      };
    });

    const boards = result.items
      .map((raw) => mapBoard(raw))
      .filter((b): b is JiraBoard => b !== null);

    return { ok: true, data: boards };
  } catch (err) {
    return { ok: false, error: toError(err) };
  }
}

// ---------- Sprints ----------

interface RawSprintList {
  values?: unknown[];
  isLast?: boolean;
  maxResults?: number;
  startAt?: number;
}

/**
 * GET /rest/agile/1.0/board/{boardId}/sprint?state=...
 * Scope: read:sprint:jira-software.
 * states opsional: ['active','future','closed']; default semua state.
 */
export async function getSprints(
  client: JiraClient,
  boardId: number,
  states?: SprintState[],
): Promise<ServiceResult<JiraSprint[]>> {
  if (!isValidJiraId(boardId)) {
    return invalidInput('boardId harus berupa integer positif.');
  }
  try {
    const board = assertSafePathParam(boardId, 'boardId');
    const stateQuery = states && states.length > 0 ? states.join(',') : null;
    const result = await paginateStartAt<Parameters<typeof mapSprint>[0]>(async (startAt) => {
      const json = (await client.get(
        stateQuery === null
          ? route`/rest/agile/1.0/board/${board}/sprint?maxResults=100&startAt=${startAt}`
          : route`/rest/agile/1.0/board/${board}/sprint?maxResults=100&startAt=${startAt}&state=${stateQuery}`,
      )) as RawSprintList;
      return {
        values: extractValues<Parameters<typeof mapSprint>[0]>(json),
        isLast: json.isLast,
      };
    });

    const sprints = result.items
      .map((raw) => mapSprint(raw))
      .filter((s): s is JiraSprint => s !== null);

    return { ok: true, data: sprints };
  } catch (err) {
    return { ok: false, error: toError(err) };
  }
}

// ---------- Field metadata (Story Points detection) ----------

/**
 * Ambil metadata field Jira dan deteksi field Story Points.
 * Jika fieldCache tersedia dan masih valid, gunakan cache (TTL 24 jam).
 * Endpoint: GET /rest/api/3/field — scope read:jira-work.
 */
export async function getStoryPointsField(
  client: JiraClient,
  fieldCache?: FieldCache | null,
): Promise<ServiceResult<StoryPointsFieldDetection>> {
  try {
    if (fieldCache) {
      const cached = await fieldCache.get();
      if (cached) return { ok: true, data: cached };
    }

    const json = await client.get(route`/rest/api/3/field`);
    const fields = Array.isArray(json) ? (json as JiraFieldMeta[]) : [];
    const detection = detectStoryPointsField(fields);

    if (fieldCache) {
      await fieldCache.set(detection).catch(() => {
        // Cache gagal → jangan gagalkan request utama.
      });
    }

    return { ok: true, data: detection };
  } catch (err) {
    return { ok: false, error: toError(err) };
  }
}

// ---------- Sprint issues ----------

interface RawSprintIssueList {
  issues?: unknown[];
  isLast?: boolean;
  maxResults?: number;
  startAt?: number;
  nextPageToken?: string | null;
}

/** Field minimal yang dibutuhkan untuk analisis workload. */
const ISSUE_FIELDS = [
  'summary',
  'status',
  'priority',
  'assignee',
  'project',
  'issuetype',
  'resolution',
  'timetracking',
  'created',
  'updated',
].join(',');

/**
 * Ambil seluruh issue dalam sprint via Agile API.
 * GET /rest/agile/1.0/sprint/{sprintId}/issue — paginasi startAt/maxResults.
 * Scope: read:sprint:jira-software + read:issue-details:jira + read:jql:jira.
 *
 * Dedup by issue id untuk mencegah duplikat saat pagination tumpang-tindih.
 * Mengembalikan flag `complete` — false jika pagination terpotong.
 */
export interface SprintIssuesOptions {
  /**
   * Override field Story Points.
   * - undefined → gunakan hasil deteksi metadata.
   * - null → nonaktifkan Story Points (mode points tidak akan punya data).
   * - string → paksa field tsb (mis. override manual customfield_*).
   */
  storyPointsFieldId?: string | null;
  /**
   * Origin situs Jira tepercaya (mis. dari konteks Forge) untuk membentuk
   * browseUrl ketika self link berupa gateway api.atlassian.com.
   * Divalidasi ulang di mapper — nilai invalid diabaikan.
   */
  siteUrl?: string;
}

export async function getSprintIssues(
  client: JiraClient,
  sprintId: number,
  fieldCache?: FieldCache | null,
  options?: SprintIssuesOptions,
): Promise<ServiceResult<SprintIssuesData>> {
  if (!isValidJiraId(sprintId)) {
    return invalidInput('sprintId harus berupa integer positif.');
  }
  try {
    // Deteksi field Story Points dulu agar bisa dimasukkan ke parameter fields.
    const fieldResult = await getStoryPointsField(client, fieldCache);
    const detectedSpFieldId = fieldResult.ok
      ? fieldResult.data.selected?.id ?? null
      : null;
    const spFieldId =
      options?.storyPointsFieldId !== undefined
        ? options.storyPointsFieldId
        : detectedSpFieldId;
    const fieldsParam = spFieldId
      ? `${ISSUE_FIELDS},${spFieldId}`
      : ISSUE_FIELDS;

    const seen = new Set<string>();
    let rawRecords = 0;

    // Endpoint issue sprint punya dua varian paginasi di Jira Cloud:
    // legacy (startAt/maxResults + isLast) dan enhanced (nextPageToken).
    // Deteksi dari respons halaman pertama, lalu gunakan mekanisme yang sama.
    const sprint = assertSafePathParam(sprintId, 'sprintId');
    const fetchPage = async (startAt: number, nextPageToken: string | null) => {
      const jiraRoute = nextPageToken
        ? route`/rest/agile/1.0/sprint/${sprint}/issue?maxResults=100&startAt=${startAt}&fields=${fieldsParam}&nextPageToken=${nextPageToken}`
        : route`/rest/agile/1.0/sprint/${sprint}/issue?maxResults=100&startAt=${startAt}&fields=${fieldsParam}`;
      return (await client.get(jiraRoute)) as RawSprintIssueList;
    };

    type RawItem = Parameters<typeof mapIssue>[0];
    const items: RawItem[] = [];
    const MAX_PAGES = 50;
    const PAGE_SIZE = 100;
    let pagesFetched = 0;
    let complete = false;
    let stoppedReason: SprintIssuesData['stoppedReason'];
    let error: { message: string; status?: number } | undefined;

    const fail = (err: unknown) => {
      complete = false;
      stoppedReason = 'error';
      error = {
        message: err instanceof Error ? err.message : String(err),
        status: (err as { status?: number })?.status,
      };
    };

    // Halaman pertama (juga menentukan mekanisme paginasi).
    const first = await fetchPage(0, null); // throw → ditangkap catch luar
    pagesFetched = 1;
    items.push(...((first.issues ?? []) as RawItem[]));

    if (first.nextPageToken !== undefined) {
      // === Mode enhanced: nextPageToken ===
      const seenTokens = new Set<string>();
      let token = first.nextPageToken ?? null;
      while (token && pagesFetched < MAX_PAGES) {
        if (seenTokens.has(token)) {
          stoppedReason = 'empty-next-token';
          break;
        }
        seenTokens.add(token);
        try {
          const json = await fetchPage(0, token);
          pagesFetched += 1;
          items.push(...((json.issues ?? []) as RawItem[]));
          token = json.nextPageToken ?? null;
        } catch (err) {
          fail(err);
          break;
        }
      }
      if (!stoppedReason) {
        complete = token === null;
        if (!complete) stoppedReason = 'max-pages';
      }
    } else {
      // === Mode legacy: startAt/maxResults + isLast ===
      let startAt = PAGE_SIZE;
      const firstCount = (first.issues ?? []).length;
      let isLast =
        first.isLast === true ||
        firstCount === 0 ||
        (first.isLast === undefined && firstCount < PAGE_SIZE);
      while (!isLast && pagesFetched < MAX_PAGES) {
        try {
          const json = await fetchPage(startAt, null);
          pagesFetched += 1;
          const count = (json.issues ?? []).length;
          items.push(...((json.issues ?? []) as RawItem[]));
          isLast =
            json.isLast === true ||
            count === 0 ||
            (json.isLast === undefined && count < PAGE_SIZE);
          startAt += PAGE_SIZE;
        } catch (err) {
          fail(err);
          break;
        }
      }
      if (!stoppedReason) {
        complete = isLast;
        if (!complete) stoppedReason = 'max-pages';
      }
    }

    const result: PaginatedResult<RawItem> = {
      items,
      complete,
      pagesFetched,
      stoppedReason,
      error,
    };

    const issues: JiraIssueRecord[] = [];
    for (const raw of result.items) {
      rawRecords += 1;
      const issue = raw as { id?: string };
      if (issue.id && seen.has(issue.id)) continue; // dedup
      const mapped = mapIssue(
        raw as Parameters<typeof mapIssue>[0],
        spFieldId,
        options?.siteUrl,
      );
      if (mapped) {
        seen.add(mapped.id);
        issues.push(mapped);
      }
    }

    const data: SprintIssuesData = {
      issues,
      complete: result.complete,
      pagesFetched: result.pagesFetched,
      uniqueIssues: issues.length,
      rawRecords,
      stoppedReason: result.stoppedReason,
      storyPointsField:
        spFieldId !== null
          ? {
              id: spFieldId,
              name:
                fieldResult.ok &&
                fieldResult.data.selected?.id === spFieldId
                  ? fieldResult.data.selected.name
                  : spFieldId,
            }
          : null,
    };

    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: toError(err) };
  }
}
