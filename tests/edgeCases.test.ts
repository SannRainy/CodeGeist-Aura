import { describe, expect, it } from 'vitest';
import { buildWorkloadReport } from '../src/shared/workload';
import { buildSprintAnalysis } from '../src/shared/analysis';
import type {
  JiraIssueRecord,
  SprintIssuesData,
} from '../src/shared/jiraTypes';
import { defaultSettings } from '../src/shared/types';

// ---------- Stage 7c: edge cases & scale ----------
// Helper lokal mengikuti pola tests/workload.test.ts.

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

describe('workload scale — >20 anggota', () => {
  it('25 anggota + tie: urutan workload desc lalu accountId asc, deterministik', () => {
    const issues: JiraIssueRecord[] = [];
    for (let i = 0; i < 25; i++) {
      const id = `m${String(i).padStart(2, '0')}`;
      issues.push(
        issue({
          id: `i-${id}`,
          key: `P-${id}`,
          storyPoints: i,
          assignee: { accountId: id, displayName: `Member ${id}` },
        }),
      );
    }
    // Tie eksplisit: dua anggota workload sama (5).
    issues.push(
      issue({
        id: 'i-t1',
        key: 'P-T1',
        storyPoints: 5,
        assignee: { accountId: 'acc-tie-b', displayName: 'Tie B' },
      }),
      issue({
        id: 'i-t2',
        key: 'P-T2',
        storyPoints: 5,
        assignee: { accountId: 'acc-tie-a', displayName: 'Tie A' },
      }),
    );

    const data = sprintData(issues, { storyPointsField: SP_FIELD });
    const report = buildWorkloadReport(data, defaultSettings(), 5);
    const report2 = buildWorkloadReport(data, defaultSettings(), 5);

    expect(report.members).toHaveLength(27);
    expect(report.totals.memberCount).toBe(27);

    const workloads = report.members.map((m) => m.workload);
    expect([...workloads].sort((a, b) => b - a)).toEqual(workloads);

    const tieA = report.members.findIndex((m) => m.accountId === 'acc-tie-a');
    const tieB = report.members.findIndex((m) => m.accountId === 'acc-tie-b');
    expect(tieA).toBeLessThan(tieB);
    expect(report.members[tieA].workload).toBe(5);
    expect(report.members[tieB].workload).toBe(5);

    // Determinisme: run kedua urutan identik.
    expect(report2.members.map((m) => m.accountId)).toEqual(
      report.members.map((m) => m.accountId),
    );
  });
});

describe('sprint tidak biasa', () => {
  it('seluruh issue done → eligible 0, members & unassigned kosong', () => {
    const report = buildWorkloadReport(
      sprintData(
        [
          issue({ id: '1', key: 'P-1', storyPoints: 5, statusCategory: 'done' }),
          issue({
            id: '2',
            key: 'P-2',
            storyPoints: 3,
            statusCategory: 'done',
            resolution: 'Fixed',
          }),
        ],
        { storyPointsField: SP_FIELD },
      ),
      defaultSettings(),
      5,
    );
    expect(report.members).toHaveLength(0);
    expect(report.unassignedIssues).toHaveLength(0);
    expect(report.totals.eligibleIssueCount).toBe(0);
    expect(report.totals.workload).toBe(0);
  });

  it('hanya issue unassigned → members kosong, unassigned terhitung', () => {
    const report = buildWorkloadReport(
      sprintData(
        [
          issue({ id: '1', key: 'P-1', storyPoints: 5, assignee: null }),
          issue({ id: '2', key: 'P-2', storyPoints: 3, assignee: null }),
        ],
        { storyPointsField: SP_FIELD },
      ),
      defaultSettings(),
      5,
    );
    expect(report.members).toHaveLength(0);
    expect(report.unassignedIssues).toHaveLength(2);
    expect(report.totals.unassignedCount).toBe(2);
    expect(report.totals.workload).toBe(0);
    expect(report.totals.eligibleIssueCount).toBe(0);
  });

  it('satu anggota satu issue → member tunggal dengan nilai benar', () => {
    const report = buildWorkloadReport(
      sprintData([issue({ id: '1', key: 'P-1', storyPoints: 8 })], {
        storyPointsField: SP_FIELD,
      }),
      defaultSettings(),
      5,
    );
    expect(report.members).toHaveLength(1);
    expect(report.members[0].workload).toBe(8);
    expect(report.members[0].issueCount).toBe(1);
    expect(report.totals.workload).toBe(8);
  });

  it('issue done + unassigned tidak masuk unassignedIssues', () => {
    const report = buildWorkloadReport(
      sprintData(
        [
          issue({
            id: '1',
            key: 'P-1',
            storyPoints: 5,
            assignee: null,
            statusCategory: 'done',
          }),
        ],
        { storyPointsField: SP_FIELD },
      ),
      defaultSettings(),
      5,
    );
    expect(report.unassignedIssues).toHaveLength(0);
    expect(report.totals.unassignedCount).toBe(0);
  });
});

