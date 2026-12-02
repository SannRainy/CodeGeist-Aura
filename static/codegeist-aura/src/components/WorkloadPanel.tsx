import { useCallback, useEffect, useState } from 'react';
import {
  getSettings,
  getSprintAnalysis,
  setSettings,
} from '../services/bridge';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import {
  CLASSIFICATION_LABEL,
  type IssueEvidence,
  type MemberClassification,
  type SprintAnalysis,
} from '../../../../src/shared/analysis';
import { ESTIMATION_UNIT_LABEL } from '../../../../src/shared/workload';
import { removeCapacityOverride } from '../../../../src/shared/settingsOps';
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

function formatEstimate(e: IssueEvidence): string {
  if (e.estimateValue === null) return 'tanpa estimasi';
  const v = Math.round(e.estimateValue * 10) / 10;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${e.estimateUnit}`;
}

function ClassificationBadge({
  classification,
  suggested,
}: {
  classification: MemberClassification;
  suggested: boolean;
}) {
  const label = CLASSIFICATION_LABEL[classification];
  const title = suggested
    ? `${label} — dihitung dari kapasitas saran (belum dikonfirmasi manual)`
    : label;
  return (
    <span
      className={`badge-classification badge-${classification}`}
      title={title}
    >
      {suggested ? `${label} · saran` : label}
    </span>
  );
}

import IssueLink from './IssueLink';

function EvidenceList({ issues }: { issues: IssueEvidence[] }) {
  if (issues.length === 0) {
    return <p className="muted">Tidak ada issue unfinished yang berkontribusi.</p>;
  }
  return (
    <ul className="evidence-list">
      {issues.map((issue) => (
        <li key={issue.key}>
          <IssueLink issueKey={issue.key} browseUrl={issue.browseUrl} />{' '}
          <span className="muted">
            {issue.summary}
            {issue.status ? ` · ${issue.status}` : ''}
            {issue.priority ? ` · ${issue.priority}` : ''}
            {` · ${formatEstimate(issue)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Panel analisis beban kerja anggota untuk sprint terpilih (Stage 3+4).
 * Menampilkan workload, kapasitas (configured/suggested), utilisasi,
 * klasifikasi, evidence issue, dan issue belum ditugaskan — plus editor
 * kapasitas yang persist ke Forge KVS.
 */
export default function WorkloadPanel({ sprintId }: { sprintId: number }) {
  const [report, setReport] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });
  const [capacityDrafts, setCapacityDrafts] = useState<
    Record<string, string>
  >({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setReport({ status: 'loading' });
    const result = await getSprintAnalysis(sprintId);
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

  const resetCapacity = useCallback(
    async (accountId: string) => {
      setSaveError(null);
      setSavingKey(accountId);
      try {
        const settings: AppSettings = await getSettings();
        const next = removeCapacityOverride(settings, sprintId, accountId);
        await setSettings(next);
        await load();
      } catch (err) {
        setSaveError(
          `Gagal menghapus kapasitas manual: ${err instanceof Error ? err.message : String(err)}`,
        );
      } finally {
        setSavingKey(null);
      }
    },
    [sprintId, load],
  );

  if (report.status === 'loading') {
    return (
      <section className="card">
        <h2>Analisis Beban Kerja</h2>
        <p className="muted">Menghitung workload sprint…</p>
      </section>
    );
  }
  if (report.status === 'error') {
    return (
      <section className="card">
        <h2>Analisis Beban Kerja</h2>
        <ErrorBanner error={report.error} />
      </section>
    );
  }

  const data = report.data;
  const unit = ESTIMATION_UNIT_LABEL[data.estimationMode];

  return (
    <section className="card">
      <h2>Analisis Beban Kerja</h2>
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
        {' · '}Ambang watch ≥{data.thresholdsUsed.watchPercent}% ·
        overloaded ≥{data.thresholdsUsed.overloadPercent}%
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
                <th>Klasifikasi</th>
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
                          {m.capacityConfigured && (
                            <button
                              className="btn-secondary btn-reset"
                              disabled={savingKey === m.accountId}
                              title="Hapus kapasitas manual — kembali ke kapasitas saran"
                              onClick={() => void resetCapacity(m.accountId)}
                            >
                              Reset ke Kapasitas Saran
                            </button>
                          )}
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
                  <td>
                    <ClassificationBadge
                      classification={m.classification}
                      suggested={m.classificationIsSuggested}
                    />
                  </td>
                </tr>
              ))}
              {data.members.map((m) =>
                m.evidence.length > 0 ? (
                  <tr key={`${m.accountId}-evidence`} className="evidence-row">
                    <td colSpan={6}>
                      <details>
                        <summary>
                          Evidence — {m.displayName} ({m.evidence.length} issue)
                        </summary>
                        <EvidenceList issues={m.evidence} />
                      </details>
                    </td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        </div>
      )}

      {data.unassignedIssues.length > 0 && (
        <div className="unassigned-section">
          <h3>Issue Belum Ditugaskan ({data.unassignedIssues.length})</h3>
          <p className="muted">
            Issue unfinished dalam sprint ini yang belum memiliki assignee.
          </p>
          <ul className="evidence-list">
            {data.unassignedIssues.map((issue) => (
              <li key={issue.key}>
                <IssueLink issueKey={issue.key} browseUrl={issue.browseUrl} />{' '}
                <span className="muted">
                  {issue.summary}
                  {issue.status ? ` · ${issue.status}` : ''}
                  {issue.priority ? ` · ${issue.priority}` : ''}
                  {` · ${formatEstimate(issue)}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {saveError && (
        <div className="state-banner banner-error" role="alert">
          {saveError}
        </div>
      )}
      <p className="muted">
        Kapasitas disimpan per sprint melalui Forge KVS. Nilai &quot;saran&quot;{' '}
        adalah pembagian merata beban — klasifikasi berdasarkan kapasitas
        saran ditandai &quot;· saran&quot; dan bukan overload terkonfirmasi.
        Analisis bersifat read-only; tidak ada perubahan di Jira.
      </p>
    </section>
  );
}
