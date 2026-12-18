import { describe, expect, it } from 'vitest';
import {
  buildReportText,
  formatReportTimestamp,
} from '../src/shared/reportText';
import type {
  MemberAnalysis,
  SprintAnalysis,
} from '../src/shared/analysis';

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

const CTX = { projectName: 'Kanban Proj', projectKey: 'KAN', sprintName: 'Sprint 12' };
const GENERATED = new Date('2025-01-15T14:30:22Z');

function sampleAnalysis(): SprintAnalysis {
  return analysis({
    members: [
      member({
        accountId: 'a1',
        displayName: 'Alice',
        workload: 20,
        utilizationExact: 200,
        utilizationPercent: 200,
        classification: 'overloaded',
        capacity: 10,
        capacityConfigured: true,
      }),
      member({
        accountId: 'a2',
        displayName: 'Bob',
        workload: 10,
        utilizationExact: 100,
        utilizationPercent: 100,
        classification: 'overloaded',
        capacity: 10,
        capacityConfigured: true,
      }),
      member({
        accountId: 'a3',
        displayName: 'Carol',
        workload: 5,
        utilizationExact: 50,
        utilizationPercent: 50,
        classification: 'on-track',
        capacity: 10,
        capacityConfigured: false,
        capacityIsSuggested: true,
      }),
      member({ accountId: 'a4', displayName: 'Dave' }),
    ],
    totals: { workload: 35, memberCount: 4, eligibleIssueCount: 9, unassignedCount: 2 },
    unassignedIssues: [],
  });
}

describe('formatReportTimestamp', () => {
  it('format UTC deterministik', () => {
    expect(formatReportTimestamp(GENERATED)).toBe('2025-01-15 14:30:22 UTC');
  });
});

