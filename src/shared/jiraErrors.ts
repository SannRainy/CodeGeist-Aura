import type { ServiceError } from './jiraTypes';

/**
 * Petakan HTTP status Jira ke ServiceError code.
 * Pure function — dipakai oleh jiraClient (backend) dan dapat diuji
 * langsung tanpa mengimpor @forge/api.
 *
 * Keputusan operasional (Stage 7a): TIDAK ada retry/backoff otomatis.
 * Status 429 dipetakan ke 'rate-limited' dan pengguna mencoba kembali
 * secara manual — sesuai perilaku existing, bukan perubahan runtime.
 */
export function classifyJiraStatus(status: number): ServiceError['code'] {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not-found';
  if (status === 429) return 'rate-limited';
  return 'jira-api-error';
}

/**
 * Klasifikasi error ServiceResult menjadi kategori UI.
 * Pure function — tidak bergantung pada Forge API, aman untuk unit test
 * dan dipakai ulang oleh frontend Custom UI.
 */
export type ServiceErrorKind =
  | 'invalid-input' // input resolver tidak valid — bukan error Jira
  | 'storage' // Forge KVS gagal — bukan error Jira
  | 'permission' // 401/403 — pengguna tidak punya akses
  | 'not-found' // 404 — resource tidak ada
  | 'rate-limited' // 429 — throttle, bisa dicoba lagi
  | 'network' // koneksi/request gagal
  | 'api' // error Jira API lain (5xx, response tidak valid, dll)
  | 'unknown';

export interface ClassifiedServiceError {
  kind: ServiceErrorKind;
  /** Judul singkat untuk banner error. */
  title: string;
  /** Pesan untuk pengguna, sudah termasuk saran tindakan. */
  message: string;
}

export function classifyServiceError(
  error: ServiceError,
  language: 'en' | 'id' = 'id',
): ClassifiedServiceError {
  const t = (en: string, id: string) => language === 'en' ? en : id;
  switch (error.code) {
    case 'invalid-input':
      return {
        kind: 'invalid-input',
        title: t('Invalid input', 'Input tidak valid'),
        message: error.message || t('The supplied parameters are invalid.', 'Parameter yang dikirim tidak valid.'),
      };
    case 'storage-error':
      return {
        kind: 'storage',
        title: t('Storage unavailable', 'Penyimpanan tidak tersedia'),
        message: t(
          'Cannot access app settings (Forge KVS). Jira data is unaffected. Reload the page or contact your administrator.',
          'Pengaturan aplikasi tidak dapat diakses (Forge KVS). Data Jira tidak terpengaruh — coba muat ulang atau hubungi administrator.',
        ),
      };
    case 'unauthorized':
    case 'forbidden':
      return {
        kind: 'permission',
        title: t('Jira access denied', 'Akses Jira ditolak'),
        message: t(
          'You do not have permission to retrieve this data from Jira. Check your account permissions or contact your site administrator.',
          'Anda tidak memiliki izin untuk mengambil data ini dari Jira. Periksa permission akun Anda atau hubungi administrator situs.',
        ),
      };
    case 'not-found':
      return {
        kind: 'not-found',
        title: t('Data not found', 'Data tidak ditemukan'),
        message: t(
          'Jira could not find the requested resource. The board or sprint may have been deleted or moved.',
          'Resource Jira yang diminta tidak ditemukan. Board atau sprint mungkin sudah dihapus atau dipindahkan.',
        ),
      };
    case 'rate-limited':
      return {
        kind: 'rate-limited',
        title: t('Too many requests', 'Terlalu banyak permintaan'),
        message: t(
          'Jira is limiting requests. Wait a moment and try again.',
          'Jira membatasi laju permintaan (rate limit). Tunggu beberapa saat lalu coba lagi.',
        ),
      };
    case 'network-error':
      return {
        kind: 'network',
        title: t('Connection failed', 'Koneksi gagal'),
        message: t(
          'Cannot connect to Jira. Check your connection and try again.',
          'Tidak dapat terhubung ke Jira. Periksa koneksi Anda lalu coba lagi.',
        ),
      };
    case 'jira-api-error':
    case 'invalid-response':
      return {
        kind: 'api',
        title: t('Jira API error', 'Kesalahan Jira API'),
        message: error.message || t('Failed to retrieve data from Jira.', 'Terjadi kesalahan saat mengambil data dari Jira.'),
      };
    default:
      return {
        kind: 'unknown',
        title: t('Something went wrong', 'Terjadi kesalahan'),
        message: error.message || t('An unknown error occurred.', 'Terjadi kesalahan yang tidak diketahui.'),
      };
  }
}
