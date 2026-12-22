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
import { useLanguage } from '../language';
import { formatWorkload, unitLabel } from './UnassignedIssueList';

const skippedEnglish: typeof SKIPPED_REASON_LABEL = {
  'tanpa-estimasi': 'The estimate is missing or zero',
  'sumber-tidak-lagi-overload': 'Earlier moves already brought the assignee below the overload threshold',
  'tidak-ada-penerima-kapasitas': 'No eligible member has enough remaining capacity',
};

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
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

function RecommendationItem({
  rec,
}: {
  rec: RedistributionRecommendation;
}) {
  const { language, t } = useLanguage();
  const fromLabel = rec.fromMember?.displayName ?? t('Unassigned', 'Belum ditugaskan');
  return (
    <li className="recommendation-item">
      <div className="recommendation-head">
        <IssueLink issueKey={rec.issueKey} browseUrl={rec.browseUrl} />{' '}
        <span className="muted">{rec.summary}</span>
        {rec.involvesSuggestedCapacity && (
          <span
            className="badge-suggested"
            title={t('This projection uses suggested capacity, not confirmed capacity', 'Simulasi memakai kapasitas saran, bukan kapasitas terkonfirmasi')}
          >
            {t('suggested capacity', 'kapasitas saran')}
          </span>
        )}
      </div>
      <p className="recommendation-flow">
        {fromLabel} → <strong>{rec.toMember.displayName}</strong>
        {' · '}
        {formatWorkload(rec.estimateValue, rec.estimateUnit, language)}
      </p>
      <p className="muted recommendation-util">
        {rec.fromMember !== null &&
          `${t('Current assignee', 'Sumber')}: ${rec.sourceUtilizationBefore}% → ${rec.sourceUtilizationAfter}% · `}
        {t('Recipient', 'Penerima')}: {rec.recipientUtilizationBefore}% →{' '}
        {rec.recipientUtilizationAfter}%
      </p>
      <p className="recommendation-reason">{t(rec.fromMember
        ? `Moving ${rec.issueKey} reduces ${fromLabel}’s workload while keeping ${rec.toMember.displayName} below the overload threshold.`
        : `${rec.issueKey} has no owner. ${rec.toMember.displayName} has the lowest projected utilization among eligible members.`, rec.reason)}</p>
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
  const { language, t } = useLanguage();
  const heading = t('Redistribution recommendations', 'Rekomendasi Redistribusi');
  const skipped = language === 'en' ? skippedEnglish : SKIPPED_REASON_LABEL;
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
        <h2>{heading}</h2>
        <p className="muted">{t('Calculating recommendations…', 'Menghitung rekomendasi beban kerja…')}</p>
      </section>
    );
  }
  if (state.status === 'error') {
    return (
      <section className="card">
        <h2>{heading}</h2>
        <ErrorBanner error={state.error} />
      </section>
    );
  }

  const data = state.data;

  return (
    <section className="card">
      <h2>{heading}</h2>
      {data.partialData && (
        <div className="state-banner banner-warning" role="alert">
          <strong>{t('Partial data', 'Data parsial')}</strong>
          <p>
            {t('Recommendations may change when all issues are available.', 'Rekomendasi dapat berubah setelah semua issue tersedia.')}
          </p>
        </div>
      )}
      <p className="muted">
        {t('Estimation unit', 'Satuan estimasi')}: <strong>{unitLabel(data.estimationUnit, language)}</strong> ·{' '}
        {t(`Up to ${data.maxRecommendations} recommendations`, `Maksimal ${data.maxRecommendations} rekomendasi`)}
      </p>
      <p className="recommendation-disclaimer">
        {t('Each step includes the previous moves. This simulation does not change assignments in Jira.',
          'Setiap langkah memperhitungkan langkah sebelumnya. Simulasi ini tidak mengubah penugasan di Jira.')}
      </p>

      {data.recommendations.length === 0 ? (
        <div className="state-banner banner-empty">
          <strong>{t('No recommendations', 'Tidak ada rekomendasi')}</strong>
          <p>
            {t('No eligible work can be redistributed within the available capacity.', 'Tidak ada tugas yang bisa dipindahkan sesuai kapasitas yang tersedia.')}
          </p>
        </div>
      ) : (
        <ol className="recommendation-list">
          {data.recommendations.map((rec) => (
            <RecommendationItem key={rec.issueKey} rec={rec} />
          ))}
        </ol>
      )}

      {data.skipped.length > 0 && (
        <details className="skipped-section">
          <summary>
            {t(`Skipped issues: ${data.skipped.length}`, `Issue yang dilewati: ${data.skipped.length}`)}
          </summary>
          <ul className="evidence-list">
            {data.skipped.map((s) => (
              <li key={s.issueKey}>
                <span className="mono">{s.issueKey}</span>{' '}
                <span className="muted"> · {skipped[s.reason]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
