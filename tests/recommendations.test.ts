import { describe, expect, it } from 'vitest';
import {
  buildRecommendations,
  SKIPPED_REASON_LABEL,
  type RecommendationReport,
} from '../src/shared/recommendations';
import type {
  IssueEvidence,
  MemberAnalysis,
  MemberClassification,
  SprintAnalysis,
} from '../src/shared/analysis';
import { DEFAULT_CLASSIFICATION_THRESHOLDS } from '../src/shared/calculations';
import type { EstimationMode } from '../src/shared/types';
import { ESTIMATION_UNIT_LABEL } from '../src/shared/workload';

// ---------- helpers ----------

function ev(
  key: string,
  estimateValue: number | null,
  over: Partial<IssueEvidence> = {},
): IssueEvidence {
  return {
    key,
    summary: `Summary ${key}`,
    status: 'In Progress',
    issueType: 'Story',
    assigneeName: 'Alice',
    estimateValue,
    estimateUnit: 'story points',
    ...over,
  };
}

function classify(
  workload: number,
  capacity: number | null,
): MemberClassification {
  if (capacity === null || capacity <= 0) return 'unknown';
  const util = (workload / capacity) * 100;
  if (util >= DEFAULT_CLASSIFICATION_THRESHOLDS.overloadPercent) return 'overloaded';
  if (util >= DEFAULT_CLASSIFICATION_THRESHOLDS.watchPercent) return 'watch';
  return 'on-track';
}

function member(
  accountId: string,
  displayName: string,
  workload: number,
  capacity: number | null,
  opts: {
    suggested?: boolean;
    evidence?: IssueEvidence[];
    classification?: MemberClassification;
  } = {},
): MemberAnalysis {
  const capacityIsSuggested = opts.suggested ?? false;
  return {
    accountId,
    displayName,
    workload,
    issueCount: opts.evidence?.length ?? 0,
    issuesMissingEstimate: 0,
    issueKeys: (opts.evidence ?? []).map((e) => e.key),
    issues: [],
    capacity,
    capacityConfigured: capacity !== null && !capacityIsSuggested,
    capacityIsSuggested,
    utilizationExact:
      capacity !== null && capacity > 0 ? (workload / capacity) * 100 : null,
    utilizationPercent:
      capacity !== null && capacity > 0
        ? Math.round((workload / capacity) * 1000) / 10
        : null,
    classification: opts.classification ?? classify(workload, capacity),
    classificationIsSuggested: capacityIsSuggested,
    evidence: opts.evidence ?? [],
  };
}

function analysis(
  members: MemberAnalysis[],
  unassigned: IssueEvidence[] = [],
  opts: { complete?: boolean; mode?: EstimationMode } = {},
): SprintAnalysis {
  const mode = opts.mode ?? 'points';
  const classificationCounts: Record<MemberClassification, number> = {
    'on-track': 0,
    watch: 0,
    overloaded: 0,
    unknown: 0,
  };
  for (const m of members) classificationCounts[m.classification] += 1;
  return {
    sprintId: 1,
    estimationMode: mode,
    estimationSource: 'auto',
    storyPointsField: null,
    thresholdsUsed: { ...DEFAULT_CLASSIFICATION_THRESHOLDS },
    members,
    unassignedIssues: unassigned,
    totals: {
      workload: members.reduce((s, m) => s + m.workload, 0),
      memberCount: members.length,
      eligibleIssueCount: 0,
      unassignedCount: unassigned.length,
    },
    classificationCounts,
    overloadedCount: classificationCounts.overloaded,
    complete: opts.complete ?? true,
  };
}

// ---------- tests ----------

