import type { AppSettings } from './types';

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
