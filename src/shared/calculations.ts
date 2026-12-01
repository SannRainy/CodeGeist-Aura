/**
 * Logika perhitungan murni (pure functions) untuk Codegeist-Aura.
 * Tidak boleh mengimpor Forge API, React, atau modul backend —
 * agar dapat diuji unit dengan Vitest dan dipakai frontend maupun backend.
 * Lihat docs/ARCHITECTURE.md bagian "Model Perhitungan Beban Kerja".
 */

export type WorkloadClassification = 'on-track' | 'watch' | 'overloaded';

export interface ClassificationThresholds {
  watchPercent: number;
  overloadPercent: number;
}

export const DEFAULT_CLASSIFICATION_THRESHOLDS: ClassificationThresholds = {
  watchPercent: 80,
  overloadPercent: 100,
};

/**
 * Menghitung utilisasi sebagai persentase.
 * Mengembalikan null jika kapasitas tidak valid (<= 0 atau bukan angka),
 * untuk membedakan "tidak diketahui" dari nilai nol — sesuai AGENT.md
 * bagian Data Handling.
 */
export function calculateUtilizationPercent(
  workload: number,
  capacity: number,
): number | null {
  if (!Number.isFinite(workload) || !Number.isFinite(capacity) || capacity <= 0) {
    return null;
  }
  return (workload / capacity) * 100;
}

/**
 * Mengklasifikasikan utilisasi menjadi status beban kerja.
 * utilisasi null (kapasitas belum dikonfigurasi) → 'on-track' secara default
 * karena tidak ada dasar untuk menuduh overload; UI menampilkan label terpisah.
 */
export function classifyUtilization(
  utilizationPercent: number | null,
  thresholds: ClassificationThresholds = DEFAULT_CLASSIFICATION_THRESHOLDS,
): WorkloadClassification {
  if (utilizationPercent === null) {
    return 'on-track';
  }
  if (utilizationPercent >= thresholds.overloadPercent) {
    return 'overloaded';
  }
  if (utilizationPercent >= thresholds.watchPercent) {
    return 'watch';
  }
  return 'on-track';
}

/**
 * Kapasitas saran pembagian merata: total beban dibagi jumlah anggota.
 * Hasil dibulatkan 1 desimal; mengembalikan 0 jika tidak ada anggota.
 */
export function suggestEqualCapacity(totalWorkload: number, memberCount: number): number {
  if (!Number.isFinite(totalWorkload) || !Number.isFinite(memberCount) || memberCount <= 0) {
    return 0;
  }
  return Math.round((totalWorkload / memberCount) * 10) / 10;
}
