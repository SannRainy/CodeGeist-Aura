import { expect, it } from 'vitest';
import { invoke } from '../static/codegeist-aura/src/demoBridge';
import type { AppSettings } from '../src/shared/types';
import { simulateMoves, sprintRisk, teamBalanceScore } from '../src/shared/dashboard';
import type { SprintAnalysis } from '../src/shared/analysis';
import type { RecommendationReport } from '../src/shared/recommendations';

it.each([
  [[], 130, 20, 1, 1, 62.2],
  [['DEMO-5'], 130, 40, 1, 0, 68.9],
  [['DEMO-2'], 80, 70, 0, 1, 95.6],
  [['DEMO-5', 'DEMO-2'], 80, 90, 0, 0, 95.6],
] as const)('simulates only selected issues %j', async (keys, nadia, bima, overloadedCount, unassignedCount, score) => {
  const { data: analysis } = await invoke('getSprintAnalysis', { sprintId: 12 }) as { data: SprintAnalysis };
  const { data } = await invoke('getSprintRecommendations', { sprintId: 12 }) as { data: RecommendationReport };
  const original = structuredClone(analysis);
  const selected = data.recommendations.filter(r => keys.some(key => key === r.issueKey));
  const result = simulateMoves(analysis, selected);
  expect(Object.fromEntries(result.utilization)).toEqual({ nadia, bima, sari: 80 });
  expect(result).toMatchObject({ overloadedCount, unassignedCount });
  expect(teamBalanceScore([...result.utilization.values()])).toBe(score);
  const risk = sprintRisk(analysis, result);
  expect(risk.level).toBe(overloadedCount ? 'high' : unassignedCount ? 'review' : 'clear');
  expect(risk.unassigned).toHaveLength(unassignedCount);
  expect(risk).toMatchObject({ demand: 25, teamCapacity: 30 });
  expect(analysis).toEqual(original);
});

it('projects both moves without reassigning issues and recalculates after a capacity edit', async () => {
  const settings = await invoke('getSettings') as AppSettings;
  const sprint = { sprintId: 12 };
  const before = structuredClone(await invoke('getSprintIssues', sprint));
  expect(await invoke('getSprintRecommendations', sprint)).toMatchObject({
    data: { recommendations: [
      { issueKey: 'DEMO-5', recipientUtilizationAfter: 40 },
      { issueKey: 'DEMO-2', recipientUtilizationBefore: 40, recipientUtilizationAfter: 90 },
    ] },
  });
  expect(await invoke('getSprintIssues', sprint)).toEqual(before);
  const edited = structuredClone(settings);
  edited.capacity[12].nadia.capacity = 15;
  expect(await invoke('getSprintAnalysis', sprint)).toMatchObject({ data: { overloadedCount: 1 } });
  try {
    await invoke('setSettings', edited);
    expect(await invoke('getSprintAnalysis', sprint)).toMatchObject({ data: { overloadedCount: 0 } });
  } finally {
    await invoke('setSettings', settings);
  }
});
