import { describe, expect, it, vi } from 'vitest';
import type { Route } from '@forge/api';
import {
  getBoards,
  getProjects,
  getSprintIssues,
  getSprints,
  getStoryPointsField,
} from '../src/services/jiraService';
import { JiraApiError, type JiraClient } from '../src/services/jiraClient';
import type { StoryPointsFieldDetection } from '../src/shared/jiraTypes';

/** Ambil string path+query dari argumen Route yang diterima mock client. */
function routeValue(call: unknown[]): string {
  return (call[0] as Route).value;
}

function clientReturning(pages: Record<string, unknown>): JiraClient {
  return {
    get: vi.fn(async (jiraRoute: Route) => {
      const path = jiraRoute.value;
      for (const [pattern, body] of Object.entries(pages)) {
        if (path.includes(pattern)) return body;
      }
      throw new JiraApiError(`no mock for ${path}`, 404, 'not-found');
    }),
  };
}

const projectSearchPage = (values: unknown[], isLast = true) => ({
  values,
  startAt: 0,
  maxResults: 50,
  total: values.length,
  isLast,
});

const issue = (id: string, key: string, extra: Record<string, unknown> = {}) => ({
  id,
  key,
  fields: {
    summary: `Issue ${key}`,
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    project: { id: '10000', key: 'PROJ' },
    issuetype: { name: 'Story' },
    resolution: null,
    assignee: { accountId: 'acc-1', displayName: 'Alice' },
    timetracking: {},
    ...extra,
  },
});

describe('getProjects', () => {
  it('mengembalikan proyek terpetakan', async () => {
    const client = clientReturning({
      '/rest/api/3/project/search': projectSearchPage([
        { id: '1', key: 'PROJ', name: 'Project', projectTypeKey: 'software' },
      ]),
    });
    const result = await getProjects(client);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(1);
      expect(result.data[0].key).toBe('PROJ');
    }
  });

  it('list kosong → array kosong (bukan error)', async () => {
    const client = clientReturning({
      '/rest/api/3/project/search': projectSearchPage([]),
    });
    const result = await getProjects(client);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual([]);
  });

  it('error API → ServiceResult gagal dengan kode', async () => {
    const client: JiraClient = {
      get: vi.fn(async () => {
        throw new JiraApiError('forbidden', 403, 'forbidden');
      }),
    };
    const result = await getProjects(client);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('forbidden');
  });
});

describe('getBoards', () => {
  it('memetakan boards dan encode projectKeyOrId', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board': {
        values: [{ id: 1, name: 'Scrum Board', type: 'scrum' }],
        isLast: true,
      },
    });
    const result = await getBoards(client, 'PROJ KEY');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data[0].type).toBe('scrum');
    }
    const mockedGet = vi.mocked(client.get);
    expect(mockedGet.mock.calls.some((c) => routeValue(c).includes('projectKeyOrId=PROJ%20KEY'))).toBe(true);
  });

  it('board kosong → array kosong', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board': { values: [], isLast: true },
    });
    const result = await getBoards(client, 'PROJ');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual([]);
  });
});

describe('getSprints', () => {
  it('memetakan sprint dengan state filter', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board/5/sprint': {
        values: [
          { id: 11, name: 'Sprint 1', state: 'active', startDate: '2026-01-01' },
          { id: 12, name: 'Sprint 2', state: 'future' },
        ],
        isLast: true,
      },
    });
    const result = await getSprints(client, 5, ['active', 'future']);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(2);
      expect(result.data[0].state).toBe('active');
    }
    const mockedGet = vi.mocked(client.get);
    expect(mockedGet.mock.calls.some((c) => routeValue(c).includes('state=active%2Cfuture'))).toBe(true);
  });

  it('board tanpa sprint → array kosong', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board/9/sprint': { values: [], isLast: true },
    });
    const result = await getSprints(client, 9);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual([]);
  });
});

describe('getStoryPointsField', () => {
  it('mendeteksi field story points dari /rest/api/3/field', async () => {
    const client = clientReturning({
      '/rest/api/3/field': [
        { id: 'summary', name: 'Summary', schema: { type: 'string' } },
        { id: 'customfield_10016', name: 'Story Points', schema: { type: 'number' } },
      ],
    });
    const result = await getStoryPointsField(client);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.selected?.id).toBe('customfield_10016');
  });

  it('tidak ada field → selected null (bukan error)', async () => {
    const client = clientReturning({
      '/rest/api/3/field': [{ id: 'summary', name: 'Summary' }],
    });
    const result = await getStoryPointsField(client);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.selected).toBeNull();
  });

  it('cache: pakai cache jika tersedia dan valid', async () => {
    const cached: StoryPointsFieldDetection = {
      selected: { id: 'cf_cached', name: 'Story Points' },
      candidates: [{ id: 'cf_cached', name: 'Story Points' }],
    };
    const client = clientReturning({});
    const cache = { get: vi.fn(async () => cached), set: vi.fn(async () => {}) };
    const result = await getStoryPointsField(client, cache);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.selected?.id).toBe('cf_cached');
    expect(client.get).not.toHaveBeenCalled();
  });
});

