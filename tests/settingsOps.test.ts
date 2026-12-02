import { describe, expect, it } from 'vitest';
import { removeCapacityOverride } from '../src/shared/settingsOps';
import { buildWorkloadReport } from '../src/shared/workload';
import { buildSprintAnalysis } from '../src/shared/analysis';
import type {
  JiraIssueRecord,
  SprintIssuesData,
} from '../src/shared/jiraTypes';
import { defaultSettings, type AppSettings } from '../src/shared/types';

// ---------- helpers ----------

function issue(
  partial: Partial<JiraIssueRecord> & { id: string; key: string },
): JiraIssueRecord {
  return {
    summary: `Summary ${partial.key}`,
    status: 'In Progress',
    statusCategory: 'indeterminate',
    assignee: { accountId: 'acc-1', displayName: 'Alice' },
    projectId: '10000',
    projectKey: 'PROJ',
    issueType: 'Story',
    resolution: null,
    storyPoints: null,
    originalEstimateSeconds: null,
    ...partial,
  };
}

function sprintData(issues: JiraIssueRecord[]): SprintIssuesData {
  return {
    issues,
    complete: true,
    pagesFetched: 1,
    uniqueIssues: issues.length,
    rawRecords: issues.length,
    storyPointsField: { id: 'customfield_10016', name: 'Story Points' },
  };
}

const TWO_MEMBER_ISSUES = [
  issue({ id: 'i1', key: 'P-1', storyPoints: 8 }),
  issue({
    id: 'i2',
    key: 'P-2',
    storyPoints: 4,
    assignee: { accountId: 'acc-2', displayName: 'Bob' },
  }),
];

describe('removeCapacityOverride', () => {
  const baseSettings = (): AppSettings => ({
    ...defaultSettings(),
    capacity: {
      '5': {
        'acc-1': { capacity: 10, isSuggested: false },
        'acc-2': { capacity: 6, isSuggested: false },
      },
      '7': {
        'acc-1': { capacity: 20, isSuggested: false },
      },
    },
  });

  it('menghapus hanya anggota target pada sprint aktif', () => {
    const next = removeCapacityOverride(baseSettings(), 5, 'acc-1');
    expect(next.capacity['5']).toEqual({
      'acc-2': { capacity: 6, isSuggested: false },
    });
    expect(next.capacity['7']).toEqual({
      'acc-1': { capacity: 20, isSuggested: false },
    });
  });

  it('anggota lain dan sprint lain tidak berubah', () => {
    const before = baseSettings();
    const next = removeCapacityOverride(before, 5, 'acc-1');
    expect(next.capacity['5']?.['acc-2']).toEqual(
      before.capacity['5']?.['acc-2'],
    );
    expect(next.capacity['7']).toEqual(before.capacity['7']);
    expect(next.estimation).toEqual(before.estimation);
    expect(next.thresholds).toEqual(before.thresholds);
  });

  it('key sprint dihapus jika tidak ada sisa kapasitas', () => {
    const settings: AppSettings = {
      ...defaultSettings(),
      capacity: { '5': { 'acc-1': { capacity: 10, isSuggested: false } } },
    };
    const next = removeCapacityOverride(settings, 5, 'acc-1');
    expect('5' in next.capacity).toBe(false);
  });

  it('target tidak ada → settings dikembalikan apa adanya', () => {
    const before = baseSettings();
    expect(removeCapacityOverride(before, 5, 'acc-9')).toBe(before);
    expect(removeCapacityOverride(before, 99, 'acc-1')).toBe(before);
  });

  it('tidak memutasi settings input', () => {
    const before = baseSettings();
    const snapshot = JSON.parse(JSON.stringify(before));
    removeCapacityOverride(before, 5, 'acc-1');
    expect(before).toEqual(snapshot);
  });
});

describe('fallback ke kapasitas saran setelah reset', () => {
  it('anggota yang di-reset kembali ke suggested + klasifikasi bertanda saran', () => {
    // Kondisi awal: acc-1 manual 10 (util 80%), acc-2 manual 6 (util 66.7%).
    const settings = {
      ...defaultSettings(),
      capacity: {
        '5': {
          'acc-1': { capacity: 10, isSuggested: false },
          'acc-2': { capacity: 6, isSuggested: false },
        },
      },
    };
    const before = buildSprintAnalysis(
      buildWorkloadReport(sprintData(TWO_MEMBER_ISSUES), settings, 5),
      settings.thresholds,
    );
    const aliceBefore = before.members.find((m) => m.accountId === 'acc-1')!;
    expect(aliceBefore.capacityConfigured).toBe(true);
    expect(aliceBefore.classificationIsSuggested).toBe(false);

    // Reset acc-1 → kembali ke suggested (total 12 / 2 member = 6).
    const afterSettings = removeCapacityOverride(settings, 5, 'acc-1');
    const after = buildSprintAnalysis(
      buildWorkloadReport(sprintData(TWO_MEMBER_ISSUES), afterSettings, 5),
      afterSettings.thresholds,
    );
    const aliceAfter = after.members.find((m) => m.accountId === 'acc-1')!;
    expect(aliceAfter.capacityConfigured).toBe(false);
    expect(aliceAfter.capacityIsSuggested).toBe(true);
    expect(aliceAfter.capacity).toBe(6);
    // 8/6 = 133.3% → overloaded, tapi bertanda suggested.
    expect(aliceAfter.classification).toBe('overloaded');
    expect(aliceAfter.classificationIsSuggested).toBe(true);
    // acc-2 tetap manual — tidak terpengaruh reset.
    const bobAfter = after.members.find((m) => m.accountId === 'acc-2')!;
    expect(bobAfter.capacityConfigured).toBe(true);
    expect(bobAfter.capacityIsSuggested).toBe(false);
  });
});
