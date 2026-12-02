import { describe, expect, it } from 'vitest';
import {
  buildSprintAnalysis,
  classifyMember,
  sanitizeThresholds,
  CLASSIFICATION_LABEL,
} from '../src/shared/analysis';
import { buildWorkloadReport } from '../src/shared/workload';
import { browseUrlFromSelf, browseUrlFromSite, mapIssue } from '../src/shared/jiraMapping';
import {
  DEFAULT_CLASSIFICATION_THRESHOLDS,
} from '../src/shared/calculations';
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

const SP_FIELD = { id: 'customfield_10016', name: 'Story Points' };

function settingsWith(partial: Partial<AppSettings>): AppSettings {
  return { ...defaultSettings(), ...partial };
}

/** Report points-mode dengan satu member dan kapasitas manual. */
function reportWith(
  points: number,
  capacity: number,
  sprintId = 5,
  opts: { extraIssues?: JiraIssueRecord[]; settings?: AppSettings } = {},
) {
  const issues = [
    issue({ id: 'i1', key: 'P-1', storyPoints: points }),
    ...(opts.extraIssues ?? []),
  ];
  const settings =
    opts.settings ??
    settingsWith({
      capacity: {
        [String(sprintId)]: {
          'acc-1': { capacity, isSuggested: false },
        },
      },
    });
  const report = buildWorkloadReport(
    sprintData(issues, { storyPointsField: SP_FIELD }),
    settings,
    sprintId,
  );
  return buildSprintAnalysis(report, settings.thresholds);
}

// ---------- classification boundaries ----------

describe('classifyMember — batas utilisasi', () => {
  const t = DEFAULT_CLASSIFICATION_THRESHOLDS;
  it('79.99% → on-track', () => {
    expect(classifyMember(79.99, t)).toBe('on-track');
  });
  it('tepat 80% → watch', () => {
    expect(classifyMember(80, t)).toBe('watch');
  });
  it('99.99% → watch', () => {
    expect(classifyMember(99.99, t)).toBe('watch');
  });
  it('tepat 100% → overloaded', () => {
    expect(classifyMember(100, t)).toBe('overloaded');
  });
  it('di atas 100% → overloaded', () => {
    expect(classifyMember(120, t)).toBe('overloaded');
  });
  it('null → unknown (bukan on-track)', () => {
    expect(classifyMember(null, t)).toBe('unknown');
  });
  it('0% → on-track', () => {
    expect(classifyMember(0, t)).toBe('on-track');
  });
});

describe('klasifikasi via SprintAnalysis', () => {
  it('utilisasi 80% (8/10) → watch', () => {
    const a = reportWith(8, 10);
    expect(a.members[0].classification).toBe('watch');
  });
  it('utilisasi 120% (12/10) → overloaded', () => {
    const a = reportWith(12, 10);
    expect(a.members[0].classification).toBe('overloaded');
    expect(a.overloadedCount).toBe(1);
    expect(a.classificationCounts.overloaded).toBe(1);
  });
  it('utilisasi 50% (5/10) → on-track', () => {
    const a = reportWith(5, 10);
    expect(a.members[0].classification).toBe('on-track');
  });

  // Regression: klasifikasi memakai utilisasi presisi penuh,
  // bukan nilai display yang sudah dibulatkan 1 desimal.
  it('79.96% (7.996/10) → on-track meski display ≈80.0%', () => {
    const a = reportWith(7.996, 10);
    expect(a.members[0].utilizationExact).toBeCloseTo(79.96, 2);
    expect(a.members[0].classification).toBe('on-track');
  });
  it('80% tepat (8/10) → watch', () => {
    const a = reportWith(8, 10);
    expect(a.members[0].utilizationExact).toBeCloseTo(80, 5);
    expect(a.members[0].classification).toBe('watch');
  });
  it('99.96% (9.996/10) → watch', () => {
    const a = reportWith(9.996, 10);
    expect(a.members[0].utilizationExact).toBeCloseTo(99.96, 2);
    expect(a.members[0].classification).toBe('watch');
  });
  it('100% tepat (10/10) → overloaded', () => {
    const a = reportWith(10, 10);
    expect(a.members[0].utilizationExact).toBeCloseTo(100, 5);
    expect(a.members[0].classification).toBe('overloaded');
  });
  it('100.04% (10.004/10) → overloaded', () => {
    const a = reportWith(10.004, 10);
    expect(a.members[0].utilizationExact).toBeCloseTo(100.04, 2);
    expect(a.members[0].classification).toBe('overloaded');
  });
  it('workload 0 → suggested capacity 0 → utilization null → unknown', () => {
    // Mode points dipaksa via config agar storyPoints null tetap mode points.
    const settings = settingsWith({
      estimation: { '10000': { mode: 'points', storyPointsFieldId: 'customfield_10016' } },
    });
    const data = sprintData(
      [issue({ id: 'i1', key: 'P-1', storyPoints: null })],
      { storyPointsField: SP_FIELD },
    );
    const report = buildWorkloadReport(data, settings, 5);
    const a = buildSprintAnalysis(report, settings.thresholds);
    expect(a.members[0].utilizationPercent).toBeNull();
    expect(a.members[0].classification).toBe('unknown');
  });
});

