import { kvs } from '@forge/kvs';
import {
  AppSettings,
  defaultSettings,
} from '../shared/types';
import { sanitizeAppSettings } from '../shared/settingsOps';

/**
 * Penyimpanan pengaturan aplikasi via Forge KVS.
 * Skema kunci mengikuti docs/ARCHITECTURE.md bagian "Skema Penyimpanan".
 */

const SETTINGS_KEY = 'settings:app';

/**
 * Memuat pengaturan aplikasi. Jika belum ada, kembalikan default
 * (bukan null) agar pemanggil tidak perlu menangani kasus kosong.
 */
export async function loadSettings(): Promise<AppSettings> {
  const stored = await kvs.get<AppSettings>(SETTINGS_KEY);
  if (!stored) {
    return defaultSettings();
  }
  // Gabungkan dengan default untuk menangani key yang belum ada
  // (mis. settings tersimpan sebelum field thresholds diperkenalkan).
  const merged: AppSettings = {
    ...defaultSettings(),
    ...stored,
    thresholds: { ...defaultSettings().thresholds, ...stored.thresholds },
  };
  // Defense-in-depth (Stage 7b): data tersimpan yang malformed
  // (mis. ditulis sebelum validasi server-side ada) dinormalisasi;
  // jika tetap tidak valid → fallback ke default, bukan data korup.
  const sanitized = sanitizeAppSettings(merged);
  return sanitized.ok ? sanitized.settings : defaultSettings();
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await kvs.set(SETTINGS_KEY, settings);
}
