/**
 * Helper paginasi generik untuk endpoint Jira Cloud.
 * Murni (tanpa impor Forge) agar dapat diuji unit dengan Vitest.
 *
 * Jira Cloud memiliki DUA mekanisme paginasi:
 *  1. startAt/maxResults + flag isLast  (Agile API, project/search, field)
 *  2. nextPageToken                     (search/jql modern)
 */

export interface NormalizedPage<T> {
  values: T[];
  /** true jika ini halaman terakhir (mekanisme startAt). */
  isLast?: boolean;
  /** Token halaman berikutnya (mekanisme nextPageToken); null/undefined = habis. */
  nextPageToken?: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  /** false jika berhenti sebelum seluruh halaman diperoleh. */
  complete: boolean;
  pagesFetched: number;
  stoppedReason?: 'max-pages' | 'error' | 'empty-next-token';
  error?: { message: string; status?: number };
}

const DEFAULT_MAX_PAGES = 50;

/**
 * Paginasi berbasis startAt/maxResults.
 * Berhenti jika: isLast === true, values kosong, atau melebihi maxPages.
 */
export async function paginateStartAt<T>(
  fetchPage: (startAt: number) => Promise<NormalizedPage<T>>,
  pageSize = 100,
  maxPages = DEFAULT_MAX_PAGES,
): Promise<PaginatedResult<T>> {
  const items: T[] = [];
  let startAt = 0;
  let pagesFetched = 0;

  while (pagesFetched < maxPages) {
    let page: NormalizedPage<T>;
    try {
      page = await fetchPage(startAt);
    } catch (err) {
      // Error di halaman pertama → tidak ada data sama sekali → lempar
      // agar service dapat mengembalikan ServiceResult gagal.
      if (items.length === 0) throw err;
      return {
        items,
        complete: false,
        pagesFetched,
        stoppedReason: 'error',
        error: {
          message: err instanceof Error ? err.message : String(err),
          status: (err as { status?: number })?.status,
        },
      };
    }
    pagesFetched += 1;
    items.push(...page.values);

    if (page.isLast === true || page.values.length === 0) {
      return { items, complete: true, pagesFetched };
    }
    if (page.isLast === undefined && page.values.length < pageSize) {
      // isLast tidak di-set server → halaman pendek dianggap terakhir
      // (beberapa endpoint tidak konsisten mengirim flag isLast).
      return { items, complete: true, pagesFetched };
    }
    startAt += pageSize;
  }

  return { items, complete: false, pagesFetched, stoppedReason: 'max-pages' };
}

/**
 * Paginasi berbasis nextPageToken.
 * Berhenti jika: nextPageToken null/undefined/kosong, values kosong, atau maxPages.
 */
export async function paginateToken<T>(
  fetchPage: (nextPageToken: string | null) => Promise<NormalizedPage<T>>,
  maxPages = DEFAULT_MAX_PAGES,
): Promise<PaginatedResult<T>> {
  const items: T[] = [];
  let nextPageToken: string | null = null;
  let pagesFetched = 0;

  while (pagesFetched < maxPages) {
    let page: NormalizedPage<T>;
    try {
      page = await fetchPage(nextPageToken);
    } catch (err) {
      if (items.length === 0) throw err;
      return {
        items,
        complete: false,
        pagesFetched,
        stoppedReason: 'error',
        error: {
          message: err instanceof Error ? err.message : String(err),
          status: (err as { status?: number })?.status,
        },
      };
    }
    pagesFetched += 1;
    items.push(...page.values);

    if (page.values.length === 0) {
      return { items, complete: true, pagesFetched };
    }
    if (!page.nextPageToken) {
      return { items, complete: true, pagesFetched };
    }
    if (page.nextPageToken === nextPageToken) {
      // Token tidak berubah → cegah infinite loop.
      return { items, complete: false, pagesFetched, stoppedReason: 'empty-next-token' };
    }
    nextPageToken = page.nextPageToken;
  }

  return { items, complete: false, pagesFetched, stoppedReason: 'max-pages' };
}
