import { useSprintContext } from '../sprintContext';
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
  const classified = classifyServiceError(error);
  return (
    <div className={`state-banner banner-${classified.kind}`} role="alert">
      <strong>{classified.title}</strong>
      <p>{classified.message}</p>
      <p className="muted">Detail teknis: {error.message}</p>
      {onRetry && (
        <button className="btn-secondary" onClick={onRetry}>
          Coba lagi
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
    <section className="card">
      <h2>Konteks Analisis</h2>
      {projects.status === 'loading' && (
        <p className="muted">Memuat daftar proyek dari Jira…</p>
      )}
      {projects.status === 'error' && (
        <ErrorBanner error={projects.error} onRetry={reloadProjects} />
      )}
      {projects.status === 'ok' && projectList.length === 0 && (
        <div className="state-banner banner-empty">
          <strong>Tidak ada proyek</strong>
          <p>
            Akun Jira Anda tidak memiliki akses ke proyek mana pun, atau
            tidak ada proyek yang tersedia di situs ini.
          </p>
        </div>
      )}
      {projects.status === 'ok' && projectList.length > 0 && (
        <div className="selector-grid">
          <label>
            Proyek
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
            Board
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
                <option value="">Tidak ada board</option>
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
              {sprintList.length === 0 && sprints.status === 'ok' && (
                <option value="">Tidak ada sprint</option>
              )}
              {boardLacksSprintSupport && (
                <option value="">Tidak didukung board ini</option>
              )}
            </select>
          </label>
        </div>
      )}
      {boards.status === 'loading' && (
        <p className="muted">Memuat board…</p>
      )}
      {boards.status === 'error' && (
        <ErrorBanner error={boards.error} />
      )}
      {boards.status === 'ok' && boardList.length === 0 && (
        <div className="state-banner banner-empty">
          <strong>Proyek tanpa board</strong>
          <p>Proyek ini tidak memiliki board Jira Software yang dapat diakses.</p>
        </div>
      )}
      {boardLacksSprintSupport && selectedBoard && (
        <div className="state-banner banner-empty">
          <strong>
            Board {boardTypeLabel(selectedBoard.type)} tidak menggunakan sprint
          </strong>
          <p>
            Board &quot;{selectedBoard.name}&quot; bertipe{' '}
            {boardTypeLabel(selectedBoard.type).toLowerCase()} dan tidak
            mendukung sprint di Jira. Analisis sprint hanya tersedia untuk
            board bertipe Scrum.
          </p>
        </div>
      )}
      {sprints.status === 'loading' && (
        <p className="muted">Memuat sprint…</p>
      )}
      {sprints.status === 'error' && (
        <ErrorBanner error={sprints.error} />
      )}
      {sprints.status === 'ok' && sprintList.length === 0 && (
        <div className="state-banner banner-empty">
          <strong>Board tanpa sprint</strong>
          <p>Board ini tidak memiliki sprint yang dapat diakses.</p>
        </div>
      )}
      {spField && (
        <p className="muted">
          Field Story Points:{' '}
          {spField.selected
            ? `${spField.selected.name} (${spField.selected.id})`
            : 'tidak terdeteksi'}
          {spField.candidates.length > 1 &&
            ` — ${spField.candidates.length} kandidat ditemukan`}
        </p>
      )}
    </section>
  );
}
