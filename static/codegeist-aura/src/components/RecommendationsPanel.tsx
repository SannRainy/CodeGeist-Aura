import { useCallback, useEffect, useState } from 'react';
import { getSprintRecommendations } from '../services/bridge';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import {
  SKIPPED_REASON_LABEL,
  type RecommendationReport,
  type RedistributionRecommendation,
} from '../../../../src/shared/recommendations';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import IssueLink from './IssueLink';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

function ErrorBanner({ error }: { error: ServiceError }) {
  const classified = classifyServiceError(error);
  return (
    <div className={`state-banner banner-${classified.kind}`} role="alert">
      <strong>{classified.title}</strong>
      <p>{classified.message}</p>
      <p className="muted">Detail teknis: {error.message}</p>
    </div>
  );
}

function formatEstimate(rec: RedistributionRecommendation): string {
  const v = Math.round(rec.estimateValue * 10) / 10;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${rec.estimateUnit}`;
}

function RecommendationItem({
  rec,
}: {
  rec: RedistributionRecommendation;
}) {
  const fromLabel = rec.fromMember?.displayName ?? 'Belum ditugaskan';
  return (
    <li className="recommendation-item">
      <div className="recommendation-head">
        <IssueLink issueKey={rec.issueKey} browseUrl={rec.browseUrl} />{' '}
        <span className="muted">{rec.summary}</span>
        {rec.involvesSuggestedCapacity && (
          <span
            className="badge-suggested"
            title="Simulasi melibatkan kapasitas saran, bukan kapasitas manual terkonfirmasi"
          >
            kapasitas saran
          </span>
        )}
      </div>
      <p className="recommendation-flow">
        {fromLabel} → <strong>{rec.toMember.displayName}</strong>
        {' · '}
        {formatEstimate(rec)}
      </p>
      <p className="muted recommendation-util">
        {rec.fromMember !== null &&
          `Sumber: ${rec.sourceUtilizationBefore}% → ${rec.sourceUtilizationAfter}% utilisasi · `}
        Penerima: {rec.recipientUtilizationBefore}% →{' '}
        {rec.recipientUtilizationAfter}% utilisasi
      </p>
      <p className="recommendation-reason">{rec.reason}</p>
    </li>
  );
}

/**
 * Panel rekomendasi redistribusi workload (Stage 5). Advisory read-only —
 * tidak mengubah assignee atau data Jira; perubahan dilakukan manual
 * oleh pengguna melalui Jira.
 */
export default function RecommendationsPanel({
  sprintId,
}: {
  sprintId: number;
}) {
  const [state, setState] = useState<LoadState<RecommendationReport>>({
    status: 'loading',
  });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const result = await getSprintRecommendations(sprintId);
    if (result.ok) {
      setState({ status: 'ok', data: result.data });
    } else {
      setState({ status: 'error', error: result.error });
    }
  }, [sprintId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') {
    return (
      <section className="card">
        <h2>Rekomendasi Redistribusi</h2>
        <p className="muted">Menghitung rekomendasi workload…</p>
      </section>
    );
  }
  if (state.status === 'error') {
    return (
      <section className="card">
        <h2>Rekomendasi Redistribusi</h2>
        <ErrorBanner error={state.error} />
      </section>
    );
  }

  const data = state.data;

  return (
    <section className="card">
      <h2>Rekomendasi Redistribusi</h2>
      {data.partialData && (
        <div className="state-banner banner-warning" role="alert">
          <strong>Data parsial</strong>
          <p>
            Rekomendasi dihitung dari data issue yang tidak lengkap — angka
            dapat berubah setelah pengambilan data selesai.
          </p>
        </div>
      )}
      <p className="muted">
        Mode estimasi: <strong>{data.estimationUnit}</strong> · Maksimal{' '}
        {data.maxRecommendations} rekomendasi
      </p>
      <p className="recommendation-disclaimer">
        Rekomendasi bersifat advisory. Codegeist-Aura tidak mengubah assignee
        atau data isu di Jira — perubahan dilakukan secara terpisah oleh
        pengguna melalui Jira.
      </p>

      {data.recommendations.length === 0 ? (
        <div className="state-banner banner-empty">
          <strong>Tidak ada rekomendasi</strong>
          <p>
            Tidak ada issue unassigned atau anggota overloaded yang dapat
            dipindahkan ke anggota dengan sisa kapasitas pada sprint ini.
          </p>
        </div>
      ) : (
        <ul className="recommendation-list">
          {data.recommendations.map((rec) => (
            <RecommendationItem key={rec.issueKey} rec={rec} />
          ))}
        </ul>
      )}

      {data.skipped.length > 0 && (
        <details className="skipped-section">
          <summary>
            {data.skipped.length} kandidat tidak direkomendasikan
          </summary>
          <ul className="evidence-list">
            {data.skipped.map((s) => (
              <li key={s.issueKey}>
                <span className="mono">{s.issueKey}</span>{' '}
                <span className="muted">— {SKIPPED_REASON_LABEL[s.reason]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
