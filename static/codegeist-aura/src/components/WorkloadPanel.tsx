import { useCallback, useEffect, useState } from 'react';
import {
  getSettings,
  getSprintWorkload,
  setSettings,
} from '../services/bridge';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import {
  ESTIMATION_UNIT_LABEL,
  type WorkloadReport,
} from '../../../../src/shared/workload';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import type { AppSettings } from '../../../../src/shared/types';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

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

function formatWorkload(value: number, unit: string): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} ${unit}`;
}

/**
 * Panel beban kerja anggota untuk sprint terpilih (Stage 3).
 * Menampilkan workload per anggota, kapasitas (configured/suggested),
 * dan utilisasi — plus editor kapasitas yang persist ke Forge KVS.
 */
export default function WorkloadPanel({ sprintId }: { sprintId: number }) {
  const [report, setReport] = useState<LoadState<WorkloadReport>>({
    status: 'loading',
  });
  const [capacityDrafts, setCapacityDrafts] = useState<
    Record<string, string>
  >({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setReport({ status: 'loading' });
    const result = await getSprintWorkload(sprintId);
    if (result.ok) {
      setReport({ status: 'ok', data: result.data });
      const drafts: Record<string, string> = {};
      for (const m of result.data.members) {
        drafts[m.accountId] =
          m.capacity !== null && m.capacityConfigured
            ? String(m.capacity)
            : '';
      }
      setCapacityDrafts(drafts);
    } else {
      setReport({ status: 'error', error: result.error });
    }
  }, [sprintId]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveCapacity = useCallback(
    async (accountId: string) => {
      const raw = capacityDrafts[accountId];
      const value = Number(raw);
      const unitLabel =
        report.status === 'ok'
          ? ESTIMATION_UNIT_LABEL[report.data.estimationMode]
          : 'unit aktif';
      if (raw === undefined || raw.trim() === '' || !Number.isFinite(value) || value <= 0) {
        setSaveError(
          `Kapasitas untuk anggota harus berupa angka positif (satuan: ${unitLabel}).`,
        );
        return;
      }
      setSaveError(null);
      setSavingKey(accountId);
      try {
        const settings: AppSettings = await getSettings();
        const sprintKey = String(sprintId);
        const sprintCapacities = { ...(settings.capacity[sprintKey] ?? {}) };
        sprintCapacities[accountId] = { capacity: value, isSuggested: false };
        const next: AppSettings = {
          ...settings,
          capacity: { ...settings.capacity, [sprintKey]: sprintCapacities },
        };
        await setSettings(next);
        await load();
      } catch (err) {
        setSaveError(
          `Gagal menyimpan kapasitas: ${err instanceof Error ? err.message : String(err)}`,
        );
      } finally {
        setSavingKey(null);
      }
    },
    [capacityDrafts, report, sprintId, load],
  );

  if (report.status === 'loading') {
    return (
      <section className="card">
        <h2>Beban Kerja Anggota</h2>
        <p className="muted">Menghitung workload sprint…</p>
      </section>
    );
  }
  if (report.status === 'error') {
    return (
      <section className="card">
        <h2>Beban Kerja Anggota</h2>
        <ErrorBanner error={report.error} />
      </section>
    );
  }

  const data = report.data;
  const unit = ESTIMATION_UNIT_LABEL[data.estimationMode];

  return (
    <section className="card">
      <h2>Beban Kerja Anggota</h2>
      {!data.complete && (
        <div className="state-banner banner-warning" role="alert">
          <strong>Data tidak lengkap</strong>
          <p>
            Issue sprint terambil parsial ({data.stoppedReason ?? 'unknown'}) —
            angka di bawah bukan data lengkap.
          </p>
        </div>
      )}
      <p className="muted">
        Mode estimasi:{' '}
        <strong>{data.estimationMode}</strong>
        {data.estimationSource === 'auto' ? ' (otomatis)' : ' (dikonfigurasi)'}
        {data.storyPointsField &&
          ` — field: ${data.storyPointsField.name} (${data.storyPointsField.id})`}
        {' · '}Total: {formatWorkload(data.totals.workload, unit)} ·{' '}
        {data.totals.memberCount} anggota ·{' '}
        {data.totals.unassignedCount} issue belum ditugaskan
      </p>

      {data.members.length === 0 ? (
        <div className="state-banner banner-empty">
          <strong>Tidak ada anggota</strong>
          <p>
            Tidak ada issue unfinished yang memiliki assignee dalam sprint ini.
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Anggota</th>
                <th>Issue</th>
                <th>Workload</th>
                <th>Kapasitas</th>
                <th>Utilisasi</th>
              </tr>
            </thead>
            <tbody>
              {data.members.map((m) => (
                <tr key={m.accountId}>
                  <td>
                    {m.displayName}
                    {m.issuesMissingEstimate > 0 && (
                      <span
                        className="muted"
                        title={`${m.issuesMissingEstimate} issue tanpa estimasi pada mode aktif`}
                      >
                        {' '}
                        ({m.issuesMissingEstimate} tanpa estimasi)
                      </span>
                    )}
                  </td>
                  <td>{m.issueCount}</td>
                  <td>{formatWorkload(m.workload, unit)}</td>
                  <td>
                    {m.capacity === null ? (
                      '—'
                    ) : (
                      <>
                        {m.capacity}{' '}
                        {m.capacityIsSuggested && !m.capacityConfigured && (
                          <span className="badge-suggested">saran</span>
                        )}
                        {m.capacityConfigured && m.capacityIsSuggested && (
                          <span className="badge-suggested">tersimpan</span>
                        )}
                        {!m.capacityIsSuggested && (
                          <span className="badge-configured">manual</span>
                        )}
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
                            disabled={savingKey === m.accountId}
                            onClick={() => void saveCapacity(m.accountId)}
                          >
                            {savingKey === m.accountId ? '…' : 'Simpan'}
                          </button>
                        </div>
                      </>
                    )}
                  </td>
                  <td>
                    {m.utilizationPercent === null ? (
                      '—'
                    ) : (
                      <>
                        <div className="util-bar">
                          <div
                            className="util-bar-fill"
                            style={{
                              width: `${Math.min(m.utilizationPercent, 100)}%`,
                            }}
                          />
                        </div>
                        {m.utilizationPercent}%
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {saveError && (
        <div className="state-banner banner-error" role="alert">
          {saveError}
        </div>
      )}
      <p className="muted">
        Kapasitas disimpan per sprint melalui Forge KVS. Nilai &quot;saran&quot;{' '}
        adalah pembagian merata beban — bukan kapasitas aktual.
      </p>
    </section>
  );
}