describe('buildRecommendations — prioritas & urutan', () => {
  it('unassigned dievaluasi sebelum issue overloaded meski estimasi lebih kecil', () => {
    const overloaded = member('acc-a', 'Alice', 12, 10, {
      evidence: [ev('A-1', 9)],
    });
    const spare = member('acc-b', 'Bob', 2, 100);
    const a = analysis([overloaded, spare], [ev('U-1', 1)]);
    const r = buildRecommendations(a);
    expect(r.recommendations).toHaveLength(2);
    expect(r.recommendations[0].issueKey).toBe('U-1');
    expect(r.recommendations[0].fromMember).toBeNull();
    expect(r.recommendations[1].issueKey).toBe('A-1');
  });

  it('dalam grup: estimateValue desc lalu issueKey asc', () => {
    const src = member('acc-a', 'Alice', 30, 10, {
      evidence: [ev('A-2', 5), ev('A-1', 5), ev('A-3', 8)],
    });
    const dst = member('acc-b', 'Bob', 0, 100);
    const r = buildRecommendations(analysis([src, dst]));
    const keys = r.recommendations.map((x) => x.issueKey);
    expect(keys).toEqual(['A-3', 'A-1', 'A-2']);
  });

  it('unassigned group juga diurutkan estimateValue desc lalu key asc', () => {
    const dst = member('acc-b', 'Bob', 0, 100);
    const a = analysis([dst], [ev('U-2', 3), ev('U-1', 3), ev('U-3', 7)]);
    const r = buildRecommendations(a);
    expect(r.recommendations.map((x) => x.issueKey)).toEqual([
      'U-3',
      'U-1',
      'U-2',
    ]);
  });

  it('grup overloaded diurutkan global lintas anggota', () => {
    const x = member('acc-x', 'Xavier', 12, 10, { evidence: [ev('X-9', 3)] });
    const y = member('acc-y', 'Yusuf', 12, 10, { evidence: [ev('Y-1', 5)] });
    const dst = member('acc-b', 'Bob', 0, 100);
    const r = buildRecommendations(analysis([x, y, dst]));
    expect(r.recommendations[0].issueKey).toBe('Y-1');
    expect(r.recommendations[1].issueKey).toBe('X-9');
  });
});

