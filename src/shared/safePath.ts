/**
 * Validasi parameter path untuk route Jira.
 * Parameter path hanya boleh berisi segmen aman — Forge menolak
 * interpolasi yang mengandung '/', '\', '?', '#', atau varian
 * double-dot encoding (lihat safeUrl.js di @forge/api).
 */

const FORBIDDEN_PATH_TOKENS = [
  '/',
  '\\',
  '?',
  '#',
  '..',
  '.%2e',
  '%2e.',
  '%2e%2e',
  '.%2E',
  '%2E.',
  '%2E%2e',
];

/**
 * Lempar Error jika nilai tidak aman untuk disisipkan ke path route.
 * Mengembalikan string nilai apa adanya jika valid.
 */
export function assertSafePathParam(
  value: string | number,
  name: string,
): string {
  const s = String(value);
  if (s.length === 0 || FORBIDDEN_PATH_TOKENS.some((t) => s.includes(t))) {
    throw new Error(
      `Invalid Jira path parameter "${name}": ${JSON.stringify(s)}`,
    );
  }
  return s;
}
