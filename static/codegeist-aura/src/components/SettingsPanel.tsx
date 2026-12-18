import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSettings,
  getSprintAnalysis,
  setSettings,
} from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { useLanguage } from '../language';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import {
  removeCapacityOverride,
  setCapacityOverride,
  setEstimationMode,
  setThresholds,
} from '../../../../src/shared/settingsOps';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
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

type Translation = [en: string, id: string];

const UNITS: Record<EstimationMode, Translation> = {
  points: ['story points', 'story points'],
  time: ['hours', 'jam'],
  count: ['issues', 'isu'],
};

function ErrorBanner({ error }: { error: ServiceError }) {
  const { language, t } = useLanguage();
  const classified = classifyServiceError(error, language);
  return (
    <div className={`state-banner banner-${classified.kind}`} role="alert">
      <strong>{classified.title}</strong>
      <p>{classified.message}</p>
      <p className="muted">{t('Technical details', 'Detail teknis')}: {error.message}</p>
    </div>
  );
}

interface Feedback {
  kind: 'error' | 'ok';
  text: Translation;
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
  const { language, t } = useLanguage();
  const modes: Record<EstimationMode | 'auto', string> = {
    auto: t('Automatic (default detection)', 'Otomatis (deteksi bawaan)'),
    points: 'Story Points',
    time: t('Time tracking (hours)', 'Pelacakan waktu (jam)'),
    count: t('Issue count', 'Jumlah isu'),
  };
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
      successText: Translation,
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
            text: ['Invalid value. No changes were saved.', 'Nilai tidak valid. Tidak ada perubahan yang disimpan.'],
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
        const detail = err instanceof Error ? err.message : String(err);
        setFeedback({
          kind: 'error',
          text: [`Failed to save: ${detail}`, `Gagal menyimpan: ${detail}`],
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
    const project = selectedProject?.key ?? projectId;
    const targetSprint = sprintId;
    void persist(
      'estimation',
      (s) => setEstimationMode(s, projectId, mode),
      [`Estimation mode saved for ${project}.`, `Mode estimasi untuk ${project} disimpan.`],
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
    const watch = Number(thresholdDrafts.watch || NaN);
    const overload = Number(thresholdDrafts.overload || NaN);
    if (!Number.isFinite(watch) || !Number.isFinite(overload) || watch < 0 || overload <= watch) {
      setFeedback({
        kind: 'error',
        text: [
          'Enter both percentages. Watch must be at least 0% and Overloaded must be higher than Watch.',
          'Masukkan kedua persentase. Batas Waspada minimal 0% dan batas Kelebihan Beban harus lebih tinggi dari batas Waspada.',
        ],
      });
      return;
    }
    const targetSprint = sprintId;
    void persist(
      'thresholds',
      (s) => setThresholds(s, watch, overload),
      ['Classification thresholds saved.', 'Ambang batas klasifikasi disimpan.'],
      () => {
        if (targetSprint !== null && sprintReady) {
          void refreshAnalysis(targetSprint);
        }
      },
    );
  };

  const units: Translation = analysis.status === 'ok'
    ? UNITS[analysis.data.estimationMode]
    : ['units', 'satuan'];
  const unit = t(...units);

  const saveCapacity = (accountId: string) => {
    if (sprintId === null) return;
    const raw = capacityDrafts[accountId];
    const value = Number(raw);
    if (raw === undefined || raw.trim() === '' || !Number.isFinite(value) || value <= 0) {
      setFeedback({
        kind: 'error',
        text: [
          `Capacity must be a positive number (${units[0]}).`,
          `Kapasitas harus berupa angka positif (satuan: ${units[1]}).`,
        ],
      });
      return;
    }
    const targetSprint = sprintId;
    void persist(
      `capacity:${accountId}`,
      (s) => setCapacityOverride(s, targetSprint, accountId, value),
      ['Capacity saved.', 'Kapasitas disimpan.'],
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
        setFeedback({
          kind: 'ok',
          text: ['Manual capacity removed. Using the suggested capacity.', 'Kapasitas manual dihapus. Kembali ke kapasitas yang disarankan.'],
        });
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        setFeedback({
          kind: 'error',
          text: [`Failed to remove capacity: ${detail}`, `Gagal menghapus kapasitas: ${detail}`],
        });
      } finally {
        setSaving(null);
      }
    })();
  };

