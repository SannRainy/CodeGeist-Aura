/**
 * Tipe yang dibagikan antara backend Forge (src/) dan frontend Custom UI
 * (static/codegeist-aura/). File ini harus tetap bebas dari impor Forge/React
 * agar dapat diuji dan dipakai di kedua sisi.
 * Lihat docs/ARCHITECTURE.md bagian "Komponen".
 */

export interface AppInfo {
  name: string;
  version: string;
  description: string;
}

/** Mode estimasi beban kerja — lihat docs/REQUIREMENTS.md bagian 5. */
export type EstimationMode = 'points' | 'time' | 'count';

export interface EstimationConfig {
  mode: EstimationMode;
  /** ID customfield untuk Story Points, mis. "customfield_10016". Opsional. */
  storyPointsFieldId?: string;
}

export interface CapacityEntry {
  /** Kapasitas anggota dalam unit estimasi yang sama dengan mode. */
  capacity: number;
  /** true jika ini nilai bawaan hasil pembagian merata, bukan input pengguna. */
  isSuggested: boolean;
}

export interface AppSettings {
  /** Konfigurasi estimasi per projectId. */
  estimation: Record<string, EstimationConfig>;
  /** Kapasitas per sprintId → accountId anggota → CapacityEntry. */
  capacity: Record<string, Record<string, CapacityEntry>>;
  thresholds: {
    watchPercent: number;
    overloadPercent: number;
  };
}

export const DEFAULT_THRESHOLDS = {
  watchPercent: 80,
  overloadPercent: 100,
} as const;

export function defaultSettings(): AppSettings {
  return {
    estimation: {},
    capacity: {},
    thresholds: { ...DEFAULT_THRESHOLDS },
  };
}