describe('buildRecommendations — maxRecommendations & simulasi', () => {
  function manyCandidates() {
    const src = member('acc-a', 'Alice', 60, 10, {
      evidence: [1, 2, 3, 4, 5, 6, 7].map((i) => ev(`A-${i}`, 8 - i)),
    });
    const dst = member('acc-b', 'Bob', 0, 1000);
    return analysis([src, dst]);
  }

  it('default max 5: kandidat ke-6+ tidak dievaluasi sama sekali', () => {
    const r = buildRecommendations(manyCandidates());
    expect(r.recommendations).toHaveLength(5);
    expect(r.maxRecommendations).toBe(5);
    // Kandidat yang belum dievaluasi tidak boleh muncul di skipped.
    const evaluatedKeys = new Set([
      ...r.recommendations.map((x) => x.issueKey),
      ...r.skipped.map((s) => s.issueKey),
    ]);
    expect(evaluatedKeys.has('A-6')).toBe(false);
    expect(evaluatedKeys.has('A-7')).toBe(false);
  });

  it('maxRecommendations=0 menghasilkan laporan kosong tanpa evaluasi', () => {
    const r = buildRecommendations(manyCandidates(), { maxRecommendations: 0 });
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped).toHaveLength(0);
  });

  it('maxRecommendations kustom dihormati', () => {
    const r = buildRecommendations(manyCandidates(), { maxRecommendations: 2 });
    expect(r.recommendations).toHaveLength(2);
    expect(r.maxRecommendations).toBe(2);
  });

  it.each([-1, NaN, Infinity, -Infinity])(
    'maxRecommendations %s → fallback default 5',
    (bad) => {
      const r = buildRecommendations(manyCandidates(), {
        maxRecommendations: bad,
      });
      expect(r.maxRecommendations).toBe(5);
      expect(r.recommendations).toHaveLength(5);
    },
  );

  it('maxRecommendations fraksional di-floor (2.5 → 2)', () => {
    const r = buildRecommendations(manyCandidates(), { maxRecommendations: 2.5 });
    expect(r.maxRecommendations).toBe(2);
    expect(r.recommendations).toHaveLength(2);
  });

  it('simulasi berurutan: penerima dipilih dari workload proyeksi terbaru', () => {
    // A overloaded 150% (15/10), issues 5 SP x3. B=4/10, C=4/10.
    const src = member('acc-a', 'Alice', 15, 10, {
      evidence: [ev('A-1', 5), ev('A-2', 5), ev('A-3', 5)],
    });
    const b = member('acc-b', 'Bob', 4, 10);
    const c = member('acc-c', 'Carol', 4, 10);
    const r = buildRecommendations(analysis([src, b, c]));
    // Rec1: B & C utilAfter sama (90%) → tie-break accountId → Bob.
    expect(r.recommendations[0].toMember.accountId).toBe('acc-b');
    // Rec2: Bob kini 9/10=90% +5 → 140% tidak eligible; Carol 9/10=90% → terpilih.
    expect(r.recommendations[1].toMember.accountId).toBe('acc-c');
    // Rec3: sumber A sudah 5/10=50% <100% → sumber-tidak-lagi-overload.
    expect(r.recommendations).toHaveLength(2);
    expect(r.skipped).toEqual([
      { issueKey: 'A-3', reason: 'sumber-tidak-lagi-overload' },
    ]);
  });

  it('before/after merepresentasikan state simulasi berurutan', () => {
    const src = member('acc-a', 'Alice', 12, 10, {
      evidence: [ev('A-1', 4), ev('A-2', 4)],
    });
    const dst = member('acc-b', 'Bob', 2, 10);
    const r = buildRecommendations(analysis([src, dst]));
    const [r1, r2] = r.recommendations;
    // Rec1: source 120%→80%, recipient 20%→60%.
    expect(r1.sourceUtilizationBefore).toBe(120);
    expect(r1.sourceUtilizationAfter).toBe(80);
    expect(r1.recipientUtilizationBefore).toBe(20);
    expect(r1.recipientUtilizationAfter).toBe(60);
    // Rec2: source 80%→40%, recipient 60%→100%? Tidak — 100% tidak <100.
    // Recipient check: (6+4)/10=100% → tidak eligible → A-2 skipped.
    expect(r2).toBeUndefined();
    expect(r.skipped).toEqual([
      { issueKey: 'A-2', reason: 'sumber-tidak-lagi-overload' },
    ]);
  });

  it('sumber turun di bawah ambang → sisa issue dicatat sumber-tidak-lagi-overload', () => {
    const src = member('acc-a', 'Alice', 12, 10, {
      evidence: [ev('A-1', 3), ev('A-2', 3), ev('A-3', 3)],
    });
    const dst = member('acc-b', 'Bob', 0, 100);
    const r = buildRecommendations(analysis([src, dst]));
    // Setelah A-1 pindah: A=9/10=90% <100 → A-2 & A-3 skipped.
    expect(r.recommendations.map((x) => x.issueKey)).toEqual(['A-1']);
    expect(r.skipped).toEqual([
      { issueKey: 'A-2', reason: 'sumber-tidak-lagi-overload' },
      { issueKey: 'A-3', reason: 'sumber-tidak-lagi-overload' },
    ]);
    expect(r.recommendations[0].sourceUtilizationAfter).toBe(90);
  });

  it('anggota yang tadinya sumber boleh menjadi penerima setelah turun di bawah ambang', () => {
    // A: cap20 w22 (110%) issue 12SP; C: cap10 w12 (120%) issue 6SP; B: cap20 w4.
    const a = member('acc-a', 'Alice', 22, 20, { evidence: [ev('A-1', 12)] });
    const c = member('acc-c', 'Carol', 12, 10, { evidence: [ev('C-1', 6)] });
    const b = member('acc-b', 'Bob', 4, 20);
    const r = buildRecommendations(analysis([a, c, b]));
    expect(r.recommendations).toHaveLength(2);
    expect(r.recommendations[0].issueKey).toBe('A-1');
    expect(r.recommendations[0].toMember.accountId).toBe('acc-b');
    // Setelah A-1 pindah, A=10/20=50%; C-1 dapat ke A (16/20=80%<100).
    expect(r.recommendations[1].issueKey).toBe('C-1');
    expect(r.recommendations[1].toMember.accountId).toBe('acc-a');
    expect(r.recommendations[1].recipientUtilizationAfter).toBe(80);
  });
});

