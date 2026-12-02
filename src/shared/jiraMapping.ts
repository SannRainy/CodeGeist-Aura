/**
 * Mapper murni dari response Jira Cloud API mentah → tipe internal.
 * Tanpa impor Forge agar dapat diuji unit dengan Vitest.
 */

import type {
  JiraAssignee,
  JiraBoard,
  JiraIssueRecord,
  JiraProject,
  JiraSprint,
  SprintState,
  StoryPointsFieldDetection,
} from './jiraTypes';

export interface JiraFieldMeta {
  id: string;
  name: string;
  schema?: {
    type?: string;
    custom?: string;
    customId?: number;
  };
}

// ---------- Projects ----------

interface RawProject {
  id?: string;
  key?: string;
  name?: string;
  projectTypeKey?: string;
}

export function mapProject(raw: RawProject): JiraProject | null {
  if (!raw.id || !raw.key || !raw.name) return null;
  return {
    id: String(raw.id),
    key: raw.key,
    name: raw.name,
    projectTypeKey: raw.projectTypeKey,
  };
}

// ---------- Boards ----------

interface RawBoard {
  id?: number;
  name?: string;
  type?: string;
}

export function mapBoard(raw: RawBoard): JiraBoard | null {
  if (raw.id === undefined || !raw.name || !raw.type) return null;
  return { id: raw.id, name: raw.name, type: raw.type };
}

// ---------- Sprints ----------

interface RawSprint {
  id?: number;
  name?: string;
  state?: string;
  startDate?: string;
  endDate?: string;
  completeDate?: string;
  originBoardId?: number;
}

const VALID_STATES = new Set<SprintState>(['future', 'active', 'closed']);

export function mapSprint(raw: RawSprint): JiraSprint | null {
  if (raw.id === undefined || !raw.name) return null;
  const state = VALID_STATES.has(raw.state as SprintState)
    ? (raw.state as SprintState)
    : 'future';
  return {
    id: raw.id,
    name: raw.name,
    state,
    startDate: raw.startDate,
    endDate: raw.endDate,
    completeDate: raw.completeDate,
    originBoardId: raw.originBoardId,
  };
}

// ---------- Issues ----------

interface RawAssignee {
  accountId?: string;
  displayName?: string;
  avatarUrls?: { '48x48'?: string; '32x32'?: string };
  active?: boolean;
}

interface RawIssueFields {
  summary?: string;
  status?: { name?: string; statusCategory?: { key?: string } };
  priority?: { name?: string };
  assignee?: RawAssignee | null;
  project?: { id?: string; key?: string };
  issuetype?: { name?: string };
  resolution?: { name?: string } | null;
  timetracking?: {
    originalEstimateSeconds?: number;
    originalEstimate?: string;
  };
  created?: string;
  updated?: string;
  [customField: string]: unknown;
}

interface RawIssue {
  id?: string;
  key?: string;
  /** Link REST API issue, mis. https://site.atlassian.net/rest/api/3/issue/10001 */
  self?: string;
  fields?: RawIssueFields;
}

/**
 * Host Jira Cloud tepercaya: situs selalu berada di bawah
 * `*.atlassian.net`. Tidak ada hardcode domain situs tertentu.
 */
function isTrustedJiraHost(hostname: string): boolean {
  return (
    hostname === 'atlassian.net' || hostname.endsWith('.atlassian.net')
  );
}

/** Origin tepercaya dari URL (harus https, host Jira, tanpa kredensial/port). */
function trustedHttpsOrigin(rawUrl: string): string | undefined {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:') return undefined;
    if (url.username !== '' || url.password !== '' || url.port !== '') {
      return undefined;
    }
    if (!isTrustedJiraHost(url.hostname)) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

/**
 * Self link Jira yang diterima via Forge `requestJira` dapat berupa
 * gateway `https://api.atlassian.com/ex/jira/{cloudId}/rest/api/{v}/issue/{id}`
 * — host gateway bukan situs Jira, jadi browse URL hanya dapat dibentuk
 * jika origin situs tepercaya (`siteUrl` dari konteks Forge) diberikan.
 */
const SITE_ISSUE_PATH = /^\/rest\/api\/\d+\/issue\/(\d+)\/?$/;
const GATEWAY_ISSUE_PATH =
  /^\/ex\/jira\/[^/]+\/rest\/api\/\d+\/issue\/(\d+)\/?$/;

/**
 * Turunkan URL halaman browse issue dari self link Jira.
 * Format tujuan: {origin}/browse/{key}.
 *
 * Validasi: protokol https, tanpa kredensial/port non-standar, pola path
 * endpoint issue, dan id issue pada path harus cocok dengan id mapping.
 * - Self berbasis situs (*.atlassian.net) → origin dari self itu sendiri.
 * - Self gateway (api.atlassian.com) → origin dari `siteUrl` tepercaya.
 * Mengembalikan undefined jika tidak valid — jangan pernah tautan palsu.
 */
export function browseUrlFromSelf(
  self: string | undefined,
  key: string,
  id: string,
  siteUrl?: string,
): string | undefined {
  if (!self) return undefined;
  try {
    const url = new URL(self);
    if (url.protocol !== 'https:') return undefined;
    if (url.username !== '' || url.password !== '' || url.port !== '') {
      return undefined;
    }

    let origin: string | undefined;
    if (isTrustedJiraHost(url.hostname)) {
      const match = url.pathname.match(SITE_ISSUE_PATH);
      if (match && match[1] === id) origin = url.origin;
    } else if (url.hostname === 'api.atlassian.com') {
      const match = url.pathname.match(GATEWAY_ISSUE_PATH);
      if (match && match[1] === id && siteUrl) {
        origin = trustedHttpsOrigin(siteUrl);
      }
    }

    if (!origin) return undefined;
    return `${origin}/browse/${encodeURIComponent(key)}`;
  } catch {
    return undefined;
  }
}

/** Pola issue key Jira standar, mis. "KAN-123". */
const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]*-\d+$/;