// ---------- thresholds ----------

describe('threshold kustom & invalid', () => {
  it('threshold custom dari settings dipakai', () => {
    const settings = settingsWith({
      capacity: { '5': { 'acc-1': { capacity: 10, isSuggested: false } } },
      thresholds: { watchPercent: 50, overloadPercent: 90 },
    });
    const a = reportWith(6, 10, 5, { settings }); // 60%
    expect(a.thresholdsUsed).toEqual({ watchPercent: 50, overloadPercent: 90 });
    expect(a.members[0].classification).toBe('watch');
    const b = reportWith(9.5, 10, 5, { settings }); // 95%
    expect(b.members[0].classification).toBe('overloaded');
  });

  it('threshold invalid (overload <= watch) → fallback default', () => {
    expect(
      sanitizeThresholds({ watchPercent: 100, overloadPercent: 100 }),
    ).toEqual(DEFAULT_CLASSIFICATION_THRESHOLDS);
    expect(
      sanitizeThresholds({ watchPercent: 120, overloadPercent: 100 }),
    ).toEqual(DEFAULT_CLASSIFICATION_THRESHOLDS);
  });

  it('threshold non-finite/negatif → fallback default', () => {
    expect(
      sanitizeThresholds({ watchPercent: NaN, overloadPercent: 100 }),
    ).toEqual(DEFAULT_CLASSIFICATION_THRESHOLDS);
    expect(
      sanitizeThresholds({ watchPercent: -5, overloadPercent: 100 }),
    ).toEqual(DEFAULT_CLASSIFICATION_THRESHOLDS);
    expect(sanitizeThresholds(undefined)).toEqual(
      DEFAULT_CLASSIFICATION_THRESHOLDS,
    );
    expect(sanitizeThresholds(null)).toEqual(DEFAULT_CLASSIFICATION_THRESHOLDS);
  });
});

// ---------- capacity source ----------

describe('sumber kapasitas', () => {
  it('kapasitas manual → classificationIsSuggested false', () => {
    const a = reportWith(12, 10);
    expect(a.members[0].capacityIsSuggested).toBe(false);
    expect(a.members[0].capacityConfigured).toBe(true);
    expect(a.members[0].classificationIsSuggested).toBe(false);
    expect(a.members[0].classification).toBe('overloaded');
  });

  it('kapasitas suggested → klasifikasi tetap dihitung + ditandai', () => {
    // Tanpa kapasitas manual → suggested = totalWorkload/memberCount.
    // Satu member dengan 10 SP → suggested capacity 10 → util 100% → overloaded·saran.
    const settings = defaultSettings();
    const data = sprintData(
      [issue({ id: 'i1', key: 'P-1', storyPoints: 10 })],
      { storyPointsField: SP_FIELD },
    );
    const report = buildWorkloadReport(data, settings, 9);
    const a = buildSprintAnalysis(report, settings.thresholds);
    expect(a.members[0].capacityIsSuggested).toBe(true);
    expect(a.members[0].classification).toBe('overloaded');
    expect(a.members[0].classificationIsSuggested).toBe(true);
  });
});

// ---------- issue evidence ----------

