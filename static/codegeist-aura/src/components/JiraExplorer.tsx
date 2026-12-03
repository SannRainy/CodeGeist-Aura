import { useEffect, useState } from 'react';
import { getSprintIssues } from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import WorkloadPanel from './WorkloadPanel';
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

function formatEstimate(seconds: number | null): string {
  if (seconds === null) return '—';
  const hours = seconds / 3600;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}j`;
}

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

/**
 * View "Analisis Sprint" (Stage 6a): tabel issue sprint + WorkloadPanel.
 * Konteks proyek/board/sprint berasal dari SprintContext global (App) —
 * komponen ini tidak lagi memiliki selector sendiri.
 */
export default function JiraExplorer() {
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
        <h2>Issue Sprint</h2>
        {boardLacksSprintSupport && (
          <p className="muted">
            Issue tidak dapat dimuat — board yang dipilih tidak mendukung
            sprint.
          </p>
        )}
        {sprintId === null && !boardLacksSprintSupport && (
          <p className="muted">Pilih sprint untuk memuat issue.</p>
        )}
        {issues.status === 'loading' && (
          <p className="muted">Memuat issue dari sprint…</p>
        )}
        {issues.status === 'error' && <ErrorBanner error={issues.error} />}
        {issues.status === 'ok' && issueData && (
          <>
            {!issueData.complete && (
              <div className="state-banner banner-warning" role="alert">
                <strong>Data tidak lengkap</strong>
                <p>
                  Pengambilan issue terhenti sebelum semua halaman diperoleh
                  ({issueData.stoppedReason ?? 'unknown'}). Jumlah di bawah
                  adalah data parsial, bukan data lengkap.
                </p>
              </div>
            )}
            {issueData.issues.length === 0 ? (
              <div className="state-banner banner-empty">
                <strong>Sprint kosong</strong>
                <p>Tidak ada issue dalam sprint ini.</p>
              </div>
            ) : (
              <>
                <p className="muted">
                  {issueData.uniqueIssues} issue unik
                  {issueData.complete
                    ? ' — data lengkap'
                    : ' — data parsial'}
                  {issueData.pagesFetched > 1 &&
                    ` — ${issueData.pagesFetched} halaman diambil`}
                </p>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Key</th>
                        <th>Summary</th>
                        <th>Status</th>
                        <th>Tipe</th>
                        <th>Assignee</th>
                        <th>SP</th>
                        <th>Estimasi</th>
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
                          <td>{formatEstimate(issue.originalEstimateSeconds)}</td>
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
