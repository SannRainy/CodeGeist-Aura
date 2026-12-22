import { describe, expect, it } from 'vitest';
import { buildDashboardSummary, simulateMoves, sprintRisk, teamBalanceScore } from '../src/shared/dashboard';
import type {
  MemberAnalysis,
  SprintAnalysis,
} from '../src/shared/analysis';

describe('teamBalanceScore', () => {
  it('measures evenness independently of overload', () => {
    expect(teamBalanceScore([120, 120])).toBe(100);
    expect(teamBalanceScore([0, 100])).toBe(50);
    expect(teamBalanceScore([0, 300])).toBe(0);
  });

  it('requires at least two members and valid utilization for everyone', () => {
    expect(teamBalanceScore([])).toBeNull();
    expect(teamBalanceScore([80])).toBeNull();
    for (const invalid of [null, NaN, Infinity, -1]) {
      expect(teamBalanceScore([80, 80, invalid])).toBeNull();
    }
  });
});

// ---------- helpers ----------

function member(partial: Partial<MemberAnalysis> & { accountId: string }): MemberAnalysis {
  return {
    displayName: partial.accountId,
    workload: 0,
    issueCount: 0,
    issuesMissingEstimate: 0,
    issueKeys: [],
    issues: [],
    capacity: null,
    capacityConfigured: false,
    capacityIsSuggested: false,
    utilizationExact: null,
    utilizationPercent: null,
    classification: 'unknown',
    classificationIsSuggested: false,
    evidence: [],
    ...partial,
  };
}

function analysis(partial: Partial<SprintAnalysis>): SprintAnalysis {
  const members = partial.members ?? [];
  const classificationCounts = { 'on-track': 0, watch: 0, overloaded: 0, unknown: 0 };
  for (const m of members) classificationCounts[m.classification] += 1;
  return {
    sprintId: 5,
    estimationMode: 'points',
    estimationSource: 'auto',
    storyPointsField: null,
    thresholdsUsed: { watchPercent: 80, overloadPercent: 100 },
    members,
    unassignedIssues: [],
    totals: {
      workload: members.reduce((s, m) => s + m.workload, 0),
      memberCount: members.length,
      eligibleIssueCount: members.reduce((s, m) => s + m.issueCount, 0),
      unassignedCount: 0,
    },
    classificationCounts,
    overloadedCount: classificationCounts.overloaded,
    complete: true,
    ...partial,
  };
}

describe('sprintRisk', () => {
  const a = member({ accountId: 'a', workload: 10, capacity: 10, utilizationExact: 99.96 });
  const issue = { key: 'A-1', summary: 'Receipt', status: 'Open', issueType: 'Task',
    assigneeName: null, estimateValue: null, estimateUnit: 'story points' };

  it('keeps exact threshold precision when no moves are selected', () => {
    const data = analysis({ members: [a] });
    expect(sprintRisk(data, simulateMoves(data, [])).level).toBe('clear');
    expect(sprintRisk({ ...data, thresholdsUsed: { watchPercent: 70, overloadPercent: 95 } }).level).toBe('high');
  });

  it('counts unassigned demand even when nobody is overloaded', () => {
    const risk = sprintRisk(analysis({ members: [a], unassignedIssues: [{ ...issue, estimateValue: 1 }] }));
    expect(risk).toMatchObject({ demand: 11, exceedsCapacity: true, overloaded: [], level: 'high' });
  });

  it('flags missing estimates across both groups but not explicit zero', () => {
    const data = analysis({ members: [{ ...a, evidence: [{ ...issue, key: 'A-2' }] }],
      unassignedIssues: [issue, { ...issue, key: 'A-3', estimateValue: 0 }] });
    expect(sprintRisk(data).missing.map(i => i.key)).toEqual(['A-1', 'A-2']);
    expect(sprintRisk({ ...data, unassignedIssues: [] }).level).toBe('review');
  });

  it('does not confirm overload from a suggested capacity', () => {
    const data = analysis({ members: [{ ...a, capacityIsSuggested: true, utilizationExact: 100 }] });
    expect(sprintRisk(data)).toMatchObject({ level: 'review', suggested: ['a'] });
  });

  it('does not clear incomplete, empty or unknown capacity data', () => {
    expect(sprintRisk(analysis({ complete: false, members: [a] })).level).toBe('unknown');
    expect(sprintRisk(analysis({})).level).toBe('unknown');
    expect(sprintRisk(analysis({ members: [a, member({ accountId: 'b' })] })))
      .toMatchObject({ level: 'unknown', unknown: ['b'], teamCapacity: null });
  });
});

