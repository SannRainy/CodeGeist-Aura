import { useSprintContext } from '../sprintContext';
import { useLanguage } from '../language';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import { boardTypeLabel } from '../../../../src/shared/boardCapabilities';
import type { ServiceError } from '../../../../src/shared/jiraTypes';

function ErrorBanner({
  error,
  onRetry,
}: {
  error: ServiceError;
  onRetry?: () => void;
}) {
  const { language, t } = useLanguage();
  const classified = classifyServiceError(error, language);
  return (
    <div className={`state-banner banner-${classified.kind}`} role="alert">
      <strong>{classified.title}</strong>
      <p>{classified.message}</p>
      <p className="muted">{t('Technical details', 'Detail teknis')}: {error.message}</p>
      {onRetry && (
        <button className="btn-secondary" onClick={onRetry}>
          {t('Try again', 'Coba lagi')}
        </button>
      )}
    </div>
  );
}

/**
 * Selector global proyek → board → sprint (Stage 6a).
 * Satu-satunya selector di aplikasi — seluruh view memakai konteks
 * yang sama melalui SprintContext.
 */
export default function ContextSelector() {
  const { language, t } = useLanguage();
  const {
    projects,
    boards,
    sprints,
    projectKey,
    boardId,
    sprintId,
    setProjectKey,
    setBoardId,
    setSprintId,
    spField,
    boardLacksSprintSupport,
    reloadProjects,
  } = useSprintContext();

  const projectList = projects.status === 'ok' ? projects.data : [];
  const boardList = boards.status === 'ok' ? boards.data : [];
  const sprintList = sprints.status === 'ok' ? sprints.data : [];
  const selectedBoard =
    boardId === null ? null : boardList.find((b) => b.id === boardId) ?? null;

  return (
    <section className="card" lang={language}>
      <h2>{t('Analysis Context', 'Konteks Analisis')}</h2>
      {projects.status === 'loading' && (
        <p className="muted">{t('Loading projects from Jira…', 'Memuat daftar proyek dari Jira…')}</p>
      )}
      {projects.status === 'error' && (
        <ErrorBanner error={projects.error} onRetry={reloadProjects} />
      )}
      {projects.status === 'ok' && projectList.length === 0 && (
        <div className="state-banner banner-empty">
          <strong>{t('No projects', 'Tidak ada proyek')}</strong>
          <p>
            {t(
              'Your Jira account cannot access any projects, or there are no projects on this site.',
              'Akun Jira Anda tidak memiliki akses ke proyek mana pun, atau tidak ada proyek yang tersedia di situs ini.',
            )}
          </p>
        </div>
      )}
      {projects.status === 'ok' && projectList.length > 0 && (
        <div className="selector-grid">
          <label>
            {t('Project', 'Proyek')}
            <select
              value={projectKey}
              onChange={(e) => setProjectKey(e.target.value)}
            >
              {projectList.map((p) => (
                <option key={p.id} value={p.key}>
                  {p.name} ({p.key})
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Board', 'Papan')}
            <select
              value={boardId ?? ''}
              disabled={boards.status !== 'ok' || boardList.length === 0}
              onChange={(e) => setBoardId(Number(e.target.value))}
            >
              {boardList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.type})
                </option>
              ))}
              {boardList.length === 0 && boards.status === 'ok' && (
                <option value="">{t('No boards', 'Tidak ada papan')}</option>
              )}
            </select>
          </label>
          <label>
            Sprint
            <select
              value={sprintId ?? ''}
              disabled={
                sprints.status !== 'ok' ||
                sprintList.length === 0 ||
                boardLacksSprintSupport
              }
              onChange={(e) => setSprintId(Number(e.target.value))}
            >
              {sprintList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.state}
                </option>
              ))}
              {!boardLacksSprintSupport && sprintList.length === 0 && sprints.status === 'ok' && (
                <option value="">{t('No sprints', 'Tidak ada sprint')}</option>
              )}
              {boardLacksSprintSupport && (
                <option value="">{t('Not supported by this board', 'Tidak didukung papan ini')}</option>
              )}
            </select>
          </label>
        </div>
      )}
      {boards.status === 'loading' && (
        <p className="muted">{t('Loading boards…', 'Memuat papan…')}</p>
      )}
      {boards.status === 'error' && (
        <ErrorBanner error={boards.error} />
      )}
      {boards.status === 'ok' && boardList.length === 0 && (
        <div className="state-banner banner-empty">
          <strong>{t('Project without boards', 'Proyek tanpa papan')}</strong>
          <p>{t('No Jira Software boards are accessible in this project.', 'Proyek ini tidak memiliki papan Jira Software yang dapat diakses.')}</p>
        </div>
      )}
      {boardLacksSprintSupport && selectedBoard && (
        <div className="state-banner banner-empty">
          <strong>
            {t(
              `${boardTypeLabel(selectedBoard.type)} boards do not use sprints`,
              `Papan ${boardTypeLabel(selectedBoard.type)} tidak menggunakan sprint`,
            )}
          </strong>
          <p>
            {t(
              `“${selectedBoard.name}” does not support sprints in Jira. Sprint analysis is only available for Scrum boards.`,
              `Papan “${selectedBoard.name}” tidak mendukung sprint di Jira. Analisis sprint hanya tersedia untuk papan Scrum.`,
            )}
          </p>
        </div>
      )}
      {sprints.status === 'loading' && (
        <p className="muted">{t('Loading sprints…', 'Memuat sprint…')}</p>
      )}
      {sprints.status === 'error' && (
        <ErrorBanner error={sprints.error} />
      )}
      {!boardLacksSprintSupport && sprints.status === 'ok' && sprintList.length === 0 && (
        <div className="state-banner banner-empty">
          <strong>{t('Board without sprints', 'Papan tanpa sprint')}</strong>
          <p>{t('No sprints are accessible on this board.', 'Papan ini tidak memiliki sprint yang dapat diakses.')}</p>
        </div>
      )}
      {spField && (
        <p className="muted">
          {t('Story Points field', 'Kolom Story Points')}:{' '}
          {spField.selected
            ? `${spField.selected.name} (${spField.selected.id})`
            : t('not detected', 'tidak terdeteksi')}
          {spField.candidates.length > 1 &&
            t(` — ${spField.candidates.length} candidates found`, ` — ${spField.candidates.length} kandidat ditemukan`)}
        </p>
      )}
    </section>
  );
}
