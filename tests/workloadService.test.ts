import { describe, expect, it, vi } from 'vitest';
import type { Route } from '@forge/api';
import {
  getSprintRecommendations,
  getSprintWorkload,
} from '../src/services/workloadService';
import { JiraApiError, type JiraClient } from '../src/services/jiraClient';
import { defaultSettings, type AppSettings } from '../src/shared/types';

const spFieldMeta = [
  { id: 'customfield_10016', name: 'Story Points', schema: { type: 'number' } },
];

function issue(id: string, key: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    key,
    fields: {
      summary: `Issue ${key}`,
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      project: { id: '10000', key: 'PROJ' },
      issuetype: { name: 'Story' },
      resolution: null,
      assignee: { accountId: 'acc-1', displayName: 'Alice' },
      timetracking: {},
      customfield_10016: 5,
      ...fields,
    },
  };
}

function clientWithIssues(issues: unknown[]): JiraClient {
  return {
    get: vi.fn(async (jiraRoute: Route) => {
      const path = jiraRoute.value;
      if (path.includes('/rest/api/3/field')) return spFieldMeta;
      if (path.includes('/issue?')) {
        return { issues, isLast: true, nextPageToken: null };
      }
      throw new JiraApiError(`no mock for ${path}`, 404, 'not-found');
    }),
  };
}

const deps = (settings: AppSettings = defaultSettings()) => ({
  fieldCache: null,
  loadSettings: vi.fn(async () => settings),
});

describe('getSprintWorkload', () => {
  it('sprintId tidak valid → invalid-input tanpa request', async () => {
    const client = clientWithIssues([]);
    const result = await getSprintWorkload(client, 0, deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('invalid-input');
    expect(client.get).not.toHaveBeenCalled();
  });

  it('end-to-end mock: report berisi member + mode points', async () => {
    const client = clientWithIssues([issue('1', 'PROJ-1'), issue('2', 'PROJ-2')]);
    const result = await getSprintWorkload(client, 42, deps());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.estimationMode).toBe('points');
      expect(result.data.members).toHaveLength(1);
      expect(result.data.members[0].workload).toBe(10);
      expect(result.data.sprintId).toBe(42);
    }
  });

  it('kapasitas dari settings mengalir ke report', async () => {
    const settings = defaultSettings();
    settings.capacity['42'] = {
      'acc-1': { capacity: 20, isSuggested: false },
    };
    const client = clientWithIssues([issue('1', 'PROJ-1')]);
    const result = await getSprintWorkload(client, 42, deps(settings));
    expect(result.ok).toBe(true);
    if (result.ok) {
      const m = result.data.members[0];
      expect(m.capacity).toBe(20);
      expect(m.capacityConfigured).toBe(true);
      expect(m.utilizationPercent).toBeCloseTo(25, 5);
    }
  });

  it('override storyPointsFieldId dari config → refetch dengan field tsb', async () => {
    const settings = defaultSettings();
    settings.estimation['10000'] = {
      mode: 'points',
      storyPointsFieldId: 'customfield_99999',
    };
    const seenFields: string[] = [];
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) return spFieldMeta;
        const match = path.match(/fields=([^&]+)/);
        if (match) seenFields.push(decodeURIComponent(match[1]));
        if (path.includes('/issue?')) return { issues: [issue('1', 'P-1')], isLast: true };
        throw new JiraApiError('no mock', 404);
      }),
    };
    const result = await getSprintWorkload(client, 5, deps(settings));
    expect(result.ok).toBe(true);
    // Pass kedua harus meminta customfield_99999 di parameter fields.
    expect(seenFields.some((f) => f.includes('customfield_99999'))).toBe(true);
  });

  it('error Jira diteruskan sebagai ServiceResult gagal', async () => {
    const client: JiraClient = {
      get: vi.fn(async () => {
        throw new JiraApiError('forbidden', 403, 'forbidden');
      }),
    };
    const result = await getSprintWorkload(client, 1, deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('forbidden');
  });
});