describe('getSprintIssues', () => {
  const fieldsPage = [
    { id: 'customfield_10016', name: 'Story Points', schema: { type: 'number' } },
  ];

  it('legacy pagination: menggabungkan halaman + dedup by id', async () => {
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) return fieldsPage;
        if (path.includes('startAt=0')) {
          return {
            issues: [issue('1', 'PROJ-1'), issue('2', 'PROJ-2')],
            isLast: false,
          };
        }
        if (path.includes('startAt=100')) {
          return {
            issues: [issue('2', 'PROJ-2'), issue('3', 'PROJ-3')], // duplikat id 2
            isLast: true,
          };
        }
        throw new JiraApiError('unexpected', 404);
      }),
    };
    const result = await getSprintIssues(client, 42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.complete).toBe(true);
      expect(result.data.uniqueIssues).toBe(3);
      expect(result.data.rawRecords).toBe(4);
      expect(result.data.issues.map((i) => i.key)).toEqual(['PROJ-1', 'PROJ-2', 'PROJ-3']);
      expect(result.data.storyPointsField?.id).toBe('customfield_10016');
    }
  });

  it('enhanced pagination: mengikuti nextPageToken', async () => {
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) return fieldsPage;
        if (path.includes('nextPageToken=tok2')) {
          return { issues: [issue('3', 'PROJ-3')], nextPageToken: null };
        }
        if (path.includes('nextPageToken=tok1')) {
          return { issues: [issue('2', 'PROJ-2')], nextPageToken: 'tok2' };
        }
        return { issues: [issue('1', 'PROJ-1')], nextPageToken: 'tok1' };
      }),
    };
    const result = await getSprintIssues(client, 42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.complete).toBe(true);
      expect(result.data.uniqueIssues).toBe(3);
      expect(result.data.pagesFetched).toBe(3);
    }
  });

  it('issue tanpa assignee/story points/estimate → null fields', async () => {
    const bare = {
      id: '9',
      key: 'PROJ-9',
      fields: {
        summary: 'Bare',
        status: { name: 'Open' },
        project: { id: '1', key: 'PROJ' },
        issuetype: { name: 'Task' },
      },
    };
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) return [];
        return { issues: [bare], isLast: true };
      }),
    };
    const result = await getSprintIssues(client, 1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const i = result.data.issues[0];
      expect(i.assignee).toBeNull();
      expect(i.storyPoints).toBeNull();
      expect(i.originalEstimateSeconds).toBeNull();
      expect(i.resolution).toBeNull();
    }
  });

  it('error di tengah pagination → complete=false + issues parsial tetap ada', async () => {
    let page = 0;
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) return fieldsPage;
        page += 1;
        if (page === 1) return { issues: [issue('1', 'P-1')], isLast: false };
        throw new JiraApiError('boom', 500);
      }),
    };
    const result = await getSprintIssues(client, 1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.complete).toBe(false);
      expect(result.data.stoppedReason).toBe('error');
      expect(result.data.issues).toHaveLength(1);
    }
  });
});

// ---------- Route construction regression (Forge safe-route) ----------
// Route harus dibangun via tagged template `route` — string path utuh
// tidak boleh diinterpolasi (Forge menolak "path manipulation").

