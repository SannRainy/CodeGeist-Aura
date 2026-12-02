import { useCallback, useEffect, useState } from 'react';
import {
  getBootstrap,
  getBoards,
  getSprints,
  getSprintIssues,
  getStoryPointsField,
} from '../services/bridge';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import {
  boardTypeLabel,
  supportsSprintAnalysis,
} from '../../../../src/shared/boardCapabilities';
import WorkloadPanel from './WorkloadPanel';
import RecommendationsPanel from './RecommendationsPanel';
import IssueLink from './IssueLink';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import type {
  JiraBoard,
  JiraIssueRecord,
  JiraProject,
  JiraSprint,
  SprintIssuesData,
  StoryPointsFieldDetection,
} from '../../../../src/shared/jiraTypes';

type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

const idle = { status: 'idle' } as const;

function ErrorBanner({ error, onRetry }: { error: ServiceError; onRetry?: () => void }) {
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

function formatEstimate(seconds: number | null): string {
  if (seconds === null) return '—';
  const hours = seconds / 3600;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}j`;
}

export default function JiraExplorer() {
  const [projects, setProjects] = useState<LoadState<JiraProject[]>>(idle);
  const [boards, setBoards] = useState<LoadState<JiraBoard[]>>(idle);
  const [sprints, setSprints] = useState<LoadState<JiraSprint[]>>(idle);
  const [issues, setIssues] = useState<LoadState<SprintIssuesData>>(idle);
  const [spField, setSpField] = useState<StoryPointsFieldDetection | null>(null);

  const [projectKey, setProjectKey] = useState('');
  const [boardId, setBoardId] = useState<number | null>(null);
  const [sprintId, setSprintId] = useState<number | null>(null);

  const loadProjects = useCallback(async () => {
    setProjects({ status: 'loading' });
    const result = await getBootstrap();
    if (result.ok) {
      setProjects({ status: 'ok', data: result.data });
      const first = result.data[0];
      if (first) {
        setProjectKey(first.key);
      }
    } else {
      setProjects({ status: 'error', error: result.error });
    }
  }, []);

  const loadSpField = useCallback(async () => {
    const result = await getStoryPointsField();
    if (result.ok) setSpField(result.data);
  }, []);

  useEffect(() => {
    void loadProjects();
    void loadSpField();
  }, [loadProjects, loadSpField]);

  // Cascading: project → boards
  useEffect(() => {
    if (!projectKey) return;
    let cancelled = false;
    setBoards({ status: 'loading' });
    setSprints(idle);
    setIssues(idle);
    setBoardId(null);
    setSprintId(null);
    getBoards(projectKey).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setBoards({ status: 'ok', data: result.data });
        const first = result.data[0];
        if (first) setBoardId(first.id);
      } else {
        setBoards({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [projectKey]);

  // board → sprints (hanya board yang mendukung sprint)
  useEffect(() => {
    if (boardId === null) return;
    setIssues(idle);
    setSprintId(null);
    const board =
      boards.status === 'ok'
        ? boards.data.find((b) => b.id === boardId)
        : undefined;
    if (board && !supportsSprintAnalysis(board)) {
      // Board Kanban/Simple tidak punya sprint — jangan panggil getSprints.
      setSprints(idle);
      return;
    }
    let cancelled = false;
    setSprints({ status: 'loading' });
    getSprints(boardId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setSprints({ status: 'ok', data: result.data });
        const active = result.data.find((s) => s.state === 'active');
        const first = active ?? result.data[0];
        if (first) setSprintId(first.id);
      } else {
        setSprints({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [boardId, boards]);

  // sprint → issues
  useEffect(() => {
    if (sprintId === null) return;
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

  const projectList = projects.status === 'ok' ? projects.data : [];
  const boardList = boards.status === 'ok' ? boards.data : [];
  const sprintList = sprints.status === 'ok' ? sprints.data : [];
  const issueData = issues.status === 'ok' ? issues.data : null;
  const selectedBoard =
    boardId === null ? null : boardList.find((b) => b.id === boardId) ?? null;
  const boardLacksSprintSupport =
    selectedBoard !== null && !supportsSprintAnalysis(selectedBoard);

  return (
    <div className="explorer">
      <section className="card">
        <h2>Sumber Data Jira</h2>
        {projects.status === 'loading' && (
          <p className="muted">Memuat daftar proyek dari Jira…</p>
        )}
        {projects.status === 'error' && (
          <ErrorBanner error={projects.error} onRetry={() => void loadProjects()} />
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
                disabled={sprints.status !== 'ok' || sprintList.length === 0}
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
              Board {boardTypeLabel(selectedBoard.type)} tidak menggunakan
              sprint
            </strong>
            <p>
              Board &quot;{selectedBoard.name}&quot; bertipe{' '}
              {boardTypeLabel(selectedBoard.type).toLowerCase()} dan tidak
              mendukung sprint di Jira. Analisis sprint hanya tersedia untuk
              board bertipe Scrum. Pengambilan issue board ini belum didukung
              dan akan ditangani pada tahap berikutnya.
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

      <section className="card">
        <h2>Issue Sprint</h2>
        {boardLacksSprintSupport && (
          <p className="muted">
            Issue tidak dapat dimuat — board yang dipilih tidak mendukung
            sprint.
          </p>
        )}
        {issues.status === 'idle' && !boardLacksSprintSupport && (
          <p className="muted">Pilih sprint untuk memuat issue.</p>
        )}
        {issues.status === 'loading' && (
          <p className="muted">Memuat issue dari sprint…</p>
        )}
        {issues.status === 'error' && (
          <ErrorBanner error={issues.error} />
        )}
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
        <>
          <WorkloadPanel sprintId={sprintId} />
          <RecommendationsPanel sprintId={sprintId} />
        </>
      )}
    </div>
  );
}
