import type { JiraSprint } from './jiraTypes';

/**
 * Pilih sprint default untuk konteks analisis: sprint aktif jika ada,
 * jika tidak sprint pertama dalam daftar. Deterministik dan pure —
 * dipakai App shell Stage 6a untuk inisialisasi pemilihan sprint.
 */
export function pickDefaultSprint(
  sprints: readonly JiraSprint[],
): JiraSprint | undefined {
  return sprints.find((s) => s.state === 'active') ?? sprints[0];
}
