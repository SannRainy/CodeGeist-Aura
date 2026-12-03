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
): string {
  const summary = buildDashboardSummary(analysis);
  const unit = ESTIMATION_UNIT_LABEL[summary.estimationMode];
  const lines: string[] = [];

  lines.push('LAPORAN TIM — CODEGEIST-AURA');
  lines.push(`Dibuat: ${formatReportTimestamp(generatedAt)}`);
  lines.push(`Proyek: ${ctx.projectName} (${ctx.projectKey})`);
  lines.push(`Sprint: ${ctx.sprintName} (id ${summary.sprintId})`);
  lines.push('');

  lines.push(
    `Mode estimasi: ${summary.estimationMode} (${
      summary.estimationSource === 'auto' ? 'otomatis' : 'dikonfigurasi'
    })`,
  );
  if (analysis.storyPointsField) {
    lines.push(
      `Field Story Points: ${analysis.storyPointsField.name} (${analysis.storyPointsField.id})`,
    );
  }
  lines.push(
    `Ambang: watch ≥ ${analysis.thresholdsUsed.watchPercent}% · overloaded ≥ ${analysis.thresholdsUsed.overloadPercent}%`,
  );
  lines.push(
    `Status data: ${
      summary.complete
        ? 'LENGKAP'
        : `PARSIAL — pengambilan issue terhenti (${summary.stoppedReason ?? 'unknown'}); angka di bawah data parsial`
    }`,
  );
  lines.push('');

  // ---------- KPI ----------
  lines.push('RINGKASAN KPI');
  lines.push(`- Total workload: ${fmtNum(summary.kpis.totalWorkload)} ${unit}`);
  lines.push(`- Anggota overloaded: ${summary.kpis.overloadedCount}`);
  lines.push(`- Issue belum ditugaskan: ${summary.kpis.unassignedCount}`);
  lines.push(
    summary.kpis.averageUtilization === null
      ? '- Rata-rata utilisasi: tidak tersedia (tidak ada anggota dengan kapasitas valid)'
      : `- Rata-rata utilisasi: ${fmtPercent(summary.kpis.averageUtilization)} (dasar: ${summary.kpis.averageUtilizationMemberCount} anggota)`,
  );
  lines.push('');

  // ---------- Overloaded ----------
  const overloaded = analysis.members.filter(
    (m) => m.classification === 'overloaded',
  );
  lines.push(`ANGGOTA OVERLOADED (${overloaded.length})`);
  if (overloaded.length === 0) {
    lines.push('- Tidak ada anggota overloaded.');
  } else {
    for (const m of overloaded) {
      const util =
        m.utilizationPercent === null ? 'utilisasi tidak tersedia' : fmtPercent(m.utilizationPercent);
      const capNote = m.classificationIsSuggested ? ' [klasifikasi dari kapasitas saran]' : '';
      lines.push(`- ${m.displayName}: ${util}${capNote}`);
    }
  }
  lines.push('');

  // ---------- Konsentrasi & top 3 ----------
  const totalWorkload = summary.kpis.totalWorkload;
  const ranked = analysis.members
    .filter((m) => m.workload > 0)
    .slice(0, 3);
  lines.push('KONSENTRASI BEBAN');
  if (ranked.length === 0 || totalWorkload <= 0) {
    lines.push('- Tidak ada beban terukur untuk dianalisis.');
  } else {
    const shares = ranked.map((m) => ({
      name: m.displayName,
      share: shareOf(m.workload, totalWorkload),
    }));
    const top3Share = shares.reduce((s, x) => s + (x.share ?? 0), 0);
    lines.push(
      `- Top ${ranked.length} anggota menyumbang ${fmtPercent(top3Share)} total workload:`,
    );
    for (let i = 0; i < ranked.length; i++) {
      const m = ranked[i];
      const share = shares[i].share;
      lines.push(
        `  ${i + 1}. ${m.displayName} — ${fmtNum(m.workload)} ${unit}` +
          (share === null ? '' : ` (${fmtPercent(share)})`),
      );
    }
    const topShare = shares[0]?.share ?? null;
    if (topShare !== null) {
      lines.push(
        `- Anggota terbesar (${shares[0].name}) memikul ${fmtPercent(topShare)} total workload.`,
      );
    }
  }
  lines.push('');

  // ---------- Temuan utama (deterministik) ----------
  lines.push('TEMUAN UTAMA');
  const findings: string[] = [];
  if (!summary.complete) {
    findings.push(
      'Data sprint parsial — angka di laporan ini adalah data parsial, bukan data lengkap.',
    );
  }
  if (summary.kpis.overloadedCount > 0) {
    findings.push(
      `${summary.kpis.overloadedCount} anggota melebihi ambang overloaded (≥ ${analysis.thresholdsUsed.overloadPercent}%).`,
    );
  }
  if (summary.kpis.unassignedCount > 0) {
    findings.push(
      `${summary.kpis.unassignedCount} issue unfinished belum memiliki assignee.`,
    );
  }
  if (summary.kpis.averageUtilization === null) {
    findings.push(
      'Tidak ada anggota dengan kapasitas valid — utilisasi tidak dapat dirata-rata; pertimbangkan mengatur kapasitas manual.',
    );
  } else if (summary.kpis.averageUtilization >= analysis.thresholdsUsed.overloadPercent) {
    findings.push(
      `Rata-rata utilisasi tim ${fmtPercent(summary.kpis.averageUtilization)} sudah mencapai ambang overloaded.`,
    );
  }
  if (summary.members.length === 0) {
    findings.push('Tidak ada anggota dengan issue unfinished dalam sprint ini.');
  }
  if (findings.length === 0) {
    findings.push('Tidak ada temuan overload atau unassigned yang signifikan.');
  }
  for (const f of findings) lines.push(`- ${f}`);
  lines.push('');
  lines.push(
    'Catatan: laporan dihasilkan otomatis dari data Jira (read-only). ' +
      'Kapasitas "saran" adalah pembagian merata beban, bukan konfigurasi manual.',
  );

  return lines.join('\n');
}