describe('buildDashboardSummary', () => {
  it('agregasi KPI normal dari SprintAnalysis', () => {
    const a = analysis({
      members: [
        member({ accountId: 'a1', workload: 10, utilizationExact: 50, utilizationPercent: 50, classification: 'on-track' }),
        member({ accountId: 'a2', workload: 20, utilizationExact: 120.456, utilizationPercent: 120.5, classification: 'overloaded' }),
      ],
      totals: { workload: 30, memberCount: 2, eligibleIssueCount: 4, unassignedCount: 3 },
    });
    const d = buildDashboardSummary(a);
    expect(d.kpis.totalWorkload).toBe(30);
    expect(d.kpis.overloadedCount).toBe(1);
    expect(d.kpis.unassignedCount).toBe(3);
    expect(d.kpis.averageUtilizationMemberCount).toBe(2);
    expect(d.kpis.averageUtilization).toBeCloseTo((50 + 120.456) / 2, 10);
  });

  it('average hanya dari anggota utilizationExact !== null', () => {
    const a = analysis({
      members: [
        member({ accountId: 'a1', utilizationExact: 40 }),
        member({ accountId: 'a2', utilizationExact: null, capacity: null }),
        member({ accountId: 'a3', utilizationExact: 80 }),
      ],
    });
    const d = buildDashboardSummary(a);
    expect(d.kpis.averageUtilization).toBe(60);
    expect(d.kpis.averageUtilizationMemberCount).toBe(2);
  });

  it('semua anggota tanpa kapasitas valid → average null, bukan 0', () => {
    const a = analysis({
      members: [
        member({ accountId: 'a1', utilizationExact: null }),
        member({ accountId: 'a2', utilizationExact: null }),
      ],
    });
    const d = buildDashboardSummary(a);
    expect(d.kpis.averageUtilization).toBeNull();
    expect(d.kpis.averageUtilizationMemberCount).toBe(0);
  });

  it('members kosong → KPI nol dan average null', () => {
    const d = buildDashboardSummary(analysis({ members: [] }));
    expect(d.kpis.totalWorkload).toBe(0);
    expect(d.kpis.overloadedCount).toBe(0);
    expect(d.kpis.unassignedCount).toBe(0);
    expect(d.kpis.averageUtilization).toBeNull();
    expect(d.kpis.averageUtilizationMemberCount).toBe(0);
    expect(d.members).toEqual([]);
  });

  it('overloaded count dan unassigned count bersumber dari analisis', () => {
    const a = analysis({
      members: [
        member({ accountId: 'a1', classification: 'overloaded' }),
        member({ accountId: 'a2', classification: 'overloaded' }),
        member({ accountId: 'a3', classification: 'watch' }),
      ],
      totals: { workload: 5, memberCount: 3, eligibleIssueCount: 2, unassignedCount: 7 },
      unassignedIssues: [],
    });
    const d = buildDashboardSummary(a);
    expect(d.kpis.overloadedCount).toBe(2);
    expect(d.kpis.unassignedCount).toBe(7);
  });

  it('member cards konsisten dengan sumber', () => {
    const m = member({
      accountId: 'acc-9',
      displayName: 'Budi',
      workload: 12.5,
      issueCount: 3,
      issuesMissingEstimate: 1,
      capacity: 10,
      capacityConfigured: true,
      capacityIsSuggested: false,
      utilizationExact: 125,
      utilizationPercent: 125,
      classification: 'overloaded',
      classificationIsSuggested: false,
    });
    const d = buildDashboardSummary(analysis({ members: [m] }));
    expect(d.members).toHaveLength(1);
    expect(d.members[0]).toMatchObject({
      accountId: 'acc-9',
      displayName: 'Budi',
      workload: 12.5,
      capacity: 10,
      utilizationExact: 125,
      utilizationPercent: 125,
      classification: 'overloaded',
    });
  });

  it('partial data diteruskan apa adanya', () => {
    const a = analysis({ members: [], complete: false, stoppedReason: 'max-pages' });
    const d = buildDashboardSummary(a);
    expect(d.complete).toBe(false);
    expect(d.stoppedReason).toBe('max-pages');
  });

  it('tidak memutasi input analysis', () => {
    const m = member({ accountId: 'a1', utilizationExact: 10 });
    const a = analysis({ members: [m] });
    const snapshot = JSON.stringify(a);
    buildDashboardSummary(a);
    expect(JSON.stringify(a)).toBe(snapshot);
  });

  it('totalWorkload KPI diteruskan apa adanya dari totals analisis', () => {
    // WorkloadPanel menampilkan data.totals.workload — Dashboard harus
    // memakai sumber yang sama persis, tanpa agregasi ulang.
    const a = analysis({
      members: [member({ accountId: 'a1', workload: 7.3 })],
      totals: { workload: 42.7, memberCount: 1, eligibleIssueCount: 2, unassignedCount: 0 },
    });
    const d = buildDashboardSummary(a);
    expect(d.kpis.totalWorkload).toBe(a.totals.workload);
    expect(d.kpis.totalWorkload).toBe(42.7);
  });

  it('utilizationExact non-finite diabaikan dari average', () => {
    const a = analysis({
      members: [
        member({ accountId: 'a1', utilizationExact: 50 }),
        member({ accountId: 'a2', utilizationExact: Number.NaN }),
        member({ accountId: 'a3', utilizationExact: Number.POSITIVE_INFINITY }),
      ],
    });
    const d = buildDashboardSummary(a);
    expect(d.kpis.averageUtilization).toBe(50);
    expect(d.kpis.averageUtilizationMemberCount).toBe(1);
  });
});
