import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSettings,
  getSprintAnalysis,
  setSettings,
} from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import {
  removeCapacityOverride,
  setCapacityOverride,
  setEstimationMode,
  setThresholds,
} from '../../../../src/shared/settingsOps';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import { ESTIMATION_UNIT_LABEL } from '../../../../src/shared/workload';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import type {
  AppSettings,
  EstimationMode,
} from '../../../../src/shared/types';
import { formatWorkload } from './WorkloadPanel';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

type SettingsState =
  | { status: 'loading' }
  | { status: 'ok'; data: AppSettings }
  | { status: 'error'; message: string };

const ESTIMATION_MODES: { value: EstimationMode | 'auto'; label: string }[] = [
  { value: 'auto', label: 'Otomatis (deteksi default)' },
  { value: 'points', label: 'Story Points' },
  { value: 'time', label: 'Time Tracking (jam)' },
  { value: 'count', label: 'Jumlah Issue' },
];

function ErrorBanner({ error }: { error: ServiceError }) {
  const classified = classifyServiceError(error);
  return (
    <div className={`state-banner banner-${classified.kind}`} role="alert">
      <strong>{classified.title}</strong>
      <p>{classified.message}</p>
      <p className="muted">Detail teknis: {error.message}</p>
    </div>
  );
}

interface Feedback {
  kind: 'error' | 'ok';
  text: string;
}

/**
 * Bangun draft input kapasitas dari SprintAnalysis: hanya anggota dengan
 * kapasitas manual terkonfigurasi yang diisi — sisanya kosong (saran).
 * Dipakai bersama oleh effect awal dan refresh pasca-simpan agar tidak
 * ada duplikasi logika.
 */
function buildCapacityDrafts(data: SprintAnalysis): Record<string, string> {
  const drafts: Record<string, string> = {};
  for (const m of data.members) {
    drafts[m.accountId] =
      m.capacity !== null && m.capacityConfigured ? String(m.capacity) : '';
  }
  return drafts;
}

/**
 * View "Pengaturan" (Stage 6c): mode estimasi per proyek, threshold
 * klasifikasi, dan kapasitas anggota per sprint. Semua persist ke
 * Forge KVS melalui getSettings/setSettings — tanpa resolver baru.
 */
