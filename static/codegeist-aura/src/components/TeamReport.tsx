import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../language';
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

/**
 * View "Laporan Tim" (Stage 6d): ringkasan workload sprint sebagai
 * plain text yang deterministik (buildReportText) dengan tombol
 * Copy Summary + fallback clipboard/manual.
 */
export default function TeamReport() {
  const { language, t } = useLanguage();
  const title = t('Team Report', 'Laporan Tim');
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
    setCopyState('idle');
  }, [sprintId, language]);

  useEffect(() => {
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

  const reportText = useMemo(() => {
    if (state.status !== 'ok') return null;
    return buildReportText(
      state.data,
      { projectName, projectKey, sprintName },
      new Date(),
      language,
    );
  }, [state, projectName, projectKey, sprintName, language]);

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
        <h2>{title}</h2>
        <div className="state-banner banner-empty">
          <strong>{t('No sprint selected', 'Belum ada sprint dipilih')}</strong>
          <p>
            {t(
              'Select a Scrum board and a sprint in Analysis Context to generate a team report.',
              'Pilih board bertipe Scrum dan sprint pada bagian Konteks Analisis untuk membuat laporan tim.',
            )}
          </p>
        </div>
      </section>
    );
  }

  if (state.status === 'loading') {
    return (
      <section className="card">
        <h2>{title}</h2>
        <p className="muted">{t('Preparing sprint report…', 'Menyiapkan laporan sprint…')}</p>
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

  const partial = !state.data.complete;

  return (
    <section className="card">
      <h2>{title}</h2>
      {partial && (
        <div className="state-banner banner-warning" role="alert">
          <strong>{t('Incomplete data', 'Data tidak lengkap')}</strong>
          <p>
            {t('This report uses only part of the sprint data', 'Laporan ini dihasilkan dari data sprint parsial')}
            {state.data.stoppedReason
              ? ` (${state.data.stoppedReason})`
              : ''}.
          </p>
        </div>
      )}
      <p className="muted">
        {t(
          'Review and copy the team workload summary for the selected sprint.',
          'Tinjau dan salin ringkasan beban kerja tim untuk sprint terpilih.',
        )}
      </p>
      <div className="report-actions">
        <button
          className="btn-secondary"
          onClick={() => void copySummary()}
          disabled={reportText === null || copyState === 'copying'}
        >
          {copyState === 'copying'
            ? t('Copying…', 'Menyalin…')
            : copyState === 'copied'
              ? t('Copied ✓', 'Tersalin ✓')
              : t('Copy Summary', 'Salin Ringkasan')}
        </button>
        {copyState === 'copied' && (
          <span className="muted">{t('Report copied to clipboard.', 'Laporan disalin ke clipboard.')}</span>
        )}
        {copyState === 'manual' && (
          <span className="muted">
            {t(
              'Clipboard unavailable. Select the text below and copy it manually.',
              'Clipboard tidak tersedia. Pilih teks di bawah dan salin secara manual.',
            )}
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