describe('issue evidence per member', () => {
  it('evidence berisi issue yang membentuk workload dengan detail lengkap', () => {
    const a = reportWith(5, 10, 5, {
      extraIssues: [
        issue({
          id: 'i2',
          key: 'P-2',
          storyPoints: 3,
          summary: 'Fix bug',
          status: 'To Do',
          statusCategory: 'new',
          priority: 'High',
          browseUrl: 'https://codegeist-aura.atlassian.net/browse/P-2',
        }),
      ],
    });
    const m = a.members[0];
    expect(m.evidence).toHaveLength(2);
    const e2 = m.evidence.find((e) => e.key === 'P-2')!;
    expect(e2.summary).toBe('Fix bug');
    expect(e2.status).toBe('To Do');
    expect(e2.priority).toBe('High');
    expect(e2.assigneeName).toBe('Alice');
    expect(e2.estimateValue).toBe(3);
    expect(e2.estimateUnit).toBe('story points');
    expect(e2.browseUrl).toBe('https://codegeist-aura.atlassian.net/browse/P-2');
  });

  it('priority tidak tersedia → field undefined, bukan karangan', () => {
    const a = reportWith(5, 10);
    expect(a.members[0].evidence[0].priority).toBeUndefined();
  });

  it('estimasi tidak tersedia → estimateValue null', () => {
    const settings = settingsWith({
      estimation: { '10000': { mode: 'points', storyPointsFieldId: 'customfield_10016' } },
      capacity: { '5': { 'acc-1': { capacity: 10, isSuggested: false } } },
    });
    const data = sprintData(
      [issue({ id: 'i1', key: 'P-1', storyPoints: null })],
      { storyPointsField: SP_FIELD },
    );
    const report = buildWorkloadReport(data, settings, 5);
    const a = buildSprintAnalysis(report, settings.thresholds);
    expect(a.members[0].evidence[0].estimateValue).toBeNull();
    expect(a.members[0].evidence[0].estimateUnit).toBe('story points');
  });

  it('mode time → estimateValue dalam jam', () => {
    const settings = settingsWith({
      capacity: { '5': { 'acc-1': { capacity: 10, isSuggested: false } } },
    });
    const data = sprintData([
      issue({ id: 'i1', key: 'P-1', originalEstimateSeconds: 7200 }), // 2 jam
      issue({ id: 'i2', key: 'P-2', originalEstimateSeconds: 3600, assignee: { accountId: 'acc-2', displayName: 'Bob' } }),
    ]);
    const report = buildWorkloadReport(data, settings, 5);
    const a = buildSprintAnalysis(report, settings.thresholds);
    expect(a.estimationMode).toBe('time');
    const alice = a.members.find((m) => m.accountId === 'acc-1')!;
    expect(alice.evidence[0].estimateValue).toBe(2);
    expect(alice.evidence[0].estimateUnit).toBe('jam');
  });

  it('issue duplikat tidak muncul berulang di evidence', () => {
    const dup = issue({ id: 'i1', key: 'P-1', storyPoints: 5 });
    const data = sprintData([dup, { ...dup }], { storyPointsField: SP_FIELD });
    const report = buildWorkloadReport(data, defaultSettings(), 5);
    const a = buildSprintAnalysis(report);
    expect(a.members[0].evidence).toHaveLength(1);
  });
});

// ---------- unassigned ----------

describe('unassigned issues', () => {
  it('unfinished unassigned masuk daftar dengan detail + assigneeName null', () => {
    const a = reportWith(5, 10, 5, {
      extraIssues: [
        issue({
          id: 'i2',
          key: 'P-9',
          assignee: null,
          summary: 'Unassigned task',
          priority: 'Highest',
          storyPoints: 7,
          browseUrl: 'https://codegeist-aura.atlassian.net/browse/P-9',
        }),
      ],
    });
    expect(a.unassignedIssues).toHaveLength(1);
    const u = a.unassignedIssues[0];
    expect(u.key).toBe('P-9');
    expect(u.assigneeName).toBeNull();
    expect(u.priority).toBe('Highest');
    expect(u.estimateValue).toBe(7);
    expect(u.estimateUnit).toBe('story points');
    expect(u.browseUrl).toBe('https://codegeist-aura.atlassian.net/browse/P-9');
    expect(a.totals.unassignedCount).toBe(1);
  });

  it('unassigned completed dikecualikan', () => {
    const a = reportWith(5, 10, 5, {
      extraIssues: [
        issue({ id: 'i2', key: 'P-9', assignee: null, statusCategory: 'done', storyPoints: 3 }),
        issue({ id: 'i3', key: 'P-8', assignee: null, resolution: 'Fixed', storyPoints: 4 }),
      ],
    });
    expect(a.unassignedIssues).toHaveLength(0);
  });

  it('unassigned diurutkan by key (deterministik)', () => {
    const a = reportWith(5, 10, 5, {
      extraIssues: [
        issue({ id: 'i2', key: 'P-Z', assignee: null }),
        issue({ id: 'i3', key: 'P-A', assignee: null }),
      ],
    });
    // mode points: kedua issue tanpa SP → estimateValue null, tetap masuk
    expect(a.unassignedIssues.map((u) => u.key)).toEqual(['P-A', 'P-Z']);
  });

  it('browseUrl tidak tersedia → undefined, bukan tautan palsu', () => {
    const a = reportWith(5, 10, 5, {
      extraIssues: [issue({ id: 'i2', key: 'P-9', assignee: null })],
    });
    expect(a.unassignedIssues[0].browseUrl).toBeUndefined();
  });
});

