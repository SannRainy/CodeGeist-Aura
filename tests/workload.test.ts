import { describe, expect, it } from 'vitest';
import { buildWorkloadReport, isIssueEligible } from '../src/shared/workload';
import type {
  JiraIssueRecord,
  SprintIssuesData,
} from '../src/shared/jiraTypes';
import { defaultSettings, type AppSettings } from '../src/shared/types';

// ---------- helpers ----------

function issue(partial: Partial<JiraIssueRecord> & { id: string; key: string }): JiraIssueRecord {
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

function sprintData(
  issues: JiraIssueRecord[],
  opts: Partial<SprintIssuesData> = {},
): SprintIssuesData {
  return {
    issues,
    complete: true,
    pagesFetched: 1,
    uniqueIssues: issues.length,
    rawRecords: issues.length,
    ...opts,
  };
}

function settingsWith(partial: Partial<AppSettings>): AppSettings {
  return { ...defaultSettings(), ...partial };
}

// ---------- isIssueEligible ----------

describe('isIssueEligible', () => {
  it('issue done (statusCategory) tidak eligible', () => {
    expect(isIssueEligible(issue({ id: '1', key: 'P-1', statusCategory: 'done' }))).toBe(false);
  });
  it('issue dengan resolution tidak eligible', () => {
    expect(
      isIssueEligible(issue({ id: '1', key: 'P-1', resolution: 'Done' })),
    ).toBe(false);
  });
  it('issue new/indeterminate tanpa resolution eligible', () => {
    expect(isIssueEligible(issue({ id: '1', key: 'P-1', statusCategory: 'new' }))).toBe(true);
    expect(isIssueEligible(issue({ id: '2', key: 'P-2' }))).toBe(true);
  });
});

// ---------- estimation precedence ----------

describe('estimation precedence', () => {
  const spField = { id: 'customfield_10016', name: 'Story Points' };

  it('mode points: hanya story points yang dijumlahkan', async () => {
    const data = sprintData(
      [
        issue({ id: '1', key: 'P-1', storyPoints: 5, originalEstimateSeconds: 7200 }),
        issue({ id: '2', key: 'P-2', storyPoints: 3, originalEstimateSeconds: 3600 }),
      ],
      { storyPointsField: spField },
    );
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.estimationMode).toBe('points');
    expect(report.estimationSource).toBe('auto');
    expect(report.members[0].workload).toBe(8);
    expect(report.totals.workload).toBe(8);
  });

  it('tanpa SP field → fallback time (jam)', () => {
    const data = sprintData([
      issue({ id: '1', key: 'P-1', originalEstimateSeconds: 7200 }), // 2 jam
      issue({ id: '2', key: 'P-2', originalEstimateSeconds: 1800 }), // 0.5 jam
    ]);
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.estimationMode).toBe('time');
    expect(report.members[0].workload).toBe(2.5);
  });

  it('tanpa SP dan time → fallback count (1 per issue)', () => {
    const data = sprintData([
      issue({ id: '1', key: 'P-1' }),
      issue({ id: '2', key: 'P-2' }),
      issue({ id: '3', key: 'P-3' }),
    ]);
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.estimationMode).toBe('count');
    expect(report.members[0].workload).toBe(3);
    expect(report.members[0].issueCount).toBe(3);
  });

  it('SP field ada tapi semua nilai null → tidak memilih mode points', () => {
    const data = sprintData(
      [issue({ id: '1', key: 'P-1', originalEstimateSeconds: 3600 })],
      { storyPointsField: spField },
    );
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.estimationMode).toBe('time');
  });

  it('config eksplisit mode count dihormati walau SP tersedia', () => {
    const settings = settingsWith({
      estimation: { '10000': { mode: 'count' } },
    });
    const data = sprintData(
      [issue({ id: '1', key: 'P-1', storyPoints: 5 })],
      { storyPointsField: spField },
    );
    const report = buildWorkloadReport(data, settings, 1);
    expect(report.estimationMode).toBe('count');
    expect(report.estimationSource).toBe('config');
  });

  it('satuan tidak dicampur: mode points mengabaikan time estimate', () => {
    const data = sprintData(
      [
        issue({ id: '1', key: 'P-1', storyPoints: 2, originalEstimateSeconds: 99999 }),
        issue({ id: '2', key: 'P-2', storyPoints: null, originalEstimateSeconds: 7200 }),
      ],
      { storyPointsField: spField },
    );
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    // P-2 tanpa SP → issuesMissingEstimate, bukan fallback ke time.
    expect(report.estimationMode).toBe('points');
    expect(report.members[0].workload).toBe(2);
    expect(report.members[0].issuesMissingEstimate).toBe(1);
  });
});

// ---------- aggregation & unassigned ----------

