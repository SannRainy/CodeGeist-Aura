import type {
  AppSettings,
  CapacityEntry,
  EstimationConfig,
  EstimationMode,
} from './types';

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

// ---------- Stage 7b: validasi payload settings ----------

const ESTIMATION_MODES = new Set<EstimationMode>([
  'points',
  'time',
  'count',
]);

const SPRINT_KEY_PATTERN = /^\d+$/;

/** Key yang bisa mengubah prototype bila ditulis ke object literal. */
function isUnsafeKey(key: string): boolean {
  return key === '__proto__' || key === 'constructor' || key === 'prototype';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type SettingsSanitizeResult =
  | { ok: true; settings: AppSettings }
  | { ok: false; error: string };

function invalid(reason: string): SettingsSanitizeResult {
  return { ok: false, error: reason };
}

/**
 * Validasi + normalisasi payload AppSettings sebelum ditulis ke KVS
 * (Stage 7b). Strict: satu properti nested malformed → seluruh payload
 * ditolak (tidak ada penyimpanan parsial). Hasil selalu objek baru yang
 * hanya memuat field yang dikenal — key arbitrary tidak ikut tersimpan.
 *
 * Aturan (konsisten dengan tipe & business rules existing):
 * - payload wajib plain object dengan estimation/capacity/thresholds object.
 * - estimation[projectId].mode ∈ {'points','time','count'}; 'auto' adalah
 *   nilai level UI → entry dihapus (canonical: auto = tanpa konfigurasi).
 *   storyPointsFieldId dipertahankan jika string non-kosong.
 * - capacity[sprintKey][accountId] = { capacity: finite > 0,
 *   isSuggested: boolean }; sprintKey harus integer positif.
 * - thresholds: finite, watch >= 0, overload > watch (aturan sama dengan
 *   setThresholds/sanitizeThresholds).
 */
export function sanitizeAppSettings(
  payload: unknown,
): SettingsSanitizeResult {
  if (!isPlainObject(payload)) {
    return invalid('payload settings harus berupa object.');
  }
  const { estimation, capacity, thresholds } = payload;
  if (!isPlainObject(estimation)) {
    return invalid('estimation harus berupa object.');
  }
  if (!isPlainObject(capacity)) {
    return invalid('capacity harus berupa object.');
  }
  if (!isPlainObject(thresholds)) {
    return invalid('thresholds harus berupa object.');
  }

  const cleanEstimation: Record<string, EstimationConfig> = {};
  for (const [projectId, cfg] of Object.entries(estimation)) {
    if (isUnsafeKey(projectId)) {
      return invalid(`projectId tidak valid: ${projectId}`);
    }
    if (!isPlainObject(cfg)) {
      return invalid(`konfigurasi estimasi untuk ${projectId} tidak valid.`);
    }
    const mode = cfg.mode;
    if (mode === 'auto') continue; // auto = tanpa konfigurasi tersimpan
    if (typeof mode !== 'string' || !ESTIMATION_MODES.has(mode as EstimationMode)) {
      return invalid(
        `mode estimasi tidak dikenal untuk ${projectId}: ${String(mode)}`,
      );
    }
    const entry: EstimationConfig = { mode: mode as EstimationMode };
    if ('storyPointsFieldId' in cfg) {
      const sp = cfg.storyPointsFieldId;
      if (typeof sp !== 'string' || sp.trim() === '') {
        return invalid(
          `storyPointsFieldId untuk ${projectId} harus string non-kosong.`,
        );
      }
      entry.storyPointsFieldId = sp;
    }
    cleanEstimation[projectId] = entry;
  }

  const cleanCapacity: AppSettings['capacity'] = {};
  for (const [sprintKey, members] of Object.entries(capacity)) {
    if (
      isUnsafeKey(sprintKey) ||
      !SPRINT_KEY_PATTERN.test(sprintKey) ||
      Number(sprintKey) <= 0
    ) {
      return invalid(`kunci sprint capacity tidak valid: ${sprintKey}`);
    }
    if (!isPlainObject(members)) {
      return invalid(`capacity untuk sprint ${sprintKey} harus object.`);
    }
    const cleanMembers: Record<string, CapacityEntry> = {};
    for (const [accountId, entry] of Object.entries(members)) {
      if (isUnsafeKey(accountId) || accountId.trim() === '') {
        return invalid(`accountId capacity tidak valid: ${accountId}`);
      }
      if (!isPlainObject(entry)) {
        return invalid(`capacity untuk ${accountId} harus object.`);
      }
      if (!isValidCapacityValue(entry.capacity)) {
        return invalid(`kapasitas untuk ${accountId} harus angka finite > 0.`);
      }
      if (typeof entry.isSuggested !== 'boolean') {
        return invalid(`isSuggested untuk ${accountId} harus boolean.`);
      }
      cleanMembers[accountId] = {
        capacity: entry.capacity,
        isSuggested: entry.isSuggested,
      };
    }
    cleanCapacity[sprintKey] = cleanMembers;
  }

  const watch = thresholds.watchPercent;
  const overload = thresholds.overloadPercent;
  if (
    typeof watch !== 'number' ||
    typeof overload !== 'number' ||
    !Number.isFinite(watch) ||
    !Number.isFinite(overload) ||
    watch < 0 ||
    overload <= watch
  ) {
    return invalid(
      'thresholds tidak valid: watch >= 0 dan overload > watch, keduanya finite.',
    );
  }

  return {
    ok: true,
    settings: {
      estimation: cleanEstimation,
      capacity: cleanCapacity,
      thresholds: { watchPercent: watch, overloadPercent: overload },
    },
  };
}
