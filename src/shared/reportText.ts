import { buildDashboardSummary } from './dashboard';
import type { SprintAnalysis } from './analysis';
import { ESTIMATION_UNIT_LABEL } from './workload';

/**
 * Generator teks Laporan Tim (Stage 6d). Pure dan deterministik:
 * - Waktu pembuatan diberikan lewat parameter `generatedAt` — tidak
 *   ada pembacaan waktu sistem di dalam fungsi.
 * - Input yang sama + timestamp yang sama → output yang sama.
 * - Semua metrik bersumber dari SprintAnalysis (via buildDashboardSummary
 *   Stage 6b) — tidak ada perhitungan workload/klasifikasi baru.
 */

export interface ReportContext {
  projectName: string;
  projectKey: string;
  sprintName: string;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function fmtNum(n: number): string {
  const r = round1(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function fmtPercent(n: number): string {
  return `${fmtNum(n)}%`;
}

/** Format timestamp deterministik UTC: "YYYY-MM-DD HH:mm:ss UTC". */
export function formatReportTimestamp(d: Date): string {
  const p = (x: number) => String(x).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`
  );
}

function shareOf(workload: number, total: number): number | null {
  if (!Number.isFinite(total) || total <= 0) return null;
  return (workload / total) * 100;
}

/**
 * Bangun teks laporan tim dari SprintAnalysis.
 * `generatedAt` wajib eksplisit agar output deterministik dan dapat
 * diuji — caller (UI) yang memutuskan waktu pembuatan laporan.
 */
export function buildReportText(
  analysis: SprintAnalysis,
  ctx: ReportContext,
  generatedAt: Date,
  language: 'en' | 'id' = 'id',
): string {
  const summary = buildDashboardSummary(analysis);
  const t = (en: string, id: string) => language === 'en' ? en : id;
  const workloadText = (value: number) => {
    const unit = { points: 'story point', time: 'hour', count: 'issue' }[summary.estimationMode];
    return `${fmtNum(value)} ${t(unit + (round1(value) === 1 ? '' : 's'), ESTIMATION_UNIT_LABEL[summary.estimationMode])}`;
  };
  const lines: string[] = [];

  lines.push(`${t('TEAM REPORT', 'LAPORAN TIM')} — CODEGEIST-AURA`);
  lines.push(`${t('Generated', 'Dibuat')}: ${formatReportTimestamp(generatedAt)}`);
  lines.push(`${t('Project', 'Proyek')}: ${ctx.projectName} (${ctx.projectKey})`);
  lines.push(`Sprint: ${ctx.sprintName} (id ${summary.sprintId})`);
  lines.push('');

  lines.push(
    `${t('Estimation mode', 'Mode estimasi')}: ${summary.estimationMode} (${
      summary.estimationSource === 'auto' ? t('automatic', 'otomatis') : t('configured', 'dikonfigurasi')
    })`,
  );
  if (analysis.storyPointsField) {
    lines.push(
      `${t('Story Points field', 'Field Story Points')}: ${analysis.storyPointsField.name} (${analysis.storyPointsField.id})`,
    );
  }
  lines.push(
    `${t('Thresholds', 'Ambang')}: watch ≥ ${analysis.thresholdsUsed.watchPercent}% · overloaded ≥ ${analysis.thresholdsUsed.overloadPercent}%`,
  );
  lines.push(
    `${t('Data status', 'Status data')}: ${
      summary.complete
        ? t('COMPLETE', 'LENGKAP')
        : t(
            `PARTIAL — issue retrieval stopped (${summary.stoppedReason ?? 'unknown'}); the figures below are incomplete`,
            `PARSIAL — pengambilan issue terhenti (${summary.stoppedReason ?? 'unknown'}); angka di bawah data parsial`,
          )
    }`,
  );
  lines.push('');

  // ---------- KPI ----------
  const { averageUtilization, averageUtilizationMemberCount: count, overloadedCount, unassignedCount } = summary.kpis;
  lines.push(t('KPI SUMMARY', 'RINGKASAN KPI'));
  lines.push(`- Total workload: ${workloadText(summary.kpis.totalWorkload)}`);
  lines.push(`- ${t('Overloaded members', 'Anggota overloaded')}: ${overloadedCount}`);
  lines.push(`- ${t('Unassigned issues', 'Issue belum ditugaskan')}: ${unassignedCount}`);
  lines.push(
    averageUtilization === null
      ? t('- Average utilization: unavailable (no members with valid capacity)',
          '- Rata-rata utilisasi: tidak tersedia (tidak ada anggota dengan kapasitas valid)')
      : t(`- Average utilization: ${fmtPercent(averageUtilization)} (based on ${count} ${count === 1 ? 'member' : 'members'})`,
          `- Rata-rata utilisasi: ${fmtPercent(averageUtilization)} (dasar: ${count} anggota)`),
  );
  lines.push('');

  // ---------- Overloaded ----------
  const overloaded = analysis.members.filter(
    (m) => m.classification === 'overloaded',
  );
  lines.push(`${t('OVERLOADED MEMBERS', 'ANGGOTA OVERLOADED')} (${overloaded.length})`);
  if (overloaded.length === 0) {
    lines.push(t('- No overloaded members.', '- Tidak ada anggota overloaded.'));
  } else {
    for (const m of overloaded) {
      const util =
        m.utilizationPercent === null ? t('utilization unavailable', 'utilisasi tidak tersedia') : fmtPercent(m.utilizationPercent);
      const capNote = m.classificationIsSuggested
        ? t(' [classification based on suggested capacity]', ' [klasifikasi dari kapasitas saran]') : '';
      lines.push(`- ${m.displayName}: ${util}${capNote}`);
    }
  }
  lines.push('');

  // ---------- Konsentrasi & top 3 ----------
  const totalWorkload = summary.kpis.totalWorkload;
  const ranked = analysis.members
    .filter((m) => m.workload > 0)
    .slice(0, 3);
  lines.push(t('WORKLOAD CONCENTRATION', 'KONSENTRASI BEBAN'));
  if (ranked.length === 0 || totalWorkload <= 0) {
    lines.push(t('- No measurable workload to analyze.', '- Tidak ada beban terukur untuk dianalisis.'));
  } else {
    const shares = ranked.map((m) => ({
      name: m.displayName,
      share: shareOf(m.workload, totalWorkload),
    }));
    const top3Share = shares.reduce((s, x) => s + (x.share ?? 0), 0);
    lines.push(t(
      `- Top ${ranked.length} ${ranked.length === 1 ? 'member accounts' : 'members account'} for ${fmtPercent(top3Share)} of total workload:`,
      `- Top ${ranked.length} anggota menyumbang ${fmtPercent(top3Share)} total workload:`,
    ));
    for (let i = 0; i < ranked.length; i++) {
      const m = ranked[i];
      const share = shares[i].share;
      lines.push(
        `  ${i + 1}. ${m.displayName} — ${workloadText(m.workload)}` +
          (share === null ? '' : ` (${fmtPercent(share)})`),
      );
    }
    const topShare = shares[0]?.share ?? null;
    if (topShare !== null) {
      lines.push(t(
        `- ${shares[0].name} has the largest share at ${fmtPercent(topShare)} of total workload.`,
        `- Anggota terbesar (${shares[0].name}) memikul ${fmtPercent(topShare)} total workload.`,
      ));
    }
  }
  lines.push('');

  // ---------- Temuan utama (deterministik) ----------
  lines.push(t('KEY FINDINGS', 'TEMUAN UTAMA'));
  const findings: string[] = [];
  if (!summary.complete) {
    findings.push(t(
      'Sprint data is incomplete. The figures in this report reflect only the available data.',
      'Data sprint parsial — angka di laporan ini adalah data parsial, bukan data lengkap.',
    ));
  }
  if (overloadedCount > 0) {
    findings.push(t(
      `${overloadedCount} ${overloadedCount === 1 ? 'member is' : 'members are'} at or above the overload threshold (≥ ${analysis.thresholdsUsed.overloadPercent}%).`,
      `${overloadedCount} anggota melebihi ambang overloaded (≥ ${analysis.thresholdsUsed.overloadPercent}%).`,
    ));
  }
  if (unassignedCount > 0) {
    findings.push(t(
      `${unassignedCount} unfinished ${unassignedCount === 1 ? 'issue is' : 'issues are'} unassigned.`,
      `${unassignedCount} issue unfinished belum memiliki assignee.`,
    ));
  }
  if (averageUtilization === null) {
    findings.push(t(
      'Average utilization is unavailable because no members have valid capacity. Consider setting capacity manually.',
      'Tidak ada anggota dengan kapasitas valid — utilisasi tidak dapat dirata-rata; pertimbangkan mengatur kapasitas manual.',
    ));
  } else if (averageUtilization >= analysis.thresholdsUsed.overloadPercent) {
    findings.push(t(
      `Average team utilization (${fmtPercent(averageUtilization)}) has reached the overload threshold.`,
      `Rata-rata utilisasi tim ${fmtPercent(averageUtilization)} sudah mencapai ambang overloaded.`,
    ));
  }
  if (summary.members.length === 0) {
    findings.push(t('No members have unfinished issues in this sprint.', 'Tidak ada anggota dengan issue unfinished dalam sprint ini.'));
  }
  if (findings.length === 0) {
    findings.push(t('No significant overload or unassigned work found.', 'Tidak ada temuan overload atau unassigned yang signifikan.'));
  }
  for (const f of findings) lines.push(`- ${f}`);
  lines.push('');
  lines.push(t(
    'Note: This report is generated automatically from read-only Jira data. Suggested capacity assumes an even workload split, not a manual setting.',
    'Catatan: laporan dihasilkan otomatis dari data Jira (read-only). ' +
      'Kapasitas "saran" adalah pembagian merata beban, bukan konfigurasi manual.',
  ));

  return lines.join('\n');
}