  const settingsReady = settings.status === 'ok';

  return (
    <>
      {feedback && (
        <div
          lang={language}
          className={`state-banner ${feedback.kind === 'ok' ? 'banner-empty' : 'banner-error'}`}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
        >
          {t(...feedback.text)}
        </div>
      )}

      {/* ---------- Mode Estimasi per Proyek ---------- */}
      <section className="card" lang={language}>
        <h2>{t('Estimation Mode', 'Mode Estimasi')}</h2>
        {projects.status === 'loading' && (
          <p className="muted">{t('Loading projects…', 'Memuat daftar proyek…')}</p>
        )}
        {projects.status === 'error' && (
          <ErrorBanner error={projects.error} />
        )}
        {projects.status === 'ok' && projectId === null && (
          <div className="state-banner banner-empty">
            <strong>{t('Project not found', 'Proyek tidak ditemukan')}</strong>
            <p>{t('The selected project is not in the list of accessible projects.', 'Proyek terpilih tidak ada dalam daftar proyek yang dapat diakses.')}</p>
          </div>
        )}
        {projectId !== null && (
          <>
            <p className="muted">
              {t('Project', 'Proyek')}: <strong>{selectedProject?.name}</strong> (
              {selectedProject?.key}) · {t('Project ID', 'ID proyek')}:{' '}
              <span className="mono">{projectId}</span>
            </p>
            {settings.status === 'loading' && (
              <p className="muted">{t('Loading settings…', 'Memuat pengaturan…')}</p>
            )}
            {settings.status === 'error' && (
              <div className="state-banner banner-error" role="alert">
                <strong>{t('Failed to load settings', 'Gagal memuat pengaturan')}</strong>
                <p>{settings.message}</p>
              </div>
            )}
            {settingsReady && (
              <div className="selector-grid">
                <label>
                  {t('Estimation mode', 'Mode estimasi')}
                  <select
                    value={estimationDraft}
                    onChange={(e) => setEstimationDraft(e.target.value)}
                  >
                    {Object.entries(modes).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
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
                    {saving === 'estimation' ? t('Saving…', 'Menyimpan…') : t('Save mode', 'Simpan mode')}
                  </button>
                </div>
              </div>
            )}
            {analysis.status === 'ok' && (
              <p className="muted">
                {t('Mode used for this sprint', 'Mode yang digunakan untuk sprint ini')}:{' '}
                <strong>{modes[analysis.data.estimationMode]}</strong>
                {analysis.data.estimationSource === 'auto'
                  ? t(' (automatic)', ' (otomatis)')
                  : t(' (configured)', ' (dikonfigurasi)')}
              </p>
            )}
            <p className="muted">
              {t(
                'Automatic mode checks for Story Points first, then time tracking, then issue count. A manually selected mode applies to all sprints in this project.',
                'Mode otomatis memeriksa Story Points terlebih dahulu, lalu pelacakan waktu, kemudian jumlah isu. Mode yang dipilih secara manual berlaku untuk semua sprint di proyek ini.',
              )}
            </p>
          </>
        )}
      </section>

      {/* ---------- Threshold Klasifikasi ---------- */}
      <section className="card" lang={language}>
        <h2>{t('Classification Thresholds', 'Ambang Batas Klasifikasi')}</h2>
        {settings.status === 'loading' && (
          <p className="muted">{t('Loading settings…', 'Memuat pengaturan…')}</p>
        )}
        {settings.status === 'error' && (
          <div className="state-banner banner-error" role="alert">
            <strong>{t('Failed to load settings', 'Gagal memuat pengaturan')}</strong>
            <p>{settings.message}</p>
          </div>
        )}
        {settingsReady && (
          <>
            <p className="muted">
              {t('Current thresholds', 'Ambang batas saat ini')}:{' '}
              {t('Watch', 'Waspada')} ≥ {settings.data.thresholds.watchPercent}%,{' '}
              {t('Overloaded', 'Kelebihan Beban')} ≥ {settings.data.thresholds.overloadPercent}%.{' '}
              {t('Overloaded must be higher than Watch.', 'Batas Kelebihan Beban harus lebih tinggi dari batas Waspada.')}
            </p>
            <div className="selector-grid">
              <label>
                {t('Watch', 'Waspada')} (%)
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
                {t('Overloaded', 'Kelebihan Beban')} (%)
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
                  {saving === 'thresholds' ? t('Saving…', 'Menyimpan…') : t('Save thresholds', 'Simpan ambang batas')}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* ---------- Kapasitas Anggota per Sprint ---------- */}
      <section className="card" lang={language}>
        <h2>{t('Member Capacity', 'Kapasitas Anggota')}</h2>
        {!sprintReady && (
          <div className="state-banner banner-empty">
            <strong>{t('No sprint selected', 'Belum ada sprint yang dipilih')}</strong>
            <p>
              {t(
                'Select a Scrum board and a sprint in Analysis Context to set member capacity.',
                'Pilih papan Scrum dan sprint di bagian Konteks Analisis untuk mengatur kapasitas anggota.',
              )}
            </p>
          </div>
        )}
        {sprintReady && analysis.status === 'loading' && (
          <p className="muted">{t('Loading sprint members…', 'Memuat anggota sprint…')}</p>
        )}
        {sprintReady && analysis.status === 'error' && (
          <ErrorBanner error={analysis.error} />
        )}
        {sprintReady && analysis.status === 'ok' && (
          <>
            {!analysis.data.complete && (
              <div className="state-banner banner-warning" role="alert">
                <strong>{t('Incomplete data', 'Data tidak lengkap')}</strong>
                <p>
                  {t(
                    'Only some sprint issues were retrieved. The member list may be incomplete.',
                    'Hanya sebagian isu sprint yang berhasil dimuat. Daftar anggota mungkin tidak lengkap.',
                  )}
                </p>
              </div>
            )}
            {analysis.data.members.length === 0 ? (
              <div className="state-banner banner-empty">
                <strong>{t('No members', 'Tidak ada anggota')}</strong>
                <p>
                  {t('No one is assigned to unfinished issues in this sprint.', 'Tidak ada anggota yang ditugaskan untuk isu yang belum selesai dalam sprint ini.')}
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Member', 'Anggota')}</th>
                      <th>{t('Current Capacity', 'Kapasitas Saat Ini')}</th>
                      <th>{t('Set Capacity', 'Atur Kapasitas')} ({unit})</th>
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
                              {formatWorkload(m.capacity, unit, language)}
                              {m.capacityIsSuggested && !m.capacityConfigured && (
                                <span className="badge-suggested">{t('suggested', 'saran')}</span>
                              )}
                              {m.capacityConfigured && m.capacityIsSuggested && (
                                <span className="badge-suggested">{t('saved', 'tersimpan')}</span>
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
                              placeholder={t('capacity', 'kapasitas')}
                              aria-label={t(
                                `Capacity for ${m.displayName} (${unit})`,
                                `Kapasitas ${m.displayName} (${unit})`,
                              )}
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
                              {saving === `capacity:${m.accountId}` ? t('Saving…', 'Menyimpan…') : t('Save', 'Simpan')}
                            </button>
                            {m.capacityConfigured && (
                              <button
                                className="btn-secondary btn-reset"
                                disabled={saving === `capacity:${m.accountId}`}
                                title={t('Remove manual capacity and use the suggested capacity', 'Hapus kapasitas manual dan gunakan kapasitas yang disarankan')}
                                onClick={() => resetCapacity(m.accountId)}
                              >
                                {t('Use suggestion', 'Gunakan saran')}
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
              {t(
                'Capacity is set per sprint. Suggested values split the workload evenly and are not entered by users. Changes immediately affect the analysis, dashboard, and recommendations.',
                'Kapasitas diatur per sprint. Nilai saran berasal dari pembagian beban kerja secara merata, bukan dari masukan pengguna. Perubahan langsung memengaruhi analisis, dasbor, dan rekomendasi.',
              )}
            </p>
          </>
        )}
      </section>
    </>
  );
}