describe('buildRecommendations — kelayakan anggota', () => {
  it('anggota tidak boleh menerima issue miliknya sendiri', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 5)] });
    const r = buildRecommendations(analysis([src]));
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped).toEqual([
      { issueKey: 'A-1', reason: 'tidak-ada-penerima-kapasitas' },
    ]);
  });

  it('unassigned tidak dapat ditempatkan jika satu-satunya anggota overload', () => {
    const src = member('acc-a', 'Alice', 15, 10);
    const r = buildRecommendations(analysis([src], [ev('U-1', 2)]));
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped).toEqual([
      { issueKey: 'U-1', reason: 'tidak-ada-penerima-kapasitas' },
    ]);
  });

  it('anggota unknown (kapasitas null) bukan penerima yang layak', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 3)] });
    const unknown = member('acc-u', 'Unknown', 5, null);
    const r = buildRecommendations(analysis([src, unknown]));
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped[0].reason).toBe('tidak-ada-penerima-kapasitas');
  });

  it('anggota capacity === 0 bukan penerima yang layak', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 3)] });
    const zero = member('acc-z', 'Zero', 1, 0);
    const r = buildRecommendations(analysis([src, zero]));
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped[0].reason).toBe('tidak-ada-penerima-kapasitas');
  });

  it('penerima tidak boleh menjadi overloaded setelah pemindahan', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 5)] });
    const dst = member('acc-b', 'Bob', 9, 10); // 90% — +5 → 140% tidak eligible
    const r = buildRecommendations(analysis([src, dst]));
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped[0].reason).toBe('tidak-ada-penerima-kapasitas');
  });

  it('penerima watch boleh menerima jika tetap di bawah ambang overload', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 1)] });
    const dst = member('acc-b', 'Bob', 9, 10); // 90% + 1 = 100%? tidak <100
    const dst2 = member('acc-c', 'Carol', 8, 10); // 80% + 1 = 90% <100
    const r = buildRecommendations(analysis([src, dst, dst2]));
    expect(r.recommendations[0].toMember.accountId).toBe('acc-c');
    expect(r.recommendations[0].recipientUtilizationAfter).toBe(90);
  });

  it('overloaded lain tidak bisa menjadi penerima (sudah ≥ ambang)', () => {
    const a = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 4)] });
    const c = member('acc-c', 'Carol', 15, 10, { evidence: [ev('C-1', 4)] });
    const r = buildRecommendations(analysis([a, c]));
    expect(r.recommendations).toHaveLength(0);
    expect(r.skipped.every((s) => s.reason === 'tidak-ada-penerima-kapasitas')).toBe(
      true,
    );
  });
});

describe('buildRecommendations — kapasitas saran', () => {
  it('penerima suggested ditandai dan reason menyebut kapasitas saran', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 3)] });
    const dst = member('acc-b', 'Bob', 2, 10, { suggested: true });
    const r = buildRecommendations(analysis([src, dst]));
    const rec = r.recommendations[0];
    expect(rec.recipientCapacityIsSuggested).toBe(true);
    expect(rec.involvesSuggestedCapacity).toBe(true);
    expect(rec.reason).toContain('kapasitas saran');
  });

  it('sumber suggested overloaded menandai involvesSuggestedCapacity', () => {
    const src = member('acc-a', 'Alice', 12, 10, {
      suggested: true,
      evidence: [ev('A-1', 3)],
    });
    const dst = member('acc-b', 'Bob', 0, 10);
    const r = buildRecommendations(analysis([src, dst]));
    expect(r.recommendations[0].involvesSuggestedCapacity).toBe(true);
    expect(r.recommendations[0].recipientCapacityIsSuggested).toBe(false);
    expect(r.recommendations[0].reason).toContain('kapasitas saran');
  });

  it('kapasitas manual penuh tidak melibatkan suggested', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 3)] });
    const dst = member('acc-b', 'Bob', 0, 10);
    const r = buildRecommendations(analysis([src, dst]));
    expect(r.recommendations[0].involvesSuggestedCapacity).toBe(false);
  });
});