describe('estimasi edge cases', () => {
  it('storyPoints 0 = estimasi valid, bukan missing', () => {
    const report = buildWorkloadReport(
      sprintData(
        [
          issue({ id: '1', key: 'P-1', storyPoints: 0 }),
          issue({ id: '2', key: 'P-2', storyPoints: null }),
        ],
        { storyPointsField: SP_FIELD },
      ),
      defaultSettings(),
      5,
    );
    expect(report.estimationMode).toBe('points');
    const m = report.members[0];
    expect(m.workload).toBe(0);
    expect(m.issuesMissingEstimate).toBe(1); // hanya P-2
    expect(m.issueCount).toBe(2);
  });

  it('sebagian issue punya estimate → issuesMissingEstimate per anggota', () => {
    const report = buildWorkloadReport(
      sprintData(
        [
          issue({ id: '1', key: 'P-1', storyPoints: 5 }),
          issue({ id: '2', key: 'P-2', storyPoints: null }),
          issue({
            id: '3',
            key: 'P-3',
            storyPoints: 3,
            assignee: { accountId: 'acc-2', displayName: 'Bob' },
          }),
        ],
        { storyPointsField: SP_FIELD },
      ),
      defaultSettings(),
      5,
    );
    const alice = report.members.find((m) => m.accountId === 'acc-1')!;
    const bob = report.members.find((m) => m.accountId === 'acc-2')!;
    expect(alice.workload).toBe(5);
    expect(alice.issuesMissingEstimate).toBe(1);
    expect(bob.workload).toBe(3);
    expect(bob.issuesMissingEstimate).toBe(0);
  });

  it('semua issue tanpa estimate → fallback count, missingEstimate 0', () => {
    const report = buildWorkloadReport(
      sprintData([
        issue({ id: '1', key: 'P-1', storyPoints: null, originalEstimateSeconds: null }),
        issue({ id: '2', key: 'P-2', storyPoints: null, originalEstimateSeconds: null }),
      ]),
      defaultSettings(),
      5,
    );
    expect(report.estimationMode).toBe('count');
    expect(report.totals.workload).toBe(2);
    expect(report.members[0].issuesMissingEstimate).toBe(0);
  });

  it('time estimate negatif diteruskan apa adanya (temuan terdokumentasi)', () => {
    // Boundary internal: originalEstimateSeconds negatif → jam negatif
    // mengurangi workload. Jira tidak mengirim nilai ini dalam praktik,
    // tetapi pipeline tidak meng-klamp — didokumentasikan, bukan diubah.
    const report = buildWorkloadReport(
      sprintData([
        issue({
          id: '1',
          key: 'P-1',
          storyPoints: null,
          originalEstimateSeconds: -3600, // -1 jam
        }),
        issue({
          id: '2',
          key: 'P-2',
          storyPoints: null,
          originalEstimateSeconds: 7200, // +2 jam
        }),
      ]),
      defaultSettings(),
      5,
    );
    expect(report.estimationMode).toBe('time');
    expect(report.totals.workload).toBe(1); // -1 + 2
    expect(report.members[0].issuesMissingEstimate).toBe(0);
  });
});

describe('sprint analysis pada data tidak biasa', () => {
  it('sprint tanpa issue → analysis kosong valid', () => {
    const report = buildWorkloadReport(sprintData([]), defaultSettings(), 5);
    const analysis = buildSprintAnalysis(report, defaultSettings().thresholds);
    expect(analysis.members).toHaveLength(0);
    expect(analysis.unassignedIssues).toHaveLength(0);
    expect(analysis.complete).toBe(true);
    expect(analysis.overloadedCount).toBe(0);
  });
});
