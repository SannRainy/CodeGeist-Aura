import { describe, expect, it, vi } from 'vitest';
import { paginateStartAt, paginateToken } from '../src/shared/pagination';

describe('paginateStartAt', () => {
  it('mengumpulkan semua halaman hingga isLast', async () => {
    const pages: Record<number, { values: number[]; isLast: boolean }> = {
      0: { values: [1, 2], isLast: false },
      2: { values: [3], isLast: true },
    };
    const fetchPage = vi.fn(async (startAt: number) => pages[startAt]);
    const result = await paginateStartAt(fetchPage, 2);
    expect(result.items).toEqual([1, 2, 3]);
    expect(result.complete).toBe(true);
    expect(result.pagesFetched).toBe(2);
  });

  it('berhenti saat values kosong', async () => {
    const fetchPage = vi.fn(async () => ({ values: [] as number[], isLast: false }));
    const result = await paginateStartAt(fetchPage);
    expect(result.complete).toBe(true);
    expect(result.items).toEqual([]);
  });

  it('berhenti saat halaman terakhir lebih pendek dari pageSize', async () => {
    let call = 0;
    const fetchPage = vi.fn(async () => {
      call += 1;
      return call === 1
        ? { values: [1, 2], isLast: false }
        : { values: [3], isLast: undefined as boolean | undefined };
    });
    const result = await paginateStartAt(fetchPage, 2);
    expect(result.items).toEqual([1, 2, 3]);
    expect(result.complete).toBe(true);
  });

  it('menandai tidak lengkap saat error di tengah', async () => {
    let call = 0;
    const fetchPage = vi.fn(async () => {
      call += 1;
      if (call === 2) throw new Error('boom');
      return { values: [1], isLast: false };
    });
    const result = await paginateStartAt(fetchPage, 1);
    expect(result.complete).toBe(false);
    expect(result.stoppedReason).toBe('error');
    expect(result.items).toEqual([1]);
    expect(result.error?.message).toBe('boom');
  });

  it('berhenti di maxPages tanpa infinite loop', async () => {
    const fetchPage = vi.fn(async () => ({ values: [1], isLast: false }));
    const result = await paginateStartAt(fetchPage, 1, 3);
    expect(result.pagesFetched).toBe(3);
    expect(result.complete).toBe(false);
    expect(result.stoppedReason).toBe('max-pages');
  });
});

describe('paginateToken', () => {
  it('mengikuti nextPageToken hingga habis', async () => {
    const responses: Record<string, { values: string[]; nextPageToken: string | null }> = {
      'null': { values: ['a'], nextPageToken: 't1' },
      t1: { values: ['b'], nextPageToken: 't2' },
      t2: { values: ['c'], nextPageToken: null },
    };
    const fetchPage = vi.fn(async (token: string | null) => responses[token ?? 'null']);
    const result = await paginateToken(fetchPage);
    expect(result.items).toEqual(['a', 'b', 'c']);
    expect(result.complete).toBe(true);
  });

  it('mencegah infinite loop saat token berulang', async () => {
    const fetchPage = vi.fn(async () => ({ values: ['x'], nextPageToken: 'same' }));
    const result = await paginateToken(fetchPage, 5);
    expect(result.complete).toBe(false);
    expect(result.stoppedReason).toBe('empty-next-token');
  });

  it('menandai parsial saat error', async () => {
    let call = 0;
    const fetchPage = vi.fn(async () => {
      call += 1;
      if (call === 2) throw new Error('net fail');
      return { values: ['a'], nextPageToken: 't' };
    });
    const result = await paginateToken(fetchPage);
    expect(result.complete).toBe(false);
    expect(result.stoppedReason).toBe('error');
    expect(result.items).toEqual(['a']);
  });
});
