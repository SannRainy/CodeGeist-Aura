import { describe, expect, it } from 'vitest';
import {
  isValidCapacityValue,
  removeCapacityOverride,
  setCapacityOverride,
  setEstimationMode,
  setThresholds,
} from '../src/shared/settingsOps';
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

// ---------- Stage 6c: setCapacityOverride ----------

describe('setCapacityOverride', () => {
  it('menyimpan kapasitas manual per sprint dan accountId', () => {
    const next = setCapacityOverride(defaultSettings(), 5, 'acc-1', 12.5);
    expect(next).not.toBeNull();
    expect(next!.capacity['5']!['acc-1']).toEqual({
      capacity: 12.5,
      isSuggested: false,
    });
  });

  it('menolak nilai tidak valid → null', () => {
    for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, '10' as unknown as number]) {
      expect(setCapacityOverride(defaultSettings(), 5, 'acc-1', bad)).toBeNull();
    }
    expect(isValidCapacityValue(0)).toBe(false);
    expect(isValidCapacityValue(0.5)).toBe(true);
  });

  it('tidak mengubah anggota/sprint lain dan tidak memutasi input', () => {
    const before: AppSettings = {
      ...defaultSettings(),
      capacity: {
        '5': { 'acc-2': { capacity: 6, isSuggested: false } },
        '7': { 'acc-1': { capacity: 20, isSuggested: false } },
      },
    };
    const snapshot = JSON.parse(JSON.stringify(before));
    const next = setCapacityOverride(before, 5, 'acc-1', 10)!;
    expect(next.capacity['5']!['acc-2']).toEqual(before.capacity['5']!['acc-2']);
    expect(next.capacity['7']).toEqual(before.capacity['7']);
    expect(before).toEqual(snapshot);
  });

  it('kapasitas manual dipakai buildWorkloadReport (capacityConfigured)', () => {
    const settings = setCapacityOverride(defaultSettings(), 5, 'acc-1', 10)!;
    const report = buildWorkloadReport(sprintData(TWO_MEMBER_ISSUES), settings, 5);
    const alice = report.members.find((m) => m.accountId === 'acc-1')!;
    expect(alice.capacity).toBe(10);
    expect(alice.capacityConfigured).toBe(true);
    expect(alice.capacityIsSuggested).toBe(false);
  });
});

// ---------- Stage 6c: setEstimationMode ----------

describe('setEstimationMode', () => {
  it('menyimpan mode eksplisit per projectId', () => {
    const next = setEstimationMode(defaultSettings(), '10000', 'time');
    expect(next.estimation['10000']).toEqual({ mode: 'time' });
  });

  it('mode null menghapus konfigurasi → auto-detection', () => {
    const withConfig = setEstimationMode(defaultSettings(), '10000', 'count');
    const next = setEstimationMode(withConfig, '10000', null);
    expect('10000' in next.estimation).toBe(false);
  });

  it('mempertahankan storyPointsFieldId saat mode diganti', () => {
    const before: AppSettings = {
      ...defaultSettings(),
      estimation: {
        '10000': { mode: 'points', storyPointsFieldId: 'customfield_1' },
      },
    };
    const next = setEstimationMode(before, '10000', 'time');
    expect(next.estimation['10000']).toEqual({
      mode: 'time',
      storyPointsFieldId: 'customfield_1',
    });
  });

  it('isolasi antar proyek dan tidak memutasi input', () => {
    const before: AppSettings = {
      ...defaultSettings(),
      estimation: { '20000': { mode: 'count' } },
    };
    const snapshot = JSON.parse(JSON.stringify(before));
    const next = setEstimationMode(before, '10000', 'points');
    expect(next.estimation['20000']).toEqual({ mode: 'count' });
    expect(before).toEqual(snapshot);
  });

  it('mode konfigurasi memengaruhi buildWorkloadReport', () => {
    // Issue punya storyPoints=8; mode 'time' tanpa estimate → workload 0,
    // mode 'count' → tiap issue = 1.
    const issues = sprintData([issue({ id: 'i1', key: 'P-1', storyPoints: 8 })]);
    const pointsReport = buildWorkloadReport(
      issues,
      setEstimationMode(defaultSettings(), '10000', 'points'),
      5,
    );
    expect(pointsReport.estimationMode).toBe('points');
    expect(pointsReport.totals.workload).toBe(8);

    const countReport = buildWorkloadReport(
      issues,
      setEstimationMode(defaultSettings(), '10000', 'count'),
      5,
    );
    expect(countReport.estimationMode).toBe('count');
    expect(countReport.totals.workload).toBe(1);
    expect(countReport.estimationSource).toBe('config');
  });
});

// ---------- Stage 6c: setThresholds ----------

describe('setThresholds', () => {
  it('menyimpan threshold valid', () => {
    const next = setThresholds(defaultSettings(), 70, 90);
    expect(next).not.toBeNull();
    expect(next!.thresholds).toEqual({ watchPercent: 70, overloadPercent: 90 });
  });

  it('menolak input tidak valid → null', () => {
    expect(setThresholds(defaultSettings(), -1, 100)).toBeNull();
    expect(setThresholds(defaultSettings(), 80, 80)).toBeNull();
    expect(setThresholds(defaultSettings(), 90, 80)).toBeNull();
    expect(setThresholds(defaultSettings(), Number.NaN, 100)).toBeNull();
    expect(setThresholds(defaultSettings(), 80, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('threshold tersimpan memengaruhi klasifikasi SprintAnalysis', () => {
    // Utilisasi tepat 100%: default overload≥100 → overloaded;
    // threshold overload 120 → watch.
    const issues = [
      issue({ id: 'i1', key: 'P-1', storyPoints: 10 }),
      issue({
        id: 'i2',
        key: 'P-2',
        storyPoints: 10,
        assignee: { accountId: 'acc-2', displayName: 'Bob' },
      }),
    ];
    const settings: AppSettings = {
      ...defaultSettings(),
      capacity: {
        '5': {
          'acc-1': { capacity: 10, isSuggested: false },
          'acc-2': { capacity: 10, isSuggested: false },
        },
      },
    };
    const strict = buildSprintAnalysis(
      buildWorkloadReport(sprintData(issues), settings, 5),
      settings.thresholds,
    );
    expect(strict.members.every((m) => m.classification === 'overloaded')).toBe(true);

    const relaxed = setThresholds(settings, 80, 120)!;
    const relaxedAnalysis = buildSprintAnalysis(
      buildWorkloadReport(sprintData(issues), relaxed, 5),
      relaxed.thresholds,
    );
    expect(
      relaxedAnalysis.members.every((m) => m.classification === 'watch'),
    ).toBe(true);
  });
});