describe('route construction', () => {
  it('project search memakai route template dengan query pagination', async () => {
    const client = clientReturning({
      '/rest/api/3/project/search': projectSearchPage([]),
    });
    await getProjects(client);
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes[0]).toContain('/rest/api/3/project/search?');
    expect(routes[0]).toContain('maxResults=50');
    expect(routes[0]).toContain('startAt=0');
  });

  it('board lookup meng-encode projectKeyOrId di query, bukan path', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board': { values: [], isLast: true },
    });
    await getBoards(client, 'A B&C');
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes[0]).toContain('/rest/agile/1.0/board?');
    expect(routes[0]).toContain('projectKeyOrId=A%20B%26C');
    expect(routes[0]).toContain('includePrivate=true');
  });

  it('sprint lookup menginterpolasi boardId sebagai segmen path', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board/5/sprint': { values: [], isLast: true },
    });
    await getSprints(client, 5);
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes[0]).toContain('/rest/agile/1.0/board/5/sprint?');
    expect(routes[0]).toContain('maxResults=100');
  });

  it('sprint lookup dengan state filter mengirim state ter-encode', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board/5/sprint': { values: [], isLast: true },
    });
    await getSprints(client, 5, ['active']);
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes[0]).toContain('state=active');
  });

  it('sprint issues menyertakan fields dan nextPageToken ter-encode', async () => {
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) {
          return [{ id: 'customfield_10016', name: 'Story Points', schema: { type: 'number' } }];
        }
        if (path.includes('nextPageToken=tok%2F1')) {
          return { issues: [], nextPageToken: null };
        }
        return { issues: [issue('1', 'P-1')], nextPageToken: 'tok/1' };
      }),
    };
    const result = await getSprintIssues(client, 7);
    expect(result.ok).toBe(true);
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    const issueRoutes = routes.filter((r) => r.includes('/issue?'));
    expect(issueRoutes[0]).toContain('/rest/agile/1.0/sprint/7/issue?');
    expect(issueRoutes[0]).toContain('fields=');
    expect(issueRoutes[0]).toContain('customfield_10016');
    // Token mengandung '/' → harus ter-encode, bukan merusak struktur route.
    expect(issueRoutes[1]).toContain('nextPageToken=tok%2F1');
  });

  it('story points field memakai route tetap tanpa query', async () => {
    const client = clientReturning({
      '/rest/api/3/field': [],
    });
    await getStoryPointsField(client);
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes[0]).toBe('/rest/api/3/field');
  });

  it('boardId dengan karakter path manipulation ditolak sebelum request', async () => {
    const client = clientReturning({});
    const result = await getSprints(client, '5/../admin' as unknown as number);
    expect(result.ok).toBe(false);
    expect(client.get).not.toHaveBeenCalled();
  });

  it('sprintId dengan karakter path manipulation ditolak sebelum request', async () => {
    const client = clientReturning({});
    const result = await getSprintIssues(client, '1?x=1' as unknown as number);
    expect(result.ok).toBe(false);
    // Field metadata boleh terpanggil dulu; request issue tidak boleh terkirim.
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes.every((r) => !r.includes('/sprint/'))).toBe(true);
  });
});

// ---------- Input validation regression (projectKeyOrId undefined fix) ----------

describe('input validation', () => {
  it('getBoards dengan projectKeyOrId kosong → invalid-input, tanpa request Jira', async () => {
    const client = clientReturning({});
    for (const bad of ['', '   ', undefined, null] as unknown[]) {
      const result = await getBoards(client, bad as string);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('invalid-input');
    }
    expect(client.get).not.toHaveBeenCalled();
  });

  it('getBoards dengan key KAN meneruskan projectKeyOrId=KAN ke route', async () => {
    const client = clientReturning({
      '/rest/agile/1.0/board': {
        values: [{ id: 3, name: 'KAN Board', type: 'scrum' }],
        isLast: true,
      },
    });
    const result = await getBoards(client, 'KAN');
    expect(result.ok).toBe(true);
    const routes = vi.mocked(client.get).mock.calls.map(routeValue);
    expect(routes[0]).toContain('projectKeyOrId=KAN');
    expect(routes[0]).not.toContain('undefined');
  });

  it('getSprints dengan boardId tidak valid → invalid-input, tanpa request Jira', async () => {
    const client = clientReturning({});
    for (const bad of [0, -1, 1.5, NaN, '5' as unknown as number, undefined as unknown as number]) {
      const result = await getSprints(client, bad);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('invalid-input');
    }
    expect(client.get).not.toHaveBeenCalled();
  });

  it('getSprintIssues dengan sprintId tidak valid → invalid-input', async () => {
    const client = clientReturning({});
    const result = await getSprintIssues(client, undefined as unknown as number);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('invalid-input');
    expect(client.get).not.toHaveBeenCalled();
  });
});

// ---------- Error mapping end-to-end (Stage 7a) ----------
// JiraApiError tanpa code eksplisit menurunkan code dari status HTTP
// via classifyJiraStatus — test ini membuktikan mapping status→kode
// sampai ke ServiceResult yang diterima frontend.
describe('error mapping status → ServiceError', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [429, 'rate-limited'],
    [503, 'jira-api-error'],
  ] as const)(
    'HTTP %i → ServiceResult error.code "%s"',
    async (status, code) => {
      const client: JiraClient = {
        get: vi.fn(async () => {
          throw new JiraApiError(`HTTP ${status}`, status);
        }),
      };
      const result = await getProjects(client);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe(code);
        expect(result.error.status).toBe(status);
      }
    },
  );

  it('network exception → network-error', async () => {
    const client: JiraClient = {
      get: vi.fn(async () => {
        throw new Error('socket hangup');
      }),
    };
    const result = await getProjects(client);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('network-error');
      expect(result.error.message).toContain('socket hangup');
    }
  });

  it('non-Error throw → network-error dengan pesan string', async () => {
    const client: JiraClient = {
      get: vi.fn(async () => {
        throw 'koneksi putus';
      }),
    };
    const result = await getProjects(client);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('network-error');
  });
});