describe('getSprintRecommendations', () => {
  /** Settings: acc-1 kapasitas 10 (overloaded 100%), acc-2 kapasitas 20. */
  const recSettings = () => {
    const s = defaultSettings();
    s.capacity['42'] = {
      'acc-1': { capacity: 10, isSuggested: false },
      'acc-2': { capacity: 20, isSuggested: false },
    };
    return s;
  };

  /**
   * acc-1 overloaded (10/10=100%), acc-2 longgar (1/20), PROJ-3 unassigned.
   * acc-2 wajib punya issue agar terdaftar sebagai member.
   */
  const recIssues = () => [
    issue('1', 'PROJ-1'),
    issue('2', 'PROJ-2'),
    issue('3', 'PROJ-3', { assignee: null }),
    issue('4', 'PROJ-4', {
      assignee: { accountId: 'acc-2', displayName: 'Bob' },
      customfield_10016: 1,
    }),
  ];

  it('end-to-end: rekomendasi dihasilkan, unassigned diprioritaskan', async () => {
    const client = clientWithIssues(recIssues());
    const result = await getSprintRecommendations(client, 42, deps(recSettings()));
    expect(result.ok).toBe(true);
    if (result.ok) {
      const r = result.data;
      expect(r.partialData).toBe(false);
      expect(r.estimationUnit).toBe('story points');
      expect(r.maxRecommendations).toBe(5);
      // Unassigned dulu, lalu issue overloaded; PROJ-2 skipped karena
      // sumber sudah turun di bawah ambang setelah PROJ-1 dipindah.
      expect(r.recommendations.map((x) => x.issueKey)).toEqual([
        'PROJ-3',
        'PROJ-1',
      ]);
      expect(r.recommendations[0].fromMember).toBeNull();
      expect(r.recommendations[0].toMember.accountId).toBe('acc-2');
      expect(r.recommendations[1].fromMember?.accountId).toBe('acc-1');
      expect(r.skipped).toEqual([
        { issueKey: 'PROJ-2', reason: 'sumber-tidak-lagi-overload' },
      ]);
    }
  });

  it('sprintId tidak valid → invalid-input tanpa request', async () => {
    const client = clientWithIssues([]);
    const result = await getSprintRecommendations(client, -3, deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('invalid-input');
    expect(client.get).not.toHaveBeenCalled();
  });

  it('loadSettings gagal → storage-error', async () => {
    const client = clientWithIssues(recIssues());
    const result = await getSprintRecommendations(client, 42, {
      fieldCache: null,
      loadSettings: vi.fn(async () => {
        throw new Error('storage down');
      }),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('storage-error');
  });

  it('error Jira diteruskan sebagai ServiceResult gagal', async () => {
    const client: JiraClient = {
      get: vi.fn(async () => {
        throw new JiraApiError('forbidden', 403, 'forbidden');
      }),
    };
    const result = await getSprintRecommendations(client, 1, deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('forbidden');
  });

  it('sprint tanpa overload/unassigned → output valid kosong', async () => {
    const settings = defaultSettings();
    settings.capacity['42'] = {
      'acc-1': { capacity: 20, isSuggested: false },
    };
    const client = clientWithIssues([issue('1', 'PROJ-1')]);
    const result = await getSprintRecommendations(client, 42, deps(settings));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.recommendations).toEqual([]);
      expect(result.data.skipped).toEqual([]);
      expect(result.data.partialData).toBe(false);
    }
  });

  it('pagination tidak lengkap → partialData true', async () => {
    // Mode nextPageToken: token berulang → stoppedReason empty-next-token.
    const responses = [
      { issues: recIssues(), nextPageToken: 'tok-1' },
      { issues: [], nextPageToken: 'tok-1' },
    ];
    let call = 0;
    const client: JiraClient = {
      get: vi.fn(async (jiraRoute: Route) => {
        const path = jiraRoute.value;
        if (path.includes('/rest/api/3/field')) return spFieldMeta;
        if (path.includes('/issue?')) {
          return responses[Math.min(call++, responses.length - 1)];
        }
        throw new JiraApiError(`no mock for ${path}`, 404, 'not-found');
      }),
    };
    const result = await getSprintRecommendations(
      client,
      42,
      deps(recSettings()),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.partialData).toBe(true);
      // Rekomendasi tetap dihasilkan dari data parsial.
      expect(result.data.recommendations.length).toBeGreaterThan(0);
    }
  });

  it('opsi maxRecommendations diteruskan ke algoritma', async () => {
    const client = clientWithIssues(recIssues());
    const result = await getSprintRecommendations(
      client,
      42,
      deps(recSettings()),
      { maxRecommendations: 1 },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.maxRecommendations).toBe(1);
      expect(result.data.recommendations).toHaveLength(1);
      expect(result.data.recommendations[0].issueKey).toBe('PROJ-3');
    }
  });
});

describe('storage error handling', () => {
  it('loadSettings gagal → ServiceResult storage-error (bukan throw)', async () => {
    const client = clientWithIssues([issue('1', 'P-1')]);
    const result = await getSprintWorkload(client, 1, {
      fieldCache: null,
      loadSettings: vi.fn(async () => {
        throw new Error('Request principal is not authorized');
      }),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('storage-error');
      expect(result.error.message).toContain('not authorized');
    }
  });
});