export default function SettingsPanel() {
  const { projects, projectKey, sprintId, boardLacksSprintSupport } =
    useSprintContext();

  const [settings, setSettingsState] = useState<SettingsState>({
    status: 'loading',
  });
  const [analysis, setAnalysis] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  // Drafts
  const [estimationDraft, setEstimationDraft] = useState<string>('auto');
  const [thresholdDrafts, setThresholdDrafts] = useState({
    watch: '',
    overload: '',
  });
  const [capacityDrafts, setCapacityDrafts] = useState<
    Record<string, string>
  >({});

  const projectList = projects.status === 'ok' ? projects.data : [];
  const selectedProject = projectList.find((p) => p.key === projectKey);
  const projectId = selectedProject?.id ?? null;

  const sprintReady = sprintId !== null && !boardLacksSprintSupport;

  // Ref sprintId terbaru — guard untuk refresh pasca-simpan agar
  // respons sprint lama tidak menimpa sprint yang baru dipilih.
  const sprintIdRef = useRef(sprintId);
  sprintIdRef.current = sprintId;

  // Bangun ulang draft kapasitas dari analysis terbaru (dipakai oleh
  // effect awal dan refresh pasca-simpan/reset).
  const applyAnalysis = useCallback(
    (data: SprintAnalysis, syncDrafts: boolean) => {
      setAnalysis({ status: 'ok', data });
      if (syncDrafts) setCapacityDrafts(buildCapacityDrafts(data));
    },
    [],
  );

  /**
   * Refetch analisis untuk sprint tertentu. Hanya menerapkan hasil jika
   * sprintId masih sama dengan konteks terbaru — mencegah respons
   * sprint lama menimpa tampilan sprint baru.
   */
  const refreshAnalysis = useCallback(
    async (targetSprintId: number, syncDrafts = false) => {
      const result = await getSprintAnalysis(targetSprintId);
      if (sprintIdRef.current !== targetSprintId) return;
      if (result.ok) {
        applyAnalysis(result.data, syncDrafts);
      } else {
        setAnalysis({ status: 'error', error: result.error });
      }
    },
    [applyAnalysis],
  );

  // ---- Load settings (KVS) — cancelled guard: respons project lama
  // tidak boleh menimpa draft project terbaru ----
  useEffect(() => {
    if (projectId === null) return;
    let cancelled = false;
    setSettingsState({ status: 'loading' });
    getSettings()
      .then((data) => {
        if (cancelled) return;
        setSettingsState({ status: 'ok', data });
        setEstimationDraft(data.estimation[projectId]?.mode ?? 'auto');
        setThresholdDrafts({
          watch: String(data.thresholds.watchPercent),
          overload: String(data.thresholds.overloadPercent),
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setSettingsState({
          status: 'error',
          message: err instanceof Error ? err.message : String(err),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // ---- Load analysis untuk daftar anggota + mode efektif ----
  useEffect(() => {
    if (!sprintReady || sprintId === null) {
      setAnalysis({ status: 'loading' });
      return;
    }
    let cancelled = false;
    setAnalysis({ status: 'loading' });
    getSprintAnalysis(sprintId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        applyAnalysis(result.data, true);
      } else {
        setAnalysis({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sprintReady, sprintId, applyAnalysis]);

  /**
   * Pola simpan bersama: ambil settings segar → bangun next via helper
   * pure → setSettings → verifikasi dengan getSettings ulang.
   * onSuccess hanya dipanggil setelah penyimpanan berhasil diverifikasi.
   */
  const persist = useCallback(
    async (
      scope: string,
      build: (current: AppSettings) => AppSettings | null,
      successText: string,
      onSuccess?: () => void,
    ) => {
      setFeedback(null);
      setSaving(scope);
      try {
        const current = await getSettings();
        const next = build(current);
        if (next === null) {
          setFeedback({
            kind: 'error',
            text: 'Nilai tidak valid — tidak ada perubahan yang disimpan.',
          });
          return;
        }
        await setSettings(next);
        // Verifikasi persistensi: baca ulang dari KVS.
        const fresh = await getSettings();
        setSettingsState({ status: 'ok', data: fresh });
        setFeedback({ kind: 'ok', text: successText });
        onSuccess?.();
      } catch (err) {
        setFeedback({
          kind: 'error',
          text: `Gagal menyimpan: ${err instanceof Error ? err.message : String(err)}`,
        });
      } finally {
        setSaving(null);
      }
    },
    [],
  );

  const saveEstimation = () => {
    if (projectId === null) return;
    const mode = estimationDraft === 'auto' ? null : (estimationDraft as EstimationMode);
    const targetSprint = sprintId;
    void persist(
      'estimation',
      (s) => setEstimationMode(s, projectId, mode),
      `Mode estimasi untuk ${selectedProject?.key ?? projectId} disimpan.`,
      // Refresh analisis agar mode efektif tidak stale — hanya jika
      // sprint masih sama saat fetch selesai (guard di refreshAnalysis).
      () => {
        if (targetSprint !== null && sprintReady) {
          void refreshAnalysis(targetSprint);
        }
      },
    );
  };

  const saveThresholds = () => {
    const watch = Number(thresholdDrafts.watch);
    const overload = Number(thresholdDrafts.overload);
    const targetSprint = sprintId;
    void persist(
      'thresholds',
      (s) => setThresholds(s, watch, overload),
      'Threshold klasifikasi disimpan.',
      () => {
        if (targetSprint !== null && sprintReady) {
          void refreshAnalysis(targetSprint);
        }
      },
    );
  };

  const saveCapacity = (accountId: string) => {
    if (sprintId === null) return;
    const raw = capacityDrafts[accountId];
    const value = Number(raw);
    const unitLabel =
      analysis.status === 'ok'
        ? ESTIMATION_UNIT_LABEL[analysis.data.estimationMode]
        : 'unit aktif';
    if (raw === undefined || raw.trim() === '' || !Number.isFinite(value) || value <= 0) {
      setFeedback({
        kind: 'error',
        text: `Kapasitas harus berupa angka positif (satuan: ${unitLabel}).`,
      });
      return;
    }
    const targetSprint = sprintId;
    void persist(
      `capacity:${accountId}`,
      (s) => setCapacityOverride(s, targetSprint, accountId, value),
      'Kapasitas disimpan.',
      // Sync drafts: input kembali mencerminkan kapasitas tersimpan.
      () => void refreshAnalysis(targetSprint, true),
    );
  };

  const resetCapacity = (accountId: string) => {
    if (sprintId === null) return;
    const targetSprint = sprintId;
    setFeedback(null);
    setSaving(`capacity:${accountId}`);
    void (async () => {
      try {
        const current = await getSettings();
        const next = removeCapacityOverride(current, targetSprint, accountId);
        await setSettings(next);
        const fresh = await getSettings();
        setSettingsState({ status: 'ok', data: fresh });
        // Refresh + sync drafts → input kembali kosong (saran),
        // tidak menyisakan nilai manual lama.
        await refreshAnalysis(targetSprint, true);
        setFeedback({ kind: 'ok', text: 'Kapasitas manual dihapus — kembali ke saran.' });
      } catch (err) {
        setFeedback({
          kind: 'error',
          text: `Gagal menghapus kapasitas: ${err instanceof Error ? err.message : String(err)}`,
        });
      } finally {
        setSaving(null);
      }
    })();
  };

  const settingsReady = settings.status === 'ok';
  const unit =
    analysis.status === 'ok'
      ? ESTIMATION_UNIT_LABEL[analysis.data.estimationMode]
      : null;

  return (
    <>
      {feedback && (
        <div
          className={`state-banner ${feedback.kind === 'ok' ? 'banner-empty' : 'banner-error'}`}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
        >
          {feedback.text}
        </div>
      )}

      {/* ---------- Mode Estimasi per Proyek ---------- */}
      <section className="card">
        <h2>Mode Estimasi</h2>
        {projects.status === 'loading' && (
          <p className="muted">Memuat daftar proyek…</p>
        )}
        {projects.status === 'error' && (
          <ErrorBanner error={projects.error} />
        )}
        {projects.status === 'ok' && projectId === null && (
          <div className="state-banner banner-empty">
            <strong>Proyek tidak ditemukan</strong>
            <p>Proyek terpilih tidak ada dalam daftar proyek yang dapat diakses.</p>
          </div>
        )}
        {projectId !== null && (
          <>
            <p className="muted">
              Proyek: <strong>{selectedProject?.name}</strong> (
              {selectedProject?.key}) — konfigurasi per projectId{' '}
              <span className="mono">{projectId}</span>
            </p>
            {settings.status === 'loading' && (
              <p className="muted">Memuat pengaturan…</p>
            )}
            {settings.status === 'error' && (
              <div className="state-banner banner-error" role="alert">
                <strong>Gagal memuat pengaturan</strong>
                <p>{settings.message}</p>
              </div>
            )}
            {settingsReady && (
              <div className="selector-grid">
                <label>
                  Mode estimasi
                  <select
                    value={estimationDraft}
                    onChange={(e) => setEstimationDraft(e.target.value)}
                  >
                    {ESTIMATION_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="capacity-editor">
                  <button
                    className="btn-secondary"
                    disabled={saving === 'estimation'}
                    onClick={saveEstimation}
                  >
                    {saving === 'estimation' ? 'Menyimpan…' : 'Simpan Mode'}
                  </button>
                </div>
              </div>
            )}
            {analysis.status === 'ok' && (
              <p className="muted">
                Mode efektif sprint ini:{' '}
                <strong>{analysis.data.estimationMode}</strong>
                {analysis.data.estimationSource === 'auto'
                  ? ' (otomatis)'
                  : ' (dikonfigurasi)'}
              </p>
            )}
            <p className="muted">
              &quot;Otomatis&quot; memakai deteksi default (Story Points → Time
              Tracking → Jumlah Issue). Konfigurasi eksplisit berlaku untuk
              seluruh sprint pada proyek ini.
            </p>
          </>
        )}
      </section>

      {/* ---------- Threshold Klasifikasi ---------- */}
      <section className="card">
        <h2>Threshold Klasifikasi</h2>
        {settings.status === 'loading' && (
          <p className="muted">Memuat pengaturan…</p>
        )}
        {settings.status === 'error' && (
          <div className="state-banner banner-error" role="alert">
            <strong>Gagal memuat pengaturan</strong>
            <p>{settings.message}</p>
          </div>
        )}
        {settingsReady && (
          <>
            <p className="muted">
              Watch ≥ watch%, Overloaded ≥ overload%. Default Stage 4:{' '}
              {settings.data.thresholds.watchPercent}% /{' '}
              {settings.data.thresholds.overloadPercent}%. Overloaded harus
              lebih besar dari Watch.
            </p>
            <div className="selector-grid">
              <label>
                Watch (%)
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={thresholdDrafts.watch}
                  onChange={(e) =>
                    setThresholdDrafts((d) => ({
                      ...d,
                      watch: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Overloaded (%)
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={thresholdDrafts.overload}
                  onChange={(e) =>
                    setThresholdDrafts((d) => ({
                      ...d,
                      overload: e.target.value,
                    }))
                  }
                />
              </label>
              <div className="capacity-editor">
                <button
                  className="btn-secondary"
                  disabled={saving === 'thresholds'}
                  onClick={saveThresholds}
                >
                  {saving === 'thresholds' ? 'Menyimpan…' : 'Simpan Threshold'}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* ---------- Kapasitas Anggota per Sprint ---------- */}
      <section className="card">
        <h2>Kapasitas Anggota</h2>
        {!sprintReady && (
          <div className="state-banner banner-empty">
            <strong>Belum ada sprint dipilih</strong>
            <p>
              Pilih board bertipe Scrum dan sprint pada bagian Konteks Analisis
              untuk mengatur kapasitas anggota.
            </p>
          </div>
        )}
        {sprintReady && analysis.status === 'loading' && (
          <p className="muted">Memuat anggota sprint…</p>
        )}
        {sprintReady && analysis.status === 'error' && (
          <ErrorBanner error={analysis.error} />
        )}
        {sprintReady && analysis.status === 'ok' && (
          <>
            {!analysis.data.complete && (
              <div className="state-banner banner-warning" role="alert">
                <strong>Data tidak lengkap</strong>
                <p>
                  Issue sprint terambil parsial — daftar anggota mungkin tidak
                  lengkap.
                </p>
              </div>
            )}
            {analysis.data.members.length === 0 ? (
              <div className="state-banner banner-empty">
                <strong>Tidak ada anggota</strong>
                <p>
                  Tidak ada issue unfinished yang memiliki assignee dalam
                  sprint ini.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Anggota</th>
                      <th>Kapasitas Saat Ini</th>
                      <th>Atur Kapasitas ({unit ?? 'unit'})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.data.members.map((m) => (
                      <tr key={m.accountId}>
                        <td>{m.displayName}</td>
                        <td>
                          {m.capacity === null ? (
                            '—'
                          ) : (
                            <>
                              {formatWorkload(m.capacity, unit ?? '')}
                              {m.capacityIsSuggested && !m.capacityConfigured && (
                                <span className="badge-suggested">saran</span>
                              )}
                              {m.capacityConfigured && m.capacityIsSuggested && (
                                <span className="badge-suggested">tersimpan</span>
                              )}
                              {!m.capacityIsSuggested && (
                                <span className="badge-configured">manual</span>
                              )}
                            </>
                          )}
                        </td>
                        <td>
                          <div className="capacity-editor">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="kapasitas"
                              value={capacityDrafts[m.accountId] ?? ''}
                              onChange={(e) =>
                                setCapacityDrafts((d) => ({
                                  ...d,
                                  [m.accountId]: e.target.value,
                                }))
                              }
                            />
                            <button
                              className="btn-secondary"
                              disabled={saving === `capacity:${m.accountId}`}
                              onClick={() => saveCapacity(m.accountId)}
                            >
                              {saving === `capacity:${m.accountId}` ? '…' : 'Simpan'}
                            </button>
                            {m.capacityConfigured && (
                              <button
                                className="btn-secondary btn-reset"
                                disabled={saving === `capacity:${m.accountId}`}
                                title="Hapus kapasitas manual — kembali ke kapasitas saran"
                                onClick={() => resetCapacity(m.accountId)}
                              >
                                Reset ke Saran
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted">
              Kapasitas disimpan per sprint melalui Forge KVS. Nilai
              &quot;saran&quot; adalah pembagian merata beban — bukan input
              pengguna. Perubahan langsung memengaruhi analisis, dashboard,
              dan rekomendasi.
            </p>
          </>
        )}
      </section>
    </>
  );
}
