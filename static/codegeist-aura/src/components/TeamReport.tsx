import { useEffect, useMemo, useState } from 'react';
import { getSprintAnalysis } from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import { buildReportText } from '../../../../src/shared/reportText';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import type { ServiceError } from '../../../../src/shared/jiraTypes';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

type CopyState = 'idle' | 'copying' | 'copied' | 'manual';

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
 * View "Laporan Tim" (Stage 6d): ringkasan workload sprint sebagai
 * plain text yang deterministik (buildReportText) dengan tombol
 * Copy Summary + fallback clipboard/manual.
 */
export default function TeamReport() {
  const {
    sprintId,
    boardLacksSprintSupport,
    projects,
    sprints,
    projectKey,
  } = useSprintContext();
  const [state, setState] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });
  const [copyState, setCopyState] = useState<CopyState>('idle');

  useEffect(() => {
    // Reset status salin — "Tersalin ✓" sprint lama tidak boleh
    // terbawa ke laporan sprint baru.
    setCopyState('idle');
    if (sprintId === null) return;
    let cancelled = false;
    setState({ status: 'loading' });
    getSprintAnalysis(sprintId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setState({ status: 'ok', data: result.data });
      } else {
        setState({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sprintId]);

  const projectName =
    projects.status === 'ok'
      ? (projects.data.find((p) => p.key === projectKey)?.name ?? projectKey)
      : projectKey;
  const sprintName =
    sprintId !== null && sprints.status === 'ok'
      ? (sprints.data.find((s) => s.id === sprintId)?.name ?? `Sprint ${sprintId}`)
      : sprintId !== null
        ? `Sprint ${sprintId}`
        : '';

  // Teks laporan dibangun ulang hanya saat data sprint atau nama
  // konteks berubah — timestamp = waktu laporan dibuat.
  const reportText = useMemo(() => {
    if (state.status !== 'ok') return null;
    return buildReportText(
      state.data,
      { projectName, projectKey, sprintName },
      new Date(),
    );
  }, [state, projectName, projectKey, sprintName]);

  const copySummary = async () => {
    if (reportText === null) return;
    setCopyState('copying');
    try {
      await navigator.clipboard.writeText(reportText);
      setCopyState('copied');
      return;
    } catch {
      // Clipboard API diblokir (iframe Forge) — fallback execCommand.
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = reportText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      setCopyState(ok ? 'copied' : 'manual');
    } catch {
      setCopyState('manual');
    }
  };

  if (boardLacksSprintSupport || sprintId === null) {
    return (
      <section className="card">
        <h2>Laporan Tim</h2>
        <div className="state-banner banner-empty">
          <strong>Belum ada sprint dipilih</strong>
          <p>
            Pilih board bertipe Scrum dan sprint pada bagian Konteks Analisis
            untuk membuat laporan tim.
          </p>
        </div>
      </section>
    );
  }

  if (state.status === 'loading') {
    return (
      <section className="card">
        <h2>Laporan Tim</h2>
        <p className="muted">Menyiapkan laporan sprint…</p>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section className="card">
        <h2>Laporan Tim</h2>
        <ErrorBanner error={state.error} />
      </section>
    );
  }

  const partial = !state.data.complete;

  return (
    <section className="card">
      <h2>Laporan Tim</h2>
      {partial && (
        <div className="state-banner banner-warning" role="alert">
          <strong>Data tidak lengkap</strong>
          <p>
            Laporan ini dihasilkan dari data parsial
            {state.data.stoppedReason
              ? ` (${state.data.stoppedReason})`
              : ''}{' '}
            — bukan data sprint yang lengkap.
          </p>
        </div>
      )}
      <p className="muted">
        Ringkasan kondisi workload tim untuk sprint terpilih. Teks laporan
        deterministik dan dapat disalin.
      </p>
      <div className="report-actions">
        <button
          className="btn-secondary"
          onClick={() => void copySummary()}
          disabled={reportText === null || copyState === 'copying'}
        >
          {copyState === 'copying'
            ? 'Menyalin…'
            : copyState === 'copied'
              ? 'Tersalin ✓'
              : 'Copy Summary'}
        </button>
        {copyState === 'copied' && (
          <span className="muted">Laporan disalin ke clipboard.</span>
        )}
        {copyState === 'manual' && (
          <span className="muted">
            Clipboard tidak tersedia — blok teks di bawah dapat dipilih dan
            disalin manual.
          </span>
        )}
      </div>
      {reportText !== null && (
        <pre className="report-preview" data-testid="report-preview">
          {reportText}
        </pre>
      )}
    </section>
  );
}