// ---------- data integrity & determinisme ----------

describe('integritas & determinisme', () => {
  it('complete=false diteruskan', () => {
    const data = sprintData(
      [issue({ id: 'i1', key: 'P-1', storyPoints: 5 })],
      { storyPointsField: SP_FIELD, complete: false, stoppedReason: 'max-pages' },
    );
    const report = buildWorkloadReport(data, defaultSettings(), 5);
    const a = buildSprintAnalysis(report);
    expect(a.complete).toBe(false);
    expect(a.stoppedReason).toBe('max-pages');
  });

  it('tanpa member → members kosong, counts nol', () => {
    const report = buildWorkloadReport(sprintData([]), defaultSettings(), 5);
    const a = buildSprintAnalysis(report);
    expect(a.members).toEqual([]);
    expect(a.unassignedIssues).toEqual([]);
    expect(a.overloadedCount).toBe(0);
    expect(a.classificationCounts).toEqual({
      'on-track': 0,
      watch: 0,
      overloaded: 0,
      unknown: 0,
    });
  });

  it('input sama → output sama (determinisme)', () => {
    const issues = [
      issue({ id: 'i1', key: 'P-1', storyPoints: 9 }),
      issue({ id: 'i2', key: 'P-2', storyPoints: 3, assignee: { accountId: 'acc-2', displayName: 'Bob' } }),
      issue({ id: 'i3', key: 'P-3', assignee: null }),
    ];
    const settings = settingsWith({
      capacity: { '5': { 'acc-1': { capacity: 10, isSuggested: false } } },
    });
    const data = sprintData(issues, { storyPointsField: SP_FIELD });
    const r1 = buildSprintAnalysis(buildWorkloadReport(data, settings, 5));
    const r2 = buildSprintAnalysis(buildWorkloadReport(data, settings, 5));
    expect(r1).toEqual(r2);
  });

  it('estimateUnit konsisten dengan estimationMode — tidak ada campuran', () => {
    const a = reportWith(5, 10);
    expect(a.estimationMode).toBe('points');
    for (const m of a.members) {
      for (const e of m.evidence) {
        expect(e.estimateUnit).toBe('story points');
      }
    }
    for (const u of a.unassignedIssues) {
      expect(u.estimateUnit).toBe('story points');
    }
  });

  it('CLASSIFICATION_LABEL mencakup semua kategori', () => {
    expect(CLASSIFICATION_LABEL).toEqual({
      'on-track': 'On-track',
      watch: 'Watch',
      overloaded: 'Overloaded',
      unknown: 'Unknown',
    });
  });
});

// ---------- browseUrl ----------