/**
 * Fallback browse URL dari origin situs tepercaya + issue key Jira.
 * Digunakan backend ketika self link tidak dapat ditafsirkan — origin
 * tetap tervalidasi (*.atlassian.net, https, tanpa kredensial/port)
 * dan key wajib cocok pola issue Jira, jadi bukan tautan karangan.
 */
export function browseUrlFromSite(
  key: string,
  siteUrl?: string,
): string | undefined {
  if (!siteUrl || !ISSUE_KEY_PATTERN.test(key)) return undefined;
  const origin = trustedHttpsOrigin(siteUrl);
  if (!origin) return undefined;
  return `${origin}/browse/${encodeURIComponent(key)}`;
}

/**
 * Parse estimasi waktu Jira menjadi detik.
 * Mendukung format string Jira ("2h 30m", "1d", "1w 2d") dan ISO-8601
 * duration ("PT2H30M"). Mengembalikan null jika tidak dapat diparse.
 */
export function parseJiraTimeEstimate(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value !== 'string' || value.trim() === '') return null;

  const str = value.trim();

  // ISO-8601 duration: PnDTnHnMnS / PTnHnMnS
  const iso = str.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (iso && (iso[1] || iso[2] || iso[3] || iso[4])) {
    const days = Number(iso[1] ?? 0);
    const hours = Number(iso[2] ?? 0);
    const minutes = Number(iso[3] ?? 0);
    const seconds = Number(iso[4] ?? 0);
    return days * 86400 + hours * 3600 + minutes * 60 + seconds;
  }

  // Format Jira natural: "2h 30m", "1d 4h", "45m", "1w"
  const jiraPattern = /(\d+(?:\.\d+)?)\s*([wdhms])/gi;
  let total = 0;
  let matched = false;
  let m: RegExpExecArray | null;
  while ((m = jiraPattern.exec(str)) !== null) {
    matched = true;
    const n = parseFloat(m[1]);
    switch (m[2].toLowerCase()) {
      case 'w': total += n * 7 * 86400; break;
      case 'd': total += n * 86400; break;
      case 'h': total += n * 3600; break;
      case 'm': total += n * 60; break;
      case 's': total += n; break;
    }
  }
  return matched ? Math.round(total) : null;
}

function mapAssignee(raw: RawAssignee | null | undefined): JiraAssignee | null {
  if (!raw || !raw.accountId) return null;
  return {
    accountId: raw.accountId,
    displayName: raw.displayName ?? raw.accountId,
    avatarUrl: raw.avatarUrls?.['48x48'] ?? raw.avatarUrls?.['32x32'],
    active: raw.active,
  };
}

/**
 * Petakan satu issue Jira mentah → JiraIssueRecord.
 * storyPointsFieldId = ID field Story Points terdeteksi (boleh null).
 * Nilai yang tidak tersedia tetap null — tidak pernah menjadi 0.
 */
export function mapIssue(
  raw: RawIssue,
  storyPointsFieldId: string | null,
  siteUrl?: string,
): JiraIssueRecord | null {
  if (!raw.id || !raw.key || !raw.fields) return null;
  const f = raw.fields;

  const spValue = storyPointsFieldId ? f[storyPointsFieldId] : undefined;
  const storyPoints =
    typeof spValue === 'number' && Number.isFinite(spValue) ? spValue : null;

  const estimateSeconds =
    f.timetracking?.originalEstimateSeconds !== undefined
      ? f.timetracking.originalEstimateSeconds
      : parseJiraTimeEstimate(f.timetracking?.originalEstimate);

  return {
    id: raw.id,
    key: raw.key,
    summary: f.summary ?? '',
    status: f.status?.name ?? 'Unknown',
    statusCategory: f.status?.statusCategory?.key,
    priority: f.priority?.name,
    assignee: mapAssignee(f.assignee),
    projectId: f.project?.id ?? '',
    projectKey: f.project?.key ?? '',
    issueType: f.issuetype?.name ?? 'Unknown',
    resolution: f.resolution?.name ?? null,
    storyPoints,
    originalEstimateSeconds: estimateSeconds,
    created: f.created,
    updated: f.updated,
    browseUrl:
      browseUrlFromSelf(raw.self, raw.key, raw.id, siteUrl) ??
      browseUrlFromSite(raw.key, siteUrl),
  };
}

// ---------- Field metadata / Story Points detection ----------

/**
 * Deteksi field Story Points dari metadata field Jira.
 * Heuristik: nama mengandung "story point"/"story points" (case-insensitive).
 * Tidak pernah mengasumsikan ID tertentu — setiap situs bisa berbeda.
 */
export function detectStoryPointsField(
  fields: JiraFieldMeta[],
): StoryPointsFieldDetection {
  const candidates = fields
    .filter((f) => /story\s*points?/i.test(f.name ?? ''))
    .map((f) => ({ id: f.id, name: f.name }));

  // Prioritaskan kandidat bertipe number (Story Points adalah numerik)
  const selected =
    candidates.find((c) => {
      const meta = fields.find((f) => f.id === c.id);
      return meta?.schema?.type === 'number';
    }) ?? candidates[0] ?? null;

  return { selected, candidates };
}

// ---------- Ekstraksi array dari response paginasi ----------

export function extractValues<T>(json: unknown, key = 'values'): T[] {
  if (!json || typeof json !== 'object') return [];
  const arr = (json as Record<string, unknown>)[key];
  return Array.isArray(arr) ? (arr as T[]) : [];
}
