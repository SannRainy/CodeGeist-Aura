import { useEffect, useState } from 'react';
import { useLanguage } from '../language';
import { getSprintAnalysis } from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import { buildDashboardSummary, simulateMoves, sprintRisk, teamBalanceScore } from '../../../../src/shared/dashboard';
import { buildRecommendations, type RedistributionRecommendation } from '../../../../src/shared/recommendations';
import { ESTIMATION_UNIT_LABEL } from '../../../../src/shared/workload';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import {
  ClassificationBadge,
  EvidenceList,
  formatWorkload,
} from './WorkloadPanel';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T; recommendations: RedistributionRecommendation[] }
  | { status: 'error'; error: ServiceError };

function ErrorBanner({ error }: { error: ServiceError }) {
  const { language, t } = useLanguage();
  const classified = classifyServiceError(error, language);
  return (
    <div className={`state-banner banner-${classified.kind}`} role="alert">
      <strong>{classified.title}</strong>
      <p>{classified.message}</p>
      <p className="muted">{t('Technical details', 'Detail teknis')}: {error.message}</p>
    </div>
  );
}

function formatPercent(value: number, language: 'en' | 'id'): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toLocaleString(language)}%`;
}

/**
 * View "Dashboard" (Stage 6b): KPI ringkas + member cards dengan
 * utilization bar. Data berasal dari getSprintAnalysis yang sama dengan
 * Analisis Sprint — agregasi murni via buildDashboardSummary.
 */
export default function Dashboard({ onReview }: { onReview: () => void }) {
  const { language, t } = useLanguage();
  const title = t('Dashboard', 'Dasbor');
  const [compare, setCompare] = useState(false);
  const [excluded, setExcluded] = useState<string[]>([]);
  const { sprintId, boardLacksSprintSupport } = useSprintContext();
  const [state, setState] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });

  // sprintId → analisis. Flag cancelled mencegah respons request lama
  // menimpa state ketika sprint berubah cepat atau komponen unmount.
  useEffect(() => {
    if (sprintId === null) return;
    let cancelled = false;
    setState({ status: 'loading' });
    getSprintAnalysis(sprintId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        const { recommendations } = buildRecommendations(result.data);
        setState({ status: 'ok', data: result.data, recommendations });
      } else {
        setState({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sprintId]);

  if (boardLacksSprintSupport || sprintId === null) {
    return (
      <section className="card">
        <h2>{title}</h2>
        <div className="state-banner banner-empty">
          <strong>{t('No sprint selected', 'Belum ada sprint dipilih')}</strong>
          <p>
            {t('Select a Scrum board and a sprint in Analysis Context to view the workload dashboard.',
              'Pilih board Scrum dan sprint di bagian Konteks Analisis untuk melihat dasbor beban kerja.')}
          </p>
        </div>
      </section>
    );
  }

  if (state.status === 'loading') {
    return (
      <section className="card">
        <h2>{title}</h2>
        <p className="muted">{t('Analyzing sprint…', 'Menganalisis sprint…')}</p>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section className="card">
        <h2>{title}</h2>
        <ErrorBanner error={state.error} />
      </section>
    );
  }

  const summary = buildDashboardSummary(state.data);
  const unit = ESTIMATION_UNIT_LABEL[summary.estimationMode];
  const mode = {
    points: t('Story points', 'Poin cerita'),
    time: t('Time', 'Waktu'),
    count: t('Issue count', 'Jumlah issue'),
  }[summary.estimationMode];
  const stoppedReason = summary.stoppedReason && {
    'max-pages': t('page limit reached', 'batas halaman tercapai'),
    'empty-next-token': t('missing next-page token', 'token halaman berikutnya tidak tersedia'),
    error: t('loading error', 'kesalahan saat memuat data'),
  }[summary.stoppedReason];
  const memberCount = (count: number) => `${count} ${t(count === 1 ? 'member' : 'members', 'anggota')}`;
  const overloaded = t('Overloaded members', 'Anggota kelebihan beban');
  const unassigned = t('Unassigned issues', 'Issue tanpa penanggung jawab');
  const { recommendations } = state;
  const selected = recommendations.filter(r => !excluded.includes(r.issueKey));
  const simulation = compare ? simulateMoves(state.data, selected) : null;

  // Skala bar: minimal 100% agar referensi 100% selalu terlihat;
  // jika ada utilisasi >100%, skala mengikuti nilai maksimum.
  const maxUtil = summary.members.reduce(
    (max, m) =>
      Math.max(max, m.utilizationPercent ?? 0, simulation?.utilization.get(m.accountId) ?? 0),
    100,
  );

  return (
    <>
      <section aria-label={t('Current sprint summary', 'Ringkasan sprint saat ini')}>
        {!summary.complete && (
          <div className="state-banner banner-warning" role="alert">
            <strong>{t('Incomplete data', 'Data tidak lengkap')}</strong>
            <p>
              {t('Only some sprint issues were loaded', 'Hanya sebagian issue sprint yang berhasil dimuat')}
              {stoppedReason && ` (${stoppedReason})`}.{' '}
              {t('The figures below cover only those issues.', 'Angka di bawah hanya mencakup issue tersebut.')}
            </p>
          </div>
        )}
        <div className="kpi-strip">
          <div className="kpi-card">
            <span className="kpi-value">
              {formatWorkload(summary.kpis.totalWorkload, unit, language)}
            </span>
            <span className="kpi-label">{t('Assigned workload', 'Beban yang ditugaskan')}</span>
          </div>
          <div className="kpi-card">
            <span className={`kpi-value${summary.kpis.overloadedCount ? ' kpi-value-danger' : ''}`}>
              {summary.kpis.overloadedCount}
            </span>
            <span className="kpi-label">{overloaded}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value">{summary.kpis.unassignedCount}</span>
            <span className="kpi-label">{unassigned}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value">
              {summary.kpis.averageUtilization === null
                ? t('Not available', 'Tidak tersedia')
                : formatPercent(summary.kpis.averageUtilization, language)}
            </span>
            <span className="kpi-label">
              {t('Average utilization', 'Rata-rata utilisasi')}
              {summary.kpis.averageUtilizationMemberCount > 0 &&
                ` (${memberCount(summary.kpis.averageUtilizationMemberCount)})`}
            </span>
          </div>
        </div>
        <p className="dashboard-meta muted">
          {t('Estimation mode', 'Mode estimasi')}: <strong>{mode}</strong>
          {summary.estimationSource === 'auto' ? t(' (automatic)', ' (otomatis)') : t(' (configured)', ' (dikonfigurasi)')}
          {' · '}
          {memberCount(summary.memberCount)} · sprint #{summary.sprintId}
        </p>
      </section>

      <section className="card">
        <div className="distribution-heading">
          <div>
            <h2>{t('Team workload distribution', 'Distribusi beban tim')}</h2>
            <span className="muted">
              {t('Black line: 100% capacity · Overload threshold', 'Garis hitam: kapasitas 100% · Ambang kelebihan beban')}: {state.data.thresholdsUsed.overloadPercent.toLocaleString(language)}%
            </span>
          </div>
          {recommendations.length > 0 && (
            <button className="compare-button" aria-expanded={compare} onClick={() => setCompare(!compare)}>
              {t('Compare impact', 'Bandingkan dampak')}
            </button>
          )}
        </div>
        {simulation && (
          <section className="simulation" aria-label={t('Redistribution simulation', 'Simulasi redistribusi')}>
            <div className="simulation-head">
              <strong>{t(
                `${selected.length} of ${recommendations.length} ${recommendations.length === 1 ? 'recommendation' : 'recommendations'} selected`,
                `${selected.length} dari ${recommendations.length} rekomendasi dipilih`,
              )}</strong>
              <button onClick={() => setExcluded([])} disabled={!excluded.length}>{t('Select all', 'Pilih semua')}</button>
              <button onClick={() => setExcluded(recommendations.map(r => r.issueKey))} disabled={!selected.length}>{t('Clear selection', 'Kosongkan')}</button>
            </div>
            {recommendations.map(r => (
              <label className="simulation-move" key={r.issueKey}>
                <input type="checkbox" checked={!excluded.includes(r.issueKey)}
                  onChange={e => setExcluded(e.target.checked
                    ? excluded.filter(key => key !== r.issueKey)
                    : [...excluded, r.issueKey])} />
                <span><strong>{r.issueKey}</strong> {r.summary}</span>
                <span>{r.fromMember?.displayName ?? t('Unassigned', 'Belum ditugaskan')} → <strong>{r.toMember.displayName}</strong></span>
                <span>{formatWorkload(r.estimateValue, r.estimateUnit, language)}</span>
              </label>
            ))}
            <div className="simulation-outcome" role="status">
              <span>{overloaded} <strong>{summary.kpis.overloadedCount} → {simulation.overloadedCount}</strong></span>
              <span>{unassigned} <strong>{summary.kpis.unassignedCount} → {simulation.unassignedCount}</strong></span>
            </div>
            <p className="muted">
              {t('Blue bars show projected utilization. Issue statuses and details stay the same. Nothing changes in Jira.',
                'Batang biru menunjukkan proyeksi utilisasi. Status dan rincian issue tetap seperti semula. Tidak ada perubahan di Jira.')}
              {selected.some(r => r.involvesSuggestedCapacity) && t(' The simulation uses suggested capacity.', ' Simulasi menggunakan kapasitas saran.')}
            </p>
          </section>
        )}
        <SprintRisk analysis={state.data} simulation={simulation} />
        <BalanceScore analysis={state.data} projected={simulation?.utilization} />
        {summary.members.length === 0 ? (
          <div className="state-banner banner-empty">
            <strong>{t('No members', 'Tidak ada anggota')}</strong>
            <p>
              {t('No unfinished issues in this sprint have an assignee.', 'Tidak ada issue yang belum selesai dan sudah ditugaskan dalam sprint ini.')}
            </p>
          </div>
        ) : (
          <div className="member-grid">
            {state.data.members.map((m) => (
              <div key={m.accountId} className={`member-card level-${m.classification}`}>
                <div className="member-card-head">
                  <span className="member-name">{m.displayName}</span>
                  <ClassificationBadge
                    classification={m.classification}
                    suggested={m.classificationIsSuggested}
                  />
                </div>
                <div className="member-stats">
                  <span>
                    {formatWorkload(m.workload, unit, language)}
                    {m.issueCount > 0 && ` · ${m.issueCount} ${t(m.issueCount === 1 ? 'issue' : 'issues', 'issue')}`}
                  </span>
                  <span className="muted">
                    {t('Capacity', 'Kapasitas')}:{' '}
                    {m.capacity === null ? (
                      '—'
                    ) : (
                      <>
                        {m.capacity.toLocaleString(language, { maximumSignificantDigits: 21 })}
                        {m.capacityIsSuggested && !m.capacityConfigured && (
                          <span className="badge-suggested">{t('suggested', 'saran')}</span>
                        )}
                        {m.capacityConfigured && m.capacityIsSuggested && (
                          <span className="badge-suggested">{t('saved', 'tersimpan')}</span>
                        )}
                        {!m.capacityIsSuggested && (
                          <span className="badge-configured">{t('manual', 'manual')}</span>
                        )}
                      </>
                    )}
                  </span>
                </div>
                <div className="member-chart">
                  <UtilizationRow value={m.utilizationPercent} max={maxUtil} />
                  {simulation && <UtilizationRow projected value={simulation.utilization.get(m.accountId) ?? null} max={maxUtil} />}
                </div>
                <details className="member-issues">
                  <summary>{t('Issue details', 'Rincian issue')} ({m.issueCount})</summary>
                  <EvidenceList issues={m.evidence} />
                </details>
              </div>
            ))}
          </div>
        )}
        {recommendations.length > 0 && (
          <button className="review-link" onClick={onReview}>{t('Review all recommendations', 'Tinjau semua rekomendasi')} →</button>
        )}
      </section>
    </>
  );
}

function SprintRisk({ analysis, simulation }: {
  analysis: SprintAnalysis;
  simulation: ReturnType<typeof simulateMoves> | null;
}) {
  const { language, t } = useLanguage();
  const heading = t('Sprint risk', 'Risiko sprint');
  const riskLabels = {
    high: t('High', 'Tinggi'),
    review: t('Needs review', 'Perlu ditinjau'),
    unknown: t('Insufficient data', 'Data belum cukup'),
    clear: t('No risk indicated', 'Tidak ada indikasi'),
  };
  const current = sprintRisk(analysis);
  const unit = ESTIMATION_UNIT_LABEL[analysis.estimationMode];
  const scenarios = [{ key: 'current', title: t('Current', 'Saat ini'), risk: current }];
  if (simulation) scenarios.push({ key: 'projected', title: t('Projected', 'Proyeksi'), risk: sprintRisk(analysis, simulation) });
  return (
    <section className="sprint-risk" aria-label={heading}>
      <h3>{heading}</h3>
      <div className="risk-scenarios" aria-live="polite">
        {scenarios.map(({ key, title, risk }) => (
          <div key={key} className={`risk-${risk.level}`}>
            {title}: <strong>{riskLabels[risk.level]}</strong>
            {risk.overloaded.map(m => (
              <div key={m.accountId}>
                {m.displayName}: {formatPercent(m.value, language)} ({t('threshold', 'ambang')} {analysis.thresholdsUsed.overloadPercent.toLocaleString(language)}%{m.capacityIsSuggested && t(', suggested capacity', ', kapasitas saran')})
              </div>
            ))}
            {risk.unassigned.length > 0 && <details>
              <summary>{risk.unassigned.length} {t(risk.unassigned.length === 1 ? 'unassigned issue' : 'unassigned issues', 'issue tanpa penanggung jawab')}</summary>
              <EvidenceList issues={risk.unassigned} />
            </details>}
          </div>
        ))}
      </div>
      <p>
        {t('Measured workload including unassigned issues', 'Beban terukur termasuk issue tanpa penanggung jawab')}: <strong>{formatWorkload(current.demand, unit, language)}</strong>.
        {' '}{t('Recorded team capacity', 'Kapasitas anggota tercatat')}: {current.teamCapacity === null ? t('not available', 'tidak tersedia') : formatWorkload(current.teamCapacity, unit, language)}.
        {current.exceedsCapacity && <strong> {t('Workload exceeds capacity.', 'Beban melebihi kapasitas.')}</strong>}
      </p>
      {!analysis.complete && <p>{t('Partial data. Results only cover issues that loaded successfully.', 'Data parsial. Hasil hanya mencakup issue yang berhasil dimuat.')}</p>}
      {current.suggested.length > 0 && <p>{t('Confirm suggested capacity in Settings', 'Konfirmasi kapasitas saran di Pengaturan')}: {current.suggested.join(', ')}.</p>}
      {current.unknown.length > 0 && <p>{t('Check capacity', 'Periksa kapasitas')}: {current.unknown.join(', ')}.</p>}
      {current.missing.length > 0 && <details>
        <summary>{current.missing.length} {t(
          current.missing.length === 1 ? 'issue without an estimate, excluded from workload' : 'issues without estimates, excluded from workload',
          'issue tanpa estimasi, belum dihitung dalam beban',
        )}</summary>
        <EvidenceList issues={current.missing} />
      </details>}
    </section>
  );
}

function BalanceScore({ analysis, projected }: {
  analysis: SprintAnalysis;
  projected?: ReadonlyMap<string, number | null>;
}) {
  const { language, t } = useLanguage();
  const heading = t('Team Balance Score', 'Skor Keseimbangan Tim');
  const { members, complete } = analysis;
  const current = teamBalanceScore(members.map(m => m.utilizationExact));
  const after = projected ? teamBalanceScore(members.map(m => projected.get(m.accountId) ?? null)) : null;
  const missing = members.reduce((sum, m) => sum + m.issuesMissingEstimate, 0);
  let reason = '';
  if (!complete) reason = t('Sprint data is incomplete.', 'Data sprint belum lengkap.');
  else if (members.length < 2) reason = t('At least two members must have assigned work.', 'Perlu setidaknya dua anggota dengan tugas.');
  else if (missing) reason = t(
    missing === 1 ? '1 assigned issue has no estimate.' : `${missing} assigned issues have no estimates.`,
    `${missing} issue anggota belum memiliki estimasi.`,
  );
  else if (current === null || (projected && after === null)) reason = t('Utilization is unavailable for some members.', 'Utilisasi sebagian anggota tidak tersedia.');

  return (
    <section className="balance-score" aria-label={heading}>
      <div className="balance-heading">
        <strong>{heading}</strong>
        {!reason && members.some(m => m.capacityIsSuggested) && <span className="badge-suggested">{t('Suggested capacity', 'Kapasitas saran')}</span>}
      </div>
      {reason || current === null ? <p className="muted">{t('Score unavailable.', 'Skor tidak tersedia.')} {reason}</p> : (
        <div aria-live="polite" aria-atomic="true">
          <div className="balance-row">
            {t('Current', 'Saat ini')} <meter aria-label={t('Current score', 'Skor saat ini')} value={current} max={100} />
            <strong>{current.toLocaleString(language)} / 100</strong>
          </div>
          {after !== null && <div className="balance-row projected-score">
            {t('Projected', 'Proyeksi')} <meter aria-label={t('Projected score', 'Skor proyeksi')} value={after} max={100} />
            <strong>{after.toLocaleString(language)} / 100</strong>
          </div>}
        </div>
      )}
      <details>
        <summary>{t('How the score is calculated', 'Cara menghitung skor')}</summary>
        <p>{t(
          'The score is 100 minus the average absolute difference between each member’s utilization and the team average, in percentage points. The minimum score is 0.',
          'Skor = 100 dikurangi rata-rata selisih absolut utilisasi anggota terhadap rata-rata tim, dalam poin persentase. Skor terendah 0.',
        )}</p>
        <p>{t(
          'Only members with assigned work in this analysis count. Unassigned issues count only when assigned in the simulation. A score of 100 means utilization is equal, even if everyone is overloaded.',
          'Hanya anggota dengan tugas dalam analisis ini yang dihitung. Issue tanpa penanggung jawab baru masuk saat disimulasikan. Skor 100 berarti beban merata, meskipun semua anggota bisa saja kelebihan beban.',
        )}</p>
      </details>
    </section>
  );
}

function UtilizationRow({ value, max, projected = false }: {
  value: number | null;
  max: number;
  projected?: boolean;
}) {
  const { language, t } = useLanguage();
  return (
    <div className={`util-row${projected ? ' projected' : ''}`}>
      <span>{projected ? t('Projected', 'Proyeksi') : t('Current', 'Saat ini')}</span>
      {value === null ? <span>{t('Not available', 'Tidak tersedia')}</span> : <>
        <div className="util-bar util-bar-lg" aria-hidden="true">
          <div className="util-bar-fill" style={{ width: `${value / max * 100}%` }} />
          <div className="util-marker" style={{ left: `${100 / max * 100}%` }} />
        </div>
        <strong>{formatPercent(value, language)}</strong>
      </>}
    </div>
  );
}