describe('buildRecommendations — estimasi & data parsial', () => {
  it('estimateValue non-finite (NaN/±Infinity) → tanpa-estimasi, simulasi aman', () => {
    const src = member('acc-a', 'Alice', 12, 10, {
      evidence: [
        ev('A-1', NaN),
        ev('A-2', Infinity),
        ev('A-3', -Infinity),
        ev('A-4', 3),
      ],
    });
    const dst = member('acc-b', 'Bob', 0, 100);
    const a = analysis([src, dst]);
    const r = buildRecommendations(a);
    // Hanya A-4 yang valid; non-finite tidak boleh masuk proyeksi.
    expect(r.recommendations.map((x) => x.issueKey)).toEqual(['A-4']);
    expect(r.recommendations[0].estimateValue).toBe(3);
    expect(r.recommendations[0].recipientUtilizationAfter).toBe(3);
    expect(r.skipped).toEqual([
      { issueKey: 'A-1', reason: 'tanpa-estimasi' },
      { issueKey: 'A-2', reason: 'tanpa-estimasi' },
      { issueKey: 'A-3', reason: 'tanpa-estimasi' },
    ]);
    // Workload proyeksi tidak terkontaminasi oleh nilai non-finite.
    expect(r.recommendations.every((x) => Number.isFinite(x.estimateValue))).toBe(
      true,
    );
    expect(
      r.recommendations.every((x) =>
        Number.isFinite(x.recipientUtilizationAfter),
      ),
    ).toBe(true);
  });

  it('estimateValue null/0/negatif → skipped tanpa-estimasi', () => {
    const src = member('acc-a', 'Alice', 12, 10, {
      evidence: [ev('A-1', null), ev('A-2', 0), ev('A-3', -2), ev('A-4', 2)],
    });
    const dst = member('acc-b', 'Bob', 0, 100);
    const r = buildRecommendations(analysis([src, dst]));
    expect(r.recommendations.map((x) => x.issueKey)).toEqual(['A-4']);
    // Urutan evaluasi: estimateValue desc (2, 0, -2, null) → A-4 rec dulu,
    // lalu sisanya skipped tanpa-estimasi sesuai urutan sort deterministik.
    expect(r.skipped).toEqual([
      { issueKey: 'A-2', reason: 'tanpa-estimasi' },
      { issueKey: 'A-3', reason: 'tanpa-estimasi' },
      { issueKey: 'A-1', reason: 'tanpa-estimasi' },
    ]);
    expect(SKIPPED_REASON_LABEL['tanpa-estimasi']).toBeTruthy();
  });

  it('partialData true ketika analysis.complete false', () => {
    const dst = member('acc-b', 'Bob', 0, 10);
    expect(buildRecommendations(analysis([dst], [], { complete: false })).partialData).toBe(true);
    expect(buildRecommendations(analysis([dst])).partialData).toBe(false);
  });

  it('rekomendasi tetap dihasilkan saat data parsial', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 3)] });
    const dst = member('acc-b', 'Bob', 0, 10);
    const r = buildRecommendations(analysis([src, dst], [], { complete: false }));
    expect(r.partialData).toBe(true);
    expect(r.recommendations).toHaveLength(1);
  });

  it('estimationUnit konsisten dengan mode laporan', () => {
    const dst = member('acc-b', 'Bob', 0, 10);
    const un = [ev('U-1', 1, { estimateUnit: 'isu' })];
    const rCount = buildRecommendations(
      analysis([dst], un, { mode: 'count' }),
    );
    expect(rCount.estimationUnit).toBe(ESTIMATION_UNIT_LABEL.count);
    expect(rCount.recommendations[0].estimateUnit).toBe('isu');
    const rTime = buildRecommendations(
      analysis([dst], [ev('U-2', 2, { estimateUnit: 'jam' })], { mode: 'time' }),
    );
    expect(rTime.estimationUnit).toBe(ESTIMATION_UNIT_LABEL.time);
    expect(rTime.recommendations[0].estimateUnit).toBe('jam');
  });
});

