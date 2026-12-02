import { describe, expect, it } from 'vitest';
import {
  boardTypeLabel,
  supportsSprintAnalysis,
} from '../src/shared/boardCapabilities';
import type { JiraBoard } from '../src/shared/jiraTypes';

function board(type: string): JiraBoard {
  return { id: 1, name: 'B', type };
}

describe('supportsSprintAnalysis', () => {
  it('board scrum mendukung analisis sprint', () => {
    expect(supportsSprintAnalysis(board('scrum'))).toBe(true);
  });

  it('board kanban TIDAK memicu pengambilan sprint', () => {
    expect(supportsSprintAnalysis(board('kanban'))).toBe(false);
  });

  it('board simple TIDAK memicu pengambilan sprint (verifikasi live: "board does not support sprints")', () => {
    expect(supportsSprintAnalysis(board('simple'))).toBe(false);
  });

  it('tipe tidak dikenal diperlakukan sebagai tidak didukung', () => {
    expect(supportsSprintAnalysis(board('unknown-type'))).toBe(false);
  });
});

describe('boardTypeLabel', () => {
  it('memberi label ramah untuk tipe dikenal', () => {
    expect(boardTypeLabel('scrum')).toBe('Scrum');
    expect(boardTypeLabel('kanban')).toBe('Kanban');
    expect(boardTypeLabel('simple')).toBe('Simple');
  });

  it('meneruskan tipe tidak dikenal apa adanya', () => {
    expect(boardTypeLabel('custom-x')).toBe('custom-x');
  });
});