describe('browseUrlFromSelf', () => {
  const self =
    'https://codegeist-aura.atlassian.net/rest/api/3/issue/10042';
  it('self valid → URL browse', () => {
    expect(browseUrlFromSelf(self, 'KAN-1', '10042')).toBe(
      'https://codegeist-aura.atlassian.net/browse/KAN-1',
    );
  });
  it('id tidak cocok → undefined', () => {
    expect(browseUrlFromSelf(self, 'KAN-1', '99999')).toBeUndefined();
  });
  it('self undefined → undefined', () => {
    expect(browseUrlFromSelf(undefined, 'KAN-1', '10042')).toBeUndefined();
  });
  it('protokol non-https → undefined', () => {
    expect(
      browseUrlFromSelf(
        'http://codegeist-aura.atlassian.net/rest/api/3/issue/10042',
        'KAN-1',
        '10042',
      ),
    ).toBeUndefined();
  });
  it('path bukan issue endpoint → undefined', () => {
    expect(
      browseUrlFromSelf(
        'https://codegeist-aura.atlassian.net/rest/api/3/project/10000',
        'KAN-1',
        '10042',
      ),
    ).toBeUndefined();
  });
  it('self malformed → undefined', () => {
    expect(browseUrlFromSelf('bukan-url', 'KAN-1', '10042')).toBeUndefined();
  });
  it('situs Jira lain tetap valid (tidak hardcode domain dev)', () => {
    expect(
      browseUrlFromSelf(
        'https://other-team.atlassian.net/rest/api/3/issue/777',
        'OPS-9',
        '777',
      ),
    ).toBe('https://other-team.atlassian.net/browse/OPS-9');
  });
  it('host eksternal non-Jira → undefined', () => {
    expect(
      browseUrlFromSelf(
        'https://evil.example.com/rest/api/3/issue/10042',
        'KAN-1',
        '10042',
      ),
    ).toBeUndefined();
    expect(
      browseUrlFromSelf(
        'https://atlassian.net.evil.com/rest/api/3/issue/10042',
        'KAN-1',
        '10042',
      ),
    ).toBeUndefined();
  });
  it('URL dengan kredensial → undefined', () => {
    expect(
      browseUrlFromSelf(
        'https://user:pass@codegeist-aura.atlassian.net/rest/api/3/issue/10042',
        'KAN-1',
        '10042',
      ),
    ).toBeUndefined();
  });
  it('URL dengan port non-standar → undefined', () => {
    expect(
      browseUrlFromSelf(
        'https://codegeist-aura.atlassian.net:8443/rest/api/3/issue/10042',
        'KAN-1',
        '10042',
      ),
    ).toBeUndefined();
  });
});

describe('browseUrlFromSelf — self link gateway Forge', () => {
  // requestJira lewat Forge dapat mengembalikan self berupa
  // https://api.atlassian.com/ex/jira/{cloudId}/rest/api/3/issue/{id}
  const gatewaySelf =
    'https://api.atlassian.com/ex/jira/abc-123-cloud/rest/api/3/issue/10042';
  const siteUrl = 'https://codegeist-aura.atlassian.net';

  it('gateway self + siteUrl valid → browse URL di origin situs', () => {
    expect(browseUrlFromSelf(gatewaySelf, 'KAN-1', '10042', siteUrl)).toBe(
      'https://codegeist-aura.atlassian.net/browse/KAN-1',
    );
  });

  it('gateway self tanpa siteUrl → undefined (bukan tautan palsu)', () => {
    expect(browseUrlFromSelf(gatewaySelf, 'KAN-1', '10042')).toBeUndefined();
  });

  it('gateway self + siteUrl tidak tepercaya → undefined', () => {
    expect(
      browseUrlFromSelf(
        gatewaySelf,
        'KAN-1',
        '10042',
        'https://evil.example.com',
      ),
    ).toBeUndefined();
    expect(
      browseUrlFromSelf(gatewaySelf, 'KAN-1', '10042', 'http://codegeist-aura.atlassian.net'),
    ).toBeUndefined();
    expect(
      browseUrlFromSelf(
        gatewaySelf,
        'KAN-1',
        '10042',
        'https://user:pass@codegeist-aura.atlassian.net',
      ),
    ).toBeUndefined();
  });

  it('gateway self dengan id tidak cocok → undefined', () => {
    expect(
      browseUrlFromSelf(gatewaySelf, 'KAN-1', '99999', siteUrl),
    ).toBeUndefined();
  });

  it('gateway self path bukan issue → undefined', () => {
    expect(
      browseUrlFromSelf(
        'https://api.atlassian.com/ex/jira/abc-123-cloud/rest/api/3/project/10000',
        'KAN-1',
        '10042',
        siteUrl,
      ),
    ).toBeUndefined();
  });

  it('self situs tetap bekerja tanpa siteUrl (backward compatible)', () => {
    expect(
      browseUrlFromSelf(
        'https://codegeist-aura.atlassian.net/rest/api/3/issue/10042',
        'KAN-1',
        '10042',
      ),
    ).toBe('https://codegeist-aura.atlassian.net/browse/KAN-1');
  });
});

