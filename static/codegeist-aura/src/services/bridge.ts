import { invoke } from '@forge/bridge';
import type {
  AppInfo,
  AppSettings,
} from '../../../../src/shared/types';

/**
 * Pembungkus tipis untuk komunikasi frontend ↔ resolver Forge.
 * Semua panggilan ke backend harus lewat fungsi di file ini agar
 * kontrak `invoke()` tetap terpusat (lihat docs/ARCHITECTURE.md).
 *
 * Catatan: `invoke()` mengembalikan `InvokeResponse<T>` (union dengan varian
 * bermetadata); pada runtime nilai yang diterima adalah payload resolver,
 * sehingga hasil di-cast ke tipe payload.
 */

export async function getAppInfo(): Promise<AppInfo> {
  return (await invoke('getAppInfo')) as AppInfo;
}

export async function getSettings(): Promise<AppSettings> {
  return (await invoke('getSettings')) as AppSettings;
}

export async function setSettings(settings: AppSettings): Promise<void> {
  await invoke('setSettings', { payload: settings });
}
