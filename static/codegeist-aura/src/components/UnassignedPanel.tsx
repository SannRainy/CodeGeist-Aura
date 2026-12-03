import { useCallback, useEffect, useState } from 'react';
import { getSprintAnalysis } from '../services/bridge';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import UnassignedIssueList from './UnassignedIssueList';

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

/**
 * View "Tugas Belum Ditugaskan" (Stage 6a): daftar issue unfinished
 * tanpa assignee dari SprintAnalysis — read-only, data sama dengan
 * section unassigned di Analisis Sprint.
 */
export default function UnassignedPanel({ sprintId }: { sprintId: number }) {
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
      <h2>Tugas Belum Ditugaskan</h2>
      {state.status === 'loading' && (
        <p className="muted">Mengambil data sprint…</p>
      )}
      {state.status === 'error' && <ErrorBanner error={state.error} />}
      {state.status === 'ok' && (
        <>
          {!state.data.complete && (
            <div className="state-banner banner-warning" role="alert">
              <strong>Data tidak lengkap</strong>
              <p>
                Issue sprint terambil parsial — daftar di bawah bukan data
                lengkap.
              </p>
            </div>
          )}
          {state.data.unassignedIssues.length === 0 ? (
            <div className="state-banner banner-empty">
              <strong>Semua issue tertugaskan</strong>
              <p>
                Tidak ada issue unfinished tanpa assignee dalam sprint ini.
              </p>
            </div>
          ) : (
            <>
              <p className="muted">
                {state.data.unassignedIssues.length} issue unfinished tanpa
                assignee dalam sprint ini.
              </p>
              <UnassignedIssueList issues={state.data.unassignedIssues} />
            </>
          )}
        </>
      )}
    </section>
  );
}
