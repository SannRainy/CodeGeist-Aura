import { useCallback, useEffect, useState } from 'react';
import {
  getAppInfo,
  isDemo,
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
import Dashboard from './components/Dashboard';
import JiraExplorer from './components/JiraExplorer';
import RecommendationsPanel from './components/RecommendationsPanel';
import SettingsPanel from './components/SettingsPanel';
import TeamReport from './components/TeamReport';
import UnassignedPanel from './components/UnassignedPanel';
import { useLanguage } from './language';
import type { AppInfo } from '../../../src/shared/types';
import type {
  JiraBoard,
  JiraProject,
  JiraSprint,
  StoryPointsFieldDetection,
} from '../../../src/shared/jiraTypes';

const NAV_ITEMS = [
  { key: 'dashboard', en: 'Dashboard', id: 'Dashboard' },
  { key: 'sprint', en: 'Sprint Analysis', id: 'Analisis Sprint' },
  { key: 'unassigned', en: 'Unassigned Work', id: 'Tugas Belum Ditugaskan' },
  { key: 'recommendations', en: 'Recommendations', id: 'Rekomendasi' },
  { key: 'report', en: 'Team Report', id: 'Laporan Tim' },
  { key: 'settings', en: 'Settings', id: 'Pengaturan' },
] as const;

type NavKey = (typeof NAV_ITEMS)[number]['key'];

const idle = { status: 'idle' } as const;

/**
 * App shell Stage 6a: view-switcher berbasis state (tanpa URL routing)
 * + SprintContext global untuk proyek/board/sprint yang dipakai
 * konsisten oleh seluruh view analisis.
 */
export default function App() {
  const { language, setLanguage, t } = useLanguage();
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [backendStatus, setBackendStatus] = useState<'loading' | 'ok' | 'error'>(
    'loading',
  );
  const [activeView, setActiveView] = useState<NavKey>('dashboard');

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
    NAV_ITEMS.find((i) => i.key === activeView)?.[language] ?? 'Dashboard';

  return (
    <SprintContext.Provider value={contextValue}>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand">
            <svg aria-hidden="true" viewBox="0 0 36 36" width="36" height="36">
              <rect width="36" height="36" rx="10" fill="#0052cc" />
              <path d="M9 24V14M18 28V8M27 22V14" stroke="white" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <span className="brand-name">Codegeist-Aura</span>
            <span className="brand-tagline">
              {t('Balance the work. Empower the team.', 'Seimbangkan beban, dukung tim.')}
            </span>
          </div>
          <nav className="nav">
            {NAV_ITEMS.map((item) => (
              <button
                  key={item.key}
                  aria-current={item.key === activeView ? 'page' : undefined}
                className={`nav-item${item.key === activeView ? ' nav-item-active' : ''}`}
                onClick={() => setActiveView(item.key)}
              >
                {item[language]}
              </button>
            ))}
          </nav>
        </aside>

        <main className="main">
          <header className="topbar">
            <h1>{activeLabel}</h1>
            <div className="topbar-status">
              {isDemo && <strong>{t('Local demo · Synthetic data · Reload to reset settings', 'Demo lokal · Data sintetis · Muat ulang untuk mereset pengaturan')}</strong>}
              {!isDemo && backendStatus === 'loading' && (
                <span>{t('Checking connection…', 'Memeriksa koneksi backend…')}</span>
              )}
              {!isDemo && backendStatus === 'ok' && appInfo && (
                <span className="status-ok">
                  {t('Connected to Forge', 'Terhubung ke Forge')} · {appInfo.name} v{appInfo.version}
                </span>
              )}
              {backendStatus === 'error' && (
                <span className="status-error">
                  {t('Could not connect to Forge', 'Gagal terhubung ke resolver Forge')}
                </span>
              )}
            </div>
            <select className="language-select" aria-label={t('Language', 'Bahasa')} value={language}
              onChange={e => setLanguage(e.target.value === 'id' ? 'id' : 'en')}>
              <option lang="en" value="en">English</option>
              <option lang="id" value="id">Bahasa Indonesia</option>
            </select>
          </header>

          <section className="content">
            <div className="view-stack">
              <ContextSelector />
              {activeView === 'dashboard' && (
                <Dashboard key={sprintId} onReview={() => setActiveView('recommendations')} />
              )}
              {activeView === 'sprint' && <JiraExplorer />}
              {(activeView === 'unassigned' || activeView === 'recommendations') && (
                sprintId === null || boardLacksSprintSupport ? (
                  <p className="card">{t('Select a Scrum board and sprint.', 'Pilih board Scrum dan sprint.')}</p>
                ) : activeView === 'unassigned' ? (
                  <UnassignedPanel sprintId={sprintId} />
                ) : <RecommendationsPanel key={sprintId} sprintId={sprintId} />
              )}
              {activeView === 'report' && <TeamReport />}
              {activeView === 'settings' && <SettingsPanel />}
            </div>
          </section>
        </main>
      </div>
    </SprintContext.Provider>
  );
}
