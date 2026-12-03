import { createContext, useContext } from 'react';
import type { ServiceError } from '../../../src/shared/jiraTypes';
import type {
  JiraBoard,
  JiraProject,
  JiraSprint,
  StoryPointsFieldDetection,
} from '../../../src/shared/jiraTypes';

/**
 * Konteks pemilihan proyek/board/sprint global (Stage 6a).
 * Satu selector untuk seluruh view — Dashboard, Analisis Sprint,
 * Rekomendasi, Team Report, Settings menggunakan nilai yang sama.
 */

export type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

export interface SprintContextValue {
  projects: LoadState<JiraProject[]>;
  boards: LoadState<JiraBoard[]>;
  sprints: LoadState<JiraSprint[]>;
  projectKey: string;
  boardId: number | null;
  sprintId: number | null;
  /** Setter pemilihan — hanya ContextSelector yang mengubah nilai. */
  setProjectKey: (key: string) => void;
  setBoardId: (id: number | null) => void;
  setSprintId: (id: number | null) => void;
  spField: StoryPointsFieldDetection | null;
  /** true jika board terpilih tidak mendukung sprint (kanban/simple). */
  boardLacksSprintSupport: boolean;
  reloadProjects: () => void;
}

export const SprintContext = createContext<SprintContextValue | null>(null);

export function useSprintContext(): SprintContextValue {
  const ctx = useContext(SprintContext);
  if (!ctx) {
    throw new Error('useSprintContext harus dipakai di dalam SprintContext.Provider');
  }
  return ctx;
}