describe('mapIssue — browseUrl', () => {
  it('self link dipetakan ke browseUrl', () => {
    const mapped = mapIssue(
      {
        id: '10042',
        key: 'KAN-1',
        self: 'https://codegeist-aura.atlassian.net/rest/api/3/issue/10042',
        fields: { summary: 'Test' },
      },
      null,
    );
    expect(mapped?.browseUrl).toBe(
      'https://codegeist-aura.atlassian.net/browse/KAN-1',
    );
  });
  it('tanpa self → browseUrl undefined', () => {
    const mapped = mapIssue(
      { id: '10042', key: 'KAN-1', fields: { summary: 'Test' } },
      null,
    );
    expect(mapped?.browseUrl).toBeUndefined();
  });
  it('gateway self + siteUrl → browseUrl situs', () => {
    const mapped = mapIssue(
      {
        id: '10042',
        key: 'KAN-1',
        self: 'https://api.atlassian.com/ex/jira/abc-123/rest/api/3/issue/10042',
        fields: { summary: 'Test' },
      },
      null,
      'https://codegeist-aura.atlassian.net',
    );
    expect(mapped?.browseUrl).toBe(
      'https://codegeist-aura.atlassian.net/browse/KAN-1',
    );
  });
  it('gateway self tanpa siteUrl → browseUrl undefined', () => {
    const mapped = mapIssue(
      {
        id: '10042',
        key: 'KAN-1',
        self: 'https://api.atlassian.com/ex/jira/abc-123/rest/api/3/issue/10042',
        fields: { summary: 'Test' },
      },
      null,
    );
    expect(mapped?.browseUrl).toBeUndefined();
  });
  it('self tidak dikenal + siteUrl valid → fallback browseUrl dari key', () => {
    const mapped = mapIssue(
      {
        id: '10042',
        key: 'KAN-1',
        self: 'https://unexpected.example.com/weird/10042',
        fields: { summary: 'Test' },
      },
      null,
      'https://codegeist-aura.atlassian.net',
    );
    expect(mapped?.browseUrl).toBe(
      'https://codegeist-aura.atlassian.net/browse/KAN-1',
    );
  });
  it('tanpa self sama sekali + siteUrl valid → fallback browseUrl', () => {
    const mapped = mapIssue(
      { id: '10042', key: 'KAN-1', fields: { summary: 'Test' } },
      null,
      'https://codegeist-aura.atlassian.net',
    );
    expect(mapped?.browseUrl).toBe(
      'https://codegeist-aura.atlassian.net/browse/KAN-1',
    );
  });
  it('key tidak valid + siteUrl valid → browseUrl undefined', () => {
    const mapped = mapIssue(
      { id: '1', key: 'bukan-key', fields: { summary: 'Test' } },
      null,
      'https://codegeist-aura.atlassian.net',
    );
    expect(mapped?.browseUrl).toBeUndefined();
  });
});

describe('browseUrlFromSite', () => {
  it('key valid + siteUrl tepercaya → browse URL', () => {
    expect(
      browseUrlFromSite('KAN-12', 'https://codegeist-aura.atlassian.net'),
    ).toBe('https://codegeist-aura.atlassian.net/browse/KAN-12');
  });
  it('siteUrl non-https / non-Jira / berkredensial → undefined', () => {
    expect(browseUrlFromSite('KAN-1', 'http://x.atlassian.net')).toBeUndefined();
    expect(browseUrlFromSite('KAN-1', 'https://evil.com')).toBeUndefined();
    expect(
      browseUrlFromSite('KAN-1', 'https://u:p@x.atlassian.net'),
    ).toBeUndefined();
    expect(browseUrlFromSite('KAN-1', 'https://x.atlassian.net:8443')).toBeUndefined();
  });
  it('key malformed / siteUrl undefined → undefined', () => {
    expect(browseUrlFromSite('key', 'https://x.atlassian.net')).toBeUndefined();
    expect(browseUrlFromSite('KAN-1', undefined)).toBeUndefined();
    expect(browseUrlFromSite('KAN-1', 'bukan-url')).toBeUndefined();
  });
});
