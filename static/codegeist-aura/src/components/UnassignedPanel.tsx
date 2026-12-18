import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../language';
import { getSprintAnalysis } from '../services/bridge';
import { ErrorBanner, IncompleteData } from './WorkloadPanel';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import UnassignedIssueList from './UnassignedIssueList';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

/**
 * View "Tugas Belum Ditugaskan" (Stage 6a): daftar issue unfinished
 * tanpa assignee dari SprintAnalysis — read-only, data sama dengan
 * section unassigned di Analisis Sprint.
 */
export default function UnassignedPanel({ sprintId }: { sprintId: number }) {
  const { t } = useLanguage();
  const [state, setState] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const result = await getSprintAnalysis(sprintId);
    if (result.ok) {
      setState({ status: 'ok', data: result.data });
    } else {
      setState({ status: 'error', error: result.error });
    }
  }, [sprintId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="card">
      <h2>{t('Unassigned Issues', 'Tugas Belum Ditugaskan')}</h2>
      {state.status === 'loading' && (
        <p className="muted">{t('Loading sprint data…', 'Mengambil data sprint…')}</p>
      )}
      {state.status === 'error' && <ErrorBanner error={state.error} />}
      {state.status === 'ok' && (
        <>
          {!state.data.complete && <IncompleteData reason={state.data.stoppedReason} />}
          {state.data.unassignedIssues.length === 0 ? (
            <div className="state-banner banner-empty">
              <strong>{t('All issues assigned', 'Semua isu sudah ditugaskan')}</strong>
              <p>
                {t('No unfinished issues are unassigned in this sprint.',
                  'Semua isu yang belum selesai dalam sprint ini sudah memiliki penanggung jawab.')}
              </p>
            </div>
          ) : (
            <>
              <p className="muted">
                {t('Unassigned unfinished issues in this sprint', 'Isu yang belum selesai dan belum ditugaskan dalam sprint ini')}: {state.data.unassignedIssues.length}
              </p>
              <UnassignedIssueList issues={state.data.unassignedIssues} />
            </>
          )}
        </>
      )}
    </section>
  );
}
