import type { JiraBoard } from './jiraTypes';

/**
 * Kapabilitas board Jira untuk analisis sprint.
 * Pure function — aman untuk unit test dan dipakai frontend.
 *
 * Berdasarkan verifikasi live (2 Des 2026): board bertipe `simple`
 * (team-managed) mengembalikan error Jira "The board does not support
 * sprints" saat endpoint sprint dipanggil. Hanya board `scrum` yang
 * didukung alur sprint saat ini.
 */
export function supportsSprintAnalysis(board: JiraBoard): boolean {
  return board.type === 'scrum';
}

/** Label ramah untuk tipe board pada UI. */
export function boardTypeLabel(type: string): string {
  switch (type) {
    case 'scrum':
      return 'Scrum';
    case 'kanban':
      return 'Kanban';
    case 'simple':
      return 'Simple';
    default:
      return type;
  }
}