describe('buildReportText', () => {
  it('renders English sections without translating Jira names or changing metrics', () => {
    const data = sampleAnalysis();
    data.members[0].displayName = 'Anggota Utama';
    const ctx = { ...CTX, projectName: 'Proyek Baru', sprintName: 'Tahap Dua' };
    const text = buildReportText(data, ctx, GENERATED, 'en');
    expect(text).toContain('TEAM REPORT — CODEGEIST-AURA');
    expect(text).toContain('Generated: 2025-01-15 14:30:22 UTC');
    expect(text).toContain('Project: Proyek Baru (KAN)');
    expect(text).toContain('Sprint: Tahap Dua (id 5)');
    expect(text).toContain('Data status: COMPLETE');
    expect(text).toContain('KPI SUMMARY');
    expect(text).toContain('Average utilization: 116.7% (based on 3 members)');
    expect(text).toContain('OVERLOADED MEMBERS (2)');
    expect(text).toContain('WORKLOAD CONCENTRATION');
    expect(text).toContain('1. Anggota Utama — 20 story points (57.1%)');
    expect(text).toContain('KEY FINDINGS');
    expect(text).toContain('2 unfinished issues are unassigned.');
  });

  it.each([['time', 'hours'], ['count', 'issues']] as const)(
    'uses English %s units in partial reports', (estimationMode, unit) => {
      const data = analysis({ ...sampleAnalysis(), estimationMode, complete: false, stoppedReason: 'max-pages' });
      const text = buildReportText(data, CTX, GENERATED, 'en');
      expect(text).toContain('Data status: PARTIAL');
      expect(text).toContain('max-pages');
      expect(text).toContain(`Total workload: 35 ${unit}`);
      expect(text).toContain(`Alice — 20 ${unit}`);
    },
  );

  it('explains missing capacity and empty workload in English', () => {
    const text = buildReportText(analysis({}), CTX, GENERATED, 'en');
    expect(text).toContain('Average utilization: unavailable');
    expect(text).toContain('No overloaded members.');
    expect(text).toContain('No measurable workload to analyze.');
  });

  it('output deterministik untuk input + timestamp sama', () => {
    const a = sampleAnalysis();
    expect(buildReportText(a, CTX, GENERATED)).toBe(
      buildReportText(a, CTX, new Date(GENERATED.getTime())),
    );
  });

  it('berisi header, timestamp, proyek, dan sprint', () => {
    const text = buildReportText(sampleAnalysis(), CTX, GENERATED);
    expect(text).toContain('LAPORAN TIM — CODEGEIST-AURA');
    expect(text).toContain('2025-01-15 14:30:22 UTC');
    expect(text).toContain('Kanban Proj (KAN)');
    expect(text).toContain('Sprint 12');
  });

  it('memuat mode estimasi dan sumber', () => {
    const text = buildReportText(sampleAnalysis(), CTX, GENERATED);
    expect(text).toContain('Mode estimasi: points (otomatis)');
    const configured = analysis({
      ...sampleAnalysis(),
      estimationSource: 'config',
      estimationMode: 'time',
    });
    expect(buildReportText(configured, CTX, GENERATED)).toContain(
      'Mode estimasi: time (dikonfigurasi)',
    );
  });

  it('KPI: total workload, overloaded, unassigned, average + denominator', () => {
    const text = buildReportText(sampleAnalysis(), CTX, GENERATED);
    expect(text).toContain('- Total workload: 35 story points');
    expect(text).toContain('- Anggota overloaded: 2');
    expect(text).toContain('- Issue belum ditugaskan: 2');
    // (200+100+50)/3 = 116.7%, dasar 3 anggota (Dave null).
    expect(text).toContain('116.7% (dasar: 3 anggota)');
  });

  it('average null → "tidak tersedia", bukan 0%', () => {
    const noCap = analysis({
      members: [member({ accountId: 'a1', displayName: 'Solo' })],
      totals: { workload: 0, memberCount: 1, eligibleIssueCount: 1, unassignedCount: 0 },
    });
    const text = buildReportText(noCap, CTX, GENERATED);
    expect(text).toContain('tidak tersedia');
    expect(text).not.toContain('Rata-rata utilisasi: 0%');
    expect(text).not.toContain('Rata-rata utilisasi: 0.0%');
  });

  it('daftar overloaded lengkap dengan utilisasi', () => {
    const text = buildReportText(sampleAnalysis(), CTX, GENERATED);
    expect(text).toContain('ANGGOTA OVERLOADED (2)');
    expect(text).toContain('- Alice: 200%');
    expect(text).toContain('- Bob: 100%');
    expect(text).not.toContain('- Carol:');
  });

  it('top 3 konsentrasi dengan share persentase', () => {
    const text = buildReportText(sampleAnalysis(), CTX, GENERATED);
    // Total 35: Alice 20 (57.1%), Bob 10 (28.6%), Carol 5 (14.3%).
    expect(text).toContain('Top 3 anggota menyumbang 100% total workload');
    expect(text).toContain('1. Alice — 20 story points (57.1%)');
    expect(text).toContain('3. Carol — 5 story points (14.3%)');
    expect(text).toContain('Alice) memikul 57.1% total workload');
  });

  it('data parsial ditandai eksplisit di teks', () => {
    const partial = analysis({
      ...sampleAnalysis(),
      complete: false,
      stoppedReason: 'max-pages',
    });
    const text = buildReportText(partial, CTX, GENERATED);
    expect(text).toContain('Status data: PARSIAL');
    expect(text).toContain('max-pages');
    expect(text).toContain('data parsial');
  });

  it('data lengkap → status LENGKAP', () => {
    const text = buildReportText(sampleAnalysis(), CTX, GENERATED);
    expect(text).toContain('Status data: LENGKAP');
    expect(text).not.toContain('PARSIAL');
  });

  it('members kosong → temuan empty state', () => {
    const empty = analysis({ members: [] });
    const text = buildReportText(empty, CTX, GENERATED);
    expect(text).toContain('Tidak ada anggota overloaded');
    expect(text).toContain('tidak dapat dirata-rata');
    expect(text).toContain('Tidak ada anggota dengan issue unfinished');
  });

  it('tidak memutasi input analysis', () => {
    const a = sampleAnalysis();
    const snapshot = JSON.stringify(a);
    buildReportText(a, CTX, GENERATED);
    expect(JSON.stringify(a)).toBe(snapshot);
  });

  it('satuan estimasi konsisten (time mode → jam)', () => {
    const timeMode = analysis({
      ...sampleAnalysis(),
      estimationMode: 'time',
      members: [
        member({ accountId: 'a1', displayName: 'A', workload: 8 }),
      ],
      totals: { workload: 8, memberCount: 1, eligibleIssueCount: 1, unassignedCount: 0 },
    });
    const text = buildReportText(timeMode, CTX, GENERATED);
    expect(text).toContain('8 jam');
    expect(text).not.toContain('story points');
  });
});