describe('buildRecommendations — kontrak output', () => {
  it('unassigned: sourceUtilization null, tidak dikarang', () => {
    const dst = member('acc-b', 'Bob', 2, 10);
    const r = buildRecommendations(analysis([dst], [ev('U-1', 2)]));
    const rec = r.recommendations[0];
    expect(rec.fromMember).toBeNull();
    expect(rec.sourceUtilizationBefore).toBeNull();
    expect(rec.sourceUtilizationAfter).toBeNull();
    expect(rec.recipientUtilizationBefore).toBe(20);
    expect(rec.recipientUtilizationAfter).toBe(40);
    expect(rec.reason).toContain('belum memiliki assignee');
  });

  it('browseUrl diteruskan ke rekomendasi', () => {
    const src = member('acc-a', 'Alice', 12, 10, {
      evidence: [ev('A-1', 3, { browseUrl: 'https://x.atlassian.net/browse/A-1' })],
    });
    const dst = member('acc-b', 'Bob', 0, 10);
    const r = buildRecommendations(analysis([src, dst]));
    expect(r.recommendations[0].browseUrl).toBe(
      'https://x.atlassian.net/browse/A-1',
    );
  });

  it('reason memuat issueKey, nama anggota, dan persentase before/after', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 4)] });
    const dst = member('acc-b', 'Bob', 2, 10);
    const r = buildRecommendations(analysis([src, dst]));
    const { reason } = r.recommendations[0];
    expect(reason).toContain('A-1');
    expect(reason).toContain('Alice');
    expect(reason).toContain('Bob');
    expect(reason).toContain('120%');
    expect(reason).toContain('80%');
    expect(reason).toContain('story points');
  });

  it('tidak ada kandidat → recommendations kosong, skipped kosong', () => {
    const ok = member('acc-a', 'Alice', 5, 10);
    const r = buildRecommendations(analysis([ok]));
    expect(r.recommendations).toEqual([]);
    expect(r.skipped).toEqual([]);
    expect(r.partialData).toBe(false);
  });

  it('input analysis tidak dimutasi', () => {
    const src = member('acc-a', 'Alice', 12, 10, { evidence: [ev('A-1', 3)] });
    const dst = member('acc-b', 'Bob', 0, 10);
    const a = analysis([src, dst], [ev('U-1', 1)]);
    const before = JSON.stringify(a);
    buildRecommendations(a);
    expect(JSON.stringify(a)).toBe(before);
    expect(src.workload).toBe(12);
  });

  it('deterministik: input sama → output identik', () => {
    const src = member('acc-a', 'Alice', 15, 10, {
      evidence: [ev('A-1', 5), ev('A-2', 5), ev('A-3', 4)],
    });
    const dst = member('acc-b', 'Bob', 4, 10);
    const a = analysis([src, dst], [ev('U-1', 2), ev('U-2', 3)]);
    const r1: RecommendationReport = buildRecommendations(a);
    const r2: RecommendationReport = buildRecommendations(a);
    expect(r1).toEqual(r2);
  });
});

// ---------- Stage 7c: edge cases tambahan ----------

describe('buildRecommendations — edge cases Stage 7c', () => {
  it('semua issue unassigned + penerima eligible → rekomendasi tetap dihasilkan', () => {
    // Tanpa anggota overloaded, unassigned tetap menjadi sumber kandidat
    // (kontrak Stage 5: sumber = overloaded + unassigned unfinished).
    const ok = member('acc-b', 'Bob', 3, 10);
    const r = buildRecommendations(
      analysis([ok], [ev('U-1', 2), ev('U-2', 3)]),
    );
    expect(r.recommendations.length).toBeGreaterThan(0);
    expect(r.recommendations.every((rec) => rec.issueKey.startsWith('U-'))).toBe(true);
  });

  it('tidak ada overloaded & tidak ada unassigned → output kosong', () => {
    const ok = member('acc-a', 'Alice', 5, 10, { evidence: [ev('A-1', 5)] });
    const r = buildRecommendations(analysis([ok]));
    expect(r.recommendations).toEqual([]);
    expect(r.skipped).toEqual([]);
  });

  it('kandidat estimasi sama → urutan deterministik by issueKey', () => {
    const src = member('acc-a', 'Alice', 25, 10, {
      evidence: [ev('A-9', 4), ev('A-1', 4), ev('A-5', 4)],
    });
    // Kapasitas besar agar ketiga kandidat (4+4+4) masih di bawah ambang;
    // sumber 25/10 tetap overloaded setelah -12 → 13/10 = 130%.
    const dst = member('acc-b', 'Bob', 2, 20);
    const r = buildRecommendations(analysis([src, dst]));
    // Estimate sama → issueKey asc: A-1, A-5, A-9.
    expect(r.recommendations.map((rec) => rec.issueKey)).toEqual([
      'A-1',
      'A-5',
      'A-9',
    ]);
  });

  it('source tidak lagi overloaded → sisa kandidat skipped sumber-tidak-lagi-overload', () => {
    // Satu overloaded dengan dua issue kecil: setelah pemindahan pertama
    // sumber turun di bawah ambang → kandidat berikutnya diskip.
    const src = member('acc-a', 'Alice', 10.5, 10, {
      evidence: [ev('A-1', 1), ev('A-2', 1)],
    });
    const dst = member('acc-b', 'Bob', 5, 10);
    const r = buildRecommendations(analysis([src, dst]));
    // Utilisasi awal 105% → overloaded; setelah -1 → 95% (watch, bukan overloaded).
    expect(r.recommendations).toHaveLength(1);
    expect(r.skipped).toEqual([
      { issueKey: 'A-2', reason: 'sumber-tidak-lagi-overload' },
    ]);
  });
});
