import type { AppSettings, EstimationMode } from './types';

/**
 * Operasi immutable pada AppSettings yang dapat diuji tanpa Forge.
 * Hanya mengubah konfigurasi aplikasi (KVS) — tidak menyentuh Jira.
 */

/**
 * Hapus override kapasitas manual seorang anggota untuk satu sprint.
 * Setelah dihapus, `buildWorkloadReport` otomatis kembali ke kapasitas
 * saran pembagian merata (`capacityIsSuggested = true`).
 *
 * - Tidak mengubah anggota lain pada sprint yang sama.
 * - Tidak mengubah sprint lain.
 * - Jika sprint tidak punya sisa kapasitas, key sprint ikut dihapus.
 * - Tidak memutasi `settings` input — mengembalikan objek baru.
 */
export function removeCapacityOverride(
  settings: AppSettings,
  sprintId: number,
  accountId: string,
): AppSettings {
  const sprintKey = String(sprintId);
  const sprintCapacities = settings.capacity[sprintKey];
  if (!sprintCapacities || !(accountId in sprintCapacities)) {
    return settings;
  }

  const nextSprintCapacities = { ...sprintCapacities };
  delete nextSprintCapacities[accountId];

  const nextCapacity = { ...settings.capacity };
  if (Object.keys(nextSprintCapacities).length === 0) {
    delete nextCapacity[sprintKey];
  } else {
    nextCapacity[sprintKey] = nextSprintCapacities;
  }

  return { ...settings, capacity: nextCapacity };
}

// ---------- Stage 6c: Settings helpers ----------

/**
 * Nilai kapasitas valid: angka finite > 0. Satuan mengikuti mode
 * estimasi aktif — validasi matematis sama untuk semua mode.
 */
export function isValidCapacityValue(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * Simpan kapasitas manual anggota untuk satu sprint (Stage 6c).
 * Mengembalikan null jika kapasitas tidak valid — caller harus
 * menampilkan error dan tidak memanggil setSettings.
 * Tidak memutasi input; anggota/sprint lain tidak terpengaruh.
 */
export function setCapacityOverride(
  settings: AppSettings,
  sprintId: number,
  accountId: string,
  capacity: number,
): AppSettings | null {
  if (!isValidCapacityValue(capacity)) return null;
  const sprintKey = String(sprintId);
  return {
    ...settings,
    capacity: {
      ...settings.capacity,
      [sprintKey]: {
        ...(settings.capacity[sprintKey] ?? {}),
        [accountId]: { capacity, isSuggested: false },
      },
    },
  };
}

/**
 * Atur mode estimasi eksplisit untuk satu proyek (Stage 6c).
 * - mode null → hapus konfigurasi → kembali ke auto-detection.
 * - mode diisi → simpan { mode }, mempertahankan storyPointsFieldId
 *   yang mungkin sudah ada pada konfigurasi proyek tersebut.
 * Tidak memutasi input; proyek lain tidak terpengaruh.
 */
export function setEstimationMode(
  settings: AppSettings,
  projectId: string,
  mode: EstimationMode | null,
): AppSettings {
  const estimation = { ...settings.estimation };
  if (mode === null) {
    delete estimation[projectId];
  } else {
    estimation[projectId] = {
      ...(estimation[projectId] ?? {}),
      mode,
    };
  }
  return { ...settings, estimation };
}

/**
 * Atur threshold klasifikasi (Stage 6c). Aturan validasi sama dengan
 * sanitizeThresholds Stage 4: keduanya finite, watch >= 0,
 * overload > watch. Invalid → null (caller menampilkan error).
 */
export function setThresholds(
  settings: AppSettings,
  watchPercent: number,
  overloadPercent: number,
): AppSettings | null {
  if (
    !Number.isFinite(watchPercent) ||
    !Number.isFinite(overloadPercent) ||
    watchPercent < 0 ||
    overloadPercent <= watchPercent
  ) {
    return null;
  }
  return {
    ...settings,
    thresholds: { watchPercent, overloadPercent },
  };
}
