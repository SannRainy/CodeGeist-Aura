import { useEffect, useState } from 'react';
import { getSprintIssues } from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { useLanguage } from '../language';
import WorkloadPanel, { ErrorBanner, IncompleteData } from './WorkloadPanel';
import IssueLink from './IssueLink';
import type {
  JiraIssueRecord,
  ServiceError,
  SprintIssuesData,
} from '../../../../src/shared/jiraTypes';

type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

const idle = { status: 'idle' } as const;

function formatEstimate(seconds: number | null, language: 'en' | 'id'): string {
  if (seconds === null) return '—';
  const hours = seconds / 3600;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}${language === 'en' ? 'h' : 'j'}`;
}

/**
 * View "Analisis Sprint" (Stage 6a): tabel issue sprint + WorkloadPanel.
 * Konteks proyek/board/sprint berasal dari SprintContext global (App) —
 * komponen ini tidak lagi memiliki selector sendiri.
 */
export default function JiraExplorer() {
  const { language, t } = useLanguage();
  const { sprintId, boardLacksSprintSupport } = useSprintContext();
  const [issues, setIssues] = useState<LoadState<SprintIssuesData>>(idle);

  // sprint → issues (dari konteks global)
  useEffect(() => {
    if (sprintId === null) {
      setIssues(idle);
      return;
    }
    let cancelled = false;
    setIssues({ status: 'loading' });
    getSprintIssues(sprintId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setIssues({ status: 'ok', data: result.data });
      } else {
        setIssues({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sprintId]);

  const issueData = issues.status === 'ok' ? issues.data : null;

  return (
    <>
      <section className="card">
        <h2>{t('Sprint Issues', 'Isu Sprint')}</h2>
        {boardLacksSprintSupport && (
          <p className="muted">
            {t('Cannot load issues because the selected board does not support sprints.',
              'Isu tidak dapat dimuat karena papan yang dipilih tidak mendukung sprint.')}
          </p>
        )}
        {sprintId === null && !boardLacksSprintSupport && (
          <p className="muted">{t('Select a sprint to load issues.', 'Pilih sprint untuk memuat isu.')}</p>
        )}
        {issues.status === 'loading' && (
          <p className="muted">{t('Loading sprint issues…', 'Memuat isu sprint…')}</p>
        )}
        {issues.status === 'error' && <ErrorBanner error={issues.error} />}
        {issues.status === 'ok' && issueData && (
          <>
            {!issueData.complete && <IncompleteData reason={issueData.stoppedReason} />}
            {issueData.issues.length === 0 ? (
              <div className="state-banner banner-empty">
                <strong>{t('Empty sprint', 'Sprint kosong')}</strong>
                <p>{t('There are no issues in this sprint.', 'Tidak ada isu dalam sprint ini.')}</p>
              </div>
            ) : (
              <>
                <p className="muted">
                  {issueData.uniqueIssues} {t(issueData.uniqueIssues === 1 ? 'unique issue' : 'unique issues', 'isu unik')}
                  {' · '}
                  {issueData.complete
                    ? t('complete data', 'data lengkap')
                    : t('partial data', 'data parsial')}
                  {issueData.pagesFetched > 1 &&
                    ` · ${issueData.pagesFetched} ${t('pages fetched', 'halaman diambil')}`}
                </p>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Key', 'Kunci')}</th>
                        <th>{t('Summary', 'Ringkasan')}</th>
                        <th>Status</th>
                        <th>{t('Type', 'Tipe')}</th>
                        <th>{t('Assignee', 'Penanggung Jawab')}</th>
                        <th title={t('Story points', 'Poin cerita')}>SP</th>
                        <th>{t('Estimate', 'Estimasi')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issueData.issues.map((issue: JiraIssueRecord) => (
                        <tr key={issue.id}>
                          <td className="mono">
                            <IssueLink
                              issueKey={issue.key}
                              browseUrl={issue.browseUrl}
                            />
                          </td>
                          <td>{issue.summary}</td>
                          <td>{issue.status}</td>
                          <td>{issue.issueType}</td>
                          <td>{issue.assignee?.displayName ?? '—'}</td>
                          <td>{issue.storyPoints ?? '—'}</td>
                          <td>{formatEstimate(issue.originalEstimateSeconds, language)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {sprintId !== null && !boardLacksSprintSupport && (
        <WorkloadPanel sprintId={sprintId} />
      )}
    </>
  );
}
