import { useCallback, useEffect, useState } from 'react';
import { getAppInfo } from './services/bridge';
import {
  getBootstrap,
  getBoards,
  getSprints,
  getStoryPointsField,
} from './services/bridge';
import { pickDefaultSprint } from '../../../src/shared/sprintSelection';
import { supportsSprintAnalysis } from '../../../src/shared/boardCapabilities';
import {
  SprintContext,
  type LoadState,
  type SprintContextValue,
} from './sprintContext';
import ContextSelector from './components/ContextSelector';
import JiraExplorer from './components/JiraExplorer';
import RecommendationsPanel from './components/RecommendationsPanel';
import UnassignedPanel from './components/UnassignedPanel';
import PlaceholderView from './components/PlaceholderView';
import type { AppInfo } from '../../../src/shared/types';
import type {
  JiraBoard,
  JiraProject,
  JiraSprint,
  StoryPointsFieldDetection,
} from '../../../src/shared/jiraTypes';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'sprint', label: 'Analisis Sprint' },
  { key: 'unassigned', label: 'Tugas Belum Ditugaskan' },
  { key: 'recommendations', label: 'Rekomendasi' },
  { key: 'report', label: 'Laporan Tim' },
  { key: 'settings', label: 'Pengaturan' },
] as const;

type NavKey = (typeof NAV_ITEMS)[number]['key'];

const idle = { status: 'idle' } as const;

/**
 * App shell Stage 6a: view-switcher berbasis state (tanpa URL routing)
 * + SprintContext global untuk proyek/board/sprint yang dipakai
 * konsisten oleh seluruh view analisis.
 */
export default function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [backendStatus, setBackendStatus] = useState<'loading' | 'ok' | 'error'>(
    'loading',
  );
  const [activeView, setActiveView] = useState<NavKey>('sprint');

  // ---- Shared project/board/sprint context ----
  const [projects, setProjects] = useState<LoadState<JiraProject[]>>(idle);
  const [boards, setBoards] = useState<LoadState<JiraBoard[]>>(idle);
  const [sprints, setSprints] = useState<LoadState<JiraSprint[]>>(idle);
  const [projectKey, setProjectKey] = useState('');
  const [boardId, setBoardId] = useState<number | null>(null);
  const [sprintId, setSprintId] = useState<number | null>(null);
  const [spField, setSpField] = useState<StoryPointsFieldDetection | null>(null);

  useEffect(() => {
    getAppInfo()
      .then((info) => {
        setAppInfo(info);
        setBackendStatus('ok');
      })
      .catch(() => setBackendStatus('error'));
  }, []);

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

  // project → boards (cascade dengan reset board & sprint)
  useEffect(() => {
    if (!projectKey) return;
    let cancelled = false;
    setBoards({ status: 'loading' });
    setSprints(idle);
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
        const pick = pickDefaultSprint(result.data);
        if (pick) setSprintId(pick.id);
      } else {
        setSprints({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [boardId, boards]);

  const selectedBoard =
    boardId === null || boards.status !== 'ok'
      ? null
      : boards.data.find((b) => b.id === boardId) ?? null;
  const boardLacksSprintSupport =
    selectedBoard !== null && !supportsSprintAnalysis(selectedBoard);

  const contextValue: SprintContextValue = {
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
    reloadProjects: () => void loadProjects(),
  };

  const activeLabel =
    NAV_ITEMS.find((i) => i.key === activeView)?.label ?? 'Dashboard';

  return (
    <SprintContext.Provider value={contextValue}>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-name">Codegeist-Aura</span>
            <span className="brand-tagline">
              Balance the work. Empower the team.
            </span>
          </div>
          <nav className="nav">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                className={`nav-item${item.key === activeView ? ' nav-item-active' : ''}`}
                onClick={() => setActiveView(item.key)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="main">
          <header className="topbar">
            <h1>{activeLabel}</h1>
            <div className="topbar-status">
              {backendStatus === 'loading' && (
                <span>Memeriksa koneksi backend…</span>
              )}
              {backendStatus === 'ok' && appInfo && (
                <span className="status-ok">
                  Backend resolver terhubung — {appInfo.name} v{appInfo.version}
                </span>
              )}
              {backendStatus === 'error' && (
                <span className="status-error">
                  Gagal terhubung ke resolver Forge
                </span>
              )}
            </div>
          </header>

          <section className="content">
            <div className="view-stack">
              <ContextSelector />
                {activeView === 'dashboard' && (
                <PlaceholderView title="Dashboard" stage="6b" />
              )}
              {activeView === 'sprint' && <JiraExplorer />}
              {activeView === 'unassigned' &&
                (sprintId !== null && !boardLacksSprintSupport ? (
                  <UnassignedPanel sprintId={sprintId} />
                ) : (
                  <PlaceholderView
                    title="Tugas Belum Ditugaskan"
                    stage="pilih board Scrum + sprint"
                  />
                ))}
              {activeView === 'recommendations' &&
                (sprintId !== null && !boardLacksSprintSupport ? (
                  <RecommendationsPanel sprintId={sprintId} />
                ) : (
                  <PlaceholderView
                    title="Rekomendasi"
                    stage="pilih board Scrum + sprint"
                  />
                ))}
              {activeView === 'report' && (
                <PlaceholderView title="Laporan Tim" stage="6d" />
              )}
              {activeView === 'settings' && (
                <PlaceholderView title="Pengaturan" stage="6c" />
              )}
            </div>
          </section>
        </main>
      </div>
    </SprintContext.Provider>
  );
}