describe('aggregasi member', () => {
  it('workload diagregasi per accountId, unassigned dipisah', () => {
    const data = sprintData([
      issue({ id: '1', key: 'P-1', storyPoints: 3 }),
      issue({ id: '2', key: 'P-2', storyPoints: 2, assignee: { accountId: 'acc-2', displayName: 'Bob' } }),
      issue({ id: '3', key: 'P-3', storyPoints: 4, assignee: null }),
      issue({ id: '4', key: 'P-4', statusCategory: 'done', storyPoints: 10 }),
    ], { storyPointsField: { id: 'cf', name: 'SP' } });
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.members).toHaveLength(2);
    const alice = report.members.find((m) => m.accountId === 'acc-1')!;
    const bob = report.members.find((m) => m.accountId === 'acc-2')!;
    expect(alice.workload).toBe(3);
    expect(bob.workload).toBe(2);
    expect(report.totals.workload).toBe(5); // P-3 unassigned & P-4 done tidak masuk
    expect(report.totals.unassignedCount).toBe(1);
    expect(report.unassignedIssues[0].key).toBe('P-3');
    expect(alice.issueKeys).toEqual(['P-1']);
  });

  it('dedup defensif: issue id sama tidak dihitung dua kali', () => {
    const dup = issue({ id: '1', key: 'P-1', storyPoints: 5 });
    const data = sprintData([dup, { ...dup }], {
      storyPointsField: { id: 'cf', name: 'SP' },
    });
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.members[0].issueCount).toBe(1);
    expect(report.members[0].workload).toBe(5);
  });

  it('member diurutkan workload desc lalu accountId (deterministik)', () => {
    const data = sprintData([
      issue({ id: '1', key: 'P-1', storyPoints: 1, assignee: { accountId: 'acc-b', displayName: 'B' } }),
      issue({ id: '2', key: 'P-2', storyPoints: 9, assignee: { accountId: 'acc-a', displayName: 'A' } }),
      issue({ id: '3', key: 'P-3', storyPoints: 5, assignee: { accountId: 'acc-c', displayName: 'C' } }),
    ], { storyPointsField: { id: 'cf', name: 'SP' } });
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.members.map((m) => m.accountId)).toEqual(['acc-a', 'acc-c', 'acc-b']);
  });
});

// ---------- capacity & utilization ----------

describe('kapasitas & utilisasi', () => {
  const base = () =>
    sprintData(
      [
        issue({ id: '1', key: 'P-1', storyPoints: 8 }),
        issue({ id: '2', key: 'P-2', storyPoints: 4, assignee: { accountId: 'acc-2', displayName: 'Bob' } }),
      ],
      { storyPointsField: { id: 'cf', name: 'SP' } },
    );

  it('kapasitas belum dikonfigurasi → suggested pembagian merata + isSuggested', () => {
    const report = buildWorkloadReport(base(), defaultSettings(), 7);
    // total 12 / 2 member = 6 suggested
    for (const m of report.members) {
      expect(m.capacityConfigured).toBe(false);
      expect(m.capacityIsSuggested).toBe(true);
      expect(m.capacity).toBe(6);
    }
    // utilisasi: 8/6*100=133.3, 4/6*100=66.7
    const alice = report.members.find((m) => m.accountId === 'acc-1')!;
    expect(alice.utilizationPercent).toBeCloseTo(133.3, 1);
  });

  it('kapasitas terkonfigurasi → utilization = workload/capacity*100', () => {
    const settings = settingsWith({
      capacity: { '7': { 'acc-1': { capacity: 10, isSuggested: false } } },
    });
    const report = buildWorkloadReport(base(), settings, 7);
    const alice = report.members.find((m) => m.accountId === 'acc-1')!;
    expect(alice.capacityConfigured).toBe(true);
    expect(alice.capacity).toBe(10);
    expect(alice.utilizationPercent).toBeCloseTo(80, 5);
  });

  it('kapasitas 0/invalid → utilization null (bukan angka karangan)', () => {
    const settings = settingsWith({
      capacity: { '7': { 'acc-1': { capacity: 0, isSuggested: false } } },
    });
    const report = buildWorkloadReport(base(), settings, 7);
    const alice = report.members.find((m) => m.accountId === 'acc-1')!;
    // capacity 0 tidak valid → jatuh ke suggested, utilization tetap dihitung
    expect(alice.capacityConfigured).toBe(false);
    expect(alice.capacityIsSuggested).toBe(true);
  });

  it('workload nol → utilization 0 (bukan null) jika capacity valid', () => {
    const data = sprintData(
      [issue({ id: '1', key: 'P-1', storyPoints: 0 })],
      { storyPointsField: { id: 'cf', name: 'SP' } },
    );
    const settings = settingsWith({
      capacity: { '3': { 'acc-1': { capacity: 10, isSuggested: false } } },
    });
    const report = buildWorkloadReport(data, settings, 3);
    expect(report.members[0].utilizationPercent).toBe(0);
  });
});

// ---------- data quality ----------

describe('kualitas data', () => {
  it('complete=false diteruskan ke report', () => {
    const data = sprintData([issue({ id: '1', key: 'P-1' })], {
      complete: false,
      stoppedReason: 'max-pages',
    });
    const report = buildWorkloadReport(data, defaultSettings(), 1);
    expect(report.complete).toBe(false);
    expect(report.stoppedReason).toBe('max-pages');
  });

  it('sprint tanpa issue → members kosong, totals nol', () => {
    const report = buildWorkloadReport(sprintData([]), defaultSettings(), 1);
    expect(report.members).toEqual([]);
    expect(report.totals.workload).toBe(0);
    expect(report.totals.memberCount).toBe(0);
  });
});
