import { buildSprintAnalysis } from '../../../src/shared/analysis';
import type { JiraAssignee, JiraIssueRecord, SprintIssuesData } from '../../../src/shared/jiraTypes';
import { buildRecommendations } from '../../../src/shared/recommendations';
import { sanitizeAppSettings } from '../../../src/shared/settingsOps';
import { defaultSettings } from '../../../src/shared/types';
import { buildWorkloadReport } from '../../../src/shared/workload';

const project = { id: '101', key: 'DEMO', name: 'Checkout' };
const sprint = { id: 12, name: 'Sprint 12 (synthetic data)', state: 'active' };
const field = { id: 'customfield_10016', name: 'Story Points' };
const nadia = { accountId: 'nadia', displayName: 'Nadia' };
const bima = { accountId: 'bima', displayName: 'Bima' };
const sari = { accountId: 'sari', displayName: 'Sari' };

function issue(id: number, summary: string, assignee: JiraAssignee | null, points: number): JiraIssueRecord {
  return {
    id: String(id), key: `DEMO-${id}`, summary, assignee,
    projectId: project.id, projectKey: project.key, issueType: 'Story',
    status: 'To Do', statusCategory: 'new', resolution: null,
    storyPoints: points, originalEstimateSeconds: points * 3600,
  };
}

const issues = [
  issue(1, 'Prevent duplicate payments', nadia, 8),
  issue(2, 'Validate promo codes', nadia, 5),
  issue(3, 'Display shipping costs', bima, 2),
  issue(4, 'Sync inventory at checkout', sari, 8),
  issue(5, 'Email the receipt', null, 2),
];
const data: SprintIssuesData = {
  issues, complete: true, pagesFetched: 1, uniqueIssues: issues.length,
  rawRecords: issues.length, storyPointsField: field,
};
let settings = defaultSettings();
settings.capacity[sprint.id] = Object.fromEntries(
  [nadia, bima, sari].map(({ accountId }) => [accountId, { capacity: 10, isSuggested: false }]),
);

// No issue URLs or external navigation in the synthetic dataset.
export const view = { getContext: async () => ({}) };
export const NavigationTarget = { Issue: 'issue' };
export const router = { open: async () => undefined };

export async function invoke(key: string, payload?: unknown) {
  switch (key) {
    case 'getAppInfo': return { name: 'Demo', version: 'local', description: 'Data sintetis' };
    case 'getBootstrap': return { ok: true, data: [project] };
    case 'getBoards': return { ok: true, data: [{ id: 1, name: 'Checkout', type: 'scrum' }] };
    case 'getSprints': return { ok: true, data: [sprint] };
    case 'getStoryPointsField': return { ok: true, data: { selected: field, candidates: [field] } };
    case 'getSettings': return structuredClone(settings);
    case 'setSettings': {
      const result = sanitizeAppSettings(payload);
      if (!result.ok) throw new Error('Pengaturan demo tidak valid.');
      settings = result.settings;
      return;
    }
    case 'getSprintIssues': return { ok: true, data };
    case 'getSprintWorkload':
    case 'getSprintAnalysis':
    case 'getSprintRecommendations': {
      const report = buildWorkloadReport(data, settings, sprint.id);
      if (key === 'getSprintWorkload') return { ok: true, data: report };
      const analysis = buildSprintAnalysis(report, settings.thresholds);
      return { ok: true, data: key === 'getSprintAnalysis' ? analysis : buildRecommendations(analysis) };
    }
    default: throw new Error(`Resolver demo tidak tersedia: ${key}`);
  }
}
