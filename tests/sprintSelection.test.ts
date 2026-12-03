import { describe, expect, it } from 'vitest';
import { pickDefaultSprint } from '../src/shared/sprintSelection';
import type { JiraSprint } from '../src/shared/jiraTypes';

function sprint(id: number, state: JiraSprint['state']): JiraSprint {
  return { id, name: `Sprint ${id}`, state };
}

describe('pickDefaultSprint', () => {
  it('memilih sprint aktif jika ada', () => {
    const list = [sprint(1, 'future'), sprint(2, 'active'), sprint(3, 'closed')];
    expect(pickDefaultSprint(list)?.id).toBe(2);
  });

  it('fallback ke sprint pertama jika tidak ada yang aktif', () => {
    const list = [sprint(1, 'future'), sprint(2, 'closed')];
    expect(pickDefaultSprint(list)?.id).toBe(1);
  });

  it('daftar kosong → undefined', () => {
    expect(pickDefaultSprint([])).toBeUndefined();
  });

  it('satu sprint non-aktif tetap dipilih', () => {
    expect(pickDefaultSprint([sprint(9, 'closed')])?.id).toBe(9);
  });
});
