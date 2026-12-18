import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../language';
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
import UnassignedIssueList, { formatWorkload, unitLabel } from './UnassignedIssueList';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import type { AppSettings } from '../../../../src/shared/types';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: ServiceError };

export function ErrorBanner({ error }: { error: ServiceError }) {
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

export { formatWorkload };

export function IncompleteData({ reason }: { reason: SprintAnalysis['stoppedReason'] }) {
  const { t } = useLanguage();
  const reasons = {
    'max-pages': t('page limit reached', 'batas halaman tercapai'),
    error: t('request failed', 'permintaan gagal'),
    'empty-next-token': t('missing next page token', 'token halaman berikutnya tidak tersedia'),
  };
  return (
    <div className="state-banner banner-warning" role="alert">
      <strong>{t('Incomplete data', 'Data tidak lengkap')}</strong>
      <p>
        {t('The results below include only some sprint issues', 'Hasil di bawah hanya mencakup sebagian isu sprint')}
        {' '}({reason ? reasons[reason] : t('unknown reason', 'alasan tidak diketahui')}).
      </p>
    </div>
  );
}

export function ClassificationBadge({
  classification,
  suggested,
}: {
  classification: MemberClassification;
  suggested: boolean;
}) {
  const { t } = useLanguage();
  const label = t(CLASSIFICATION_LABEL[classification], {
    'on-track': 'Sesuai rencana',
    watch: 'Perlu perhatian',
    overloaded: 'Kelebihan beban',
    unknown: 'Tidak diketahui',
  }[classification]);
  const title = suggested
    ? `${label} — ${t('based on suggested capacity (not manually confirmed)', 'dihitung dari kapasitas saran (belum dikonfirmasi manual)')}`
    : label;
  return (
    <span
      className={`badge-classification badge-${classification}`}
      title={title}
    >
      {suggested ? `${label} · ${t('suggested', 'saran')}` : label}
    </span>
  );
}

export function EvidenceList({ issues }: { issues: IssueEvidence[] }) {
  const { t } = useLanguage();
  if (issues.length === 0) {
    return <p className="muted">{t('No unfinished issues contribute to this workload.', 'Tidak ada isu yang belum selesai yang berkontribusi pada beban kerja ini.')}</p>;
  }
  return <UnassignedIssueList issues={issues} />;
}

/**
 * Panel analisis beban kerja anggota untuk sprint terpilih (Stage 3+4).
 * Menampilkan workload, kapasitas (configured/suggested), utilisasi,
 * klasifikasi, evidence issue, dan issue belum ditugaskan — plus editor
 * kapasitas yang persist ke Forge KVS.
 */
export default function WorkloadPanel({ sprintId }: { sprintId: number }) {
  const { language, t } = useLanguage();
  const heading = t('Workload Analysis', 'Analisis Beban Kerja');
  const [report, setReport] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });
  const [capacityDrafts, setCapacityDrafts] = useState<
    Record<string, string>
  >({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<
    'invalid' | { action: 'save' | 'reset'; message: string } | null
  >(null);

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
      if (raw === undefined || raw.trim() === '' || !Number.isFinite(value) || value <= 0) {
        setSaveError('invalid');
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
        setSaveError({ action: 'save', message: err instanceof Error ? err.message : String(err) });
      } finally {
        setSavingKey(null);
      }
    },
    [capacityDrafts, sprintId, load],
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
        setSaveError({ action: 'reset', message: err instanceof Error ? err.message : String(err) });
      } finally {
        setSavingKey(null);
      }
    },
    [sprintId, load],
  );

  if (report.status === 'loading') {
    return (
      <section className="card">
        <h2>{heading}</h2>
        <p className="muted">{t('Calculating sprint workload…', 'Menghitung beban kerja sprint…')}</p>
      </section>
    );
  }
  if (report.status === 'error') {
    return (
      <section className="card">
        <h2>{heading}</h2>
        <ErrorBanner error={report.error} />
      </section>
    );
  }

  const data = report.data;
  const unit = ESTIMATION_UNIT_LABEL[data.estimationMode];
  const localizedUnit = unitLabel(unit, language);

  return (
    <section className="card">
      <h2>{heading}</h2>
      {!data.complete && <IncompleteData reason={data.stoppedReason} />}
      <p className="muted">
        {t('Estimation mode', 'Mode estimasi')}: <strong>{localizedUnit}</strong>
        {' '}({data.estimationSource === 'auto' ? t('automatic', 'otomatis') : t('configured', 'dikonfigurasi')})
        {data.storyPointsField &&
          ` — ${t('field', 'kolom')}: ${data.storyPointsField.name} (${data.storyPointsField.id})`}
        {' · '}Total: {formatWorkload(data.totals.workload, unit, language)} ·{' '}
        {data.totals.memberCount} {t(data.totals.memberCount === 1 ? 'member' : 'members', 'anggota')} ·{' '}
        {data.totals.unassignedCount} {t(data.totals.unassignedCount === 1 ? 'unassigned issue' : 'unassigned issues', 'isu belum ditugaskan')}
        {' · '}{t('Thresholds: watch', 'Ambang: perlu perhatian')} ≥{data.thresholdsUsed.watchPercent}% ·{' '}
        {t('overloaded', 'kelebihan beban')} ≥{data.thresholdsUsed.overloadPercent}%
      </p>

      {data.members.length === 0 ? (
        <div className="state-banner banner-empty">
          <strong>{t('No members', 'Tidak ada anggota')}</strong>
          <p>
            {t('No unfinished issues are assigned in this sprint.', 'Tidak ada isu yang belum selesai dengan penanggung jawab dalam sprint ini.')}
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Member', 'Anggota')}</th>
                <th>{t('Issues', 'Isu')}</th>
                <th>{t('Workload', 'Beban Kerja')}</th>
                <th>{t('Capacity', 'Kapasitas')}</th>
                <th>{t('Utilization', 'Utilisasi')}</th>
                <th>{t('Classification', 'Klasifikasi')}</th>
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
                        title={`${t('Issues without estimates in the current mode', 'Isu tanpa estimasi pada mode aktif')}: ${m.issuesMissingEstimate}`}
                      >
                        {' '}
                        ({m.issuesMissingEstimate} {t('without estimates', 'tanpa estimasi')})
                      </span>
                    )}
                  </td>
                  <td>{m.issueCount}</td>
                  <td>{formatWorkload(m.workload, unit, language)}</td>
                  <td>
                    {m.capacity === null ? (
                      '—'
                    ) : (
                      <>
                        {m.capacity}{' '}
                        {m.capacityIsSuggested && !m.capacityConfigured && (
                          <span className="badge-suggested">{t('suggested', 'saran')}</span>
                        )}
                        {m.capacityConfigured && m.capacityIsSuggested && (
                          <span className="badge-suggested">{t('saved', 'tersimpan')}</span>
                        )}
                        {!m.capacityIsSuggested && (
                          <span className="badge-configured">manual</span>
                        )}
                        <div className="capacity-editor">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder={t('capacity', 'kapasitas')}
                            aria-label={`${t('Capacity for', 'Kapasitas untuk')} ${m.displayName} (${localizedUnit})`}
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
                            {savingKey === m.accountId ? '…' : t('Save', 'Simpan')}
                          </button>
                          {m.capacityConfigured && (
                            <button
                              className="btn-secondary btn-reset"
                              disabled={savingKey === m.accountId}
                              title={t('Remove manual capacity and restore suggested capacity', 'Hapus kapasitas manual dan kembali ke kapasitas saran')}
                              onClick={() => void resetCapacity(m.accountId)}
                            >
                              {t('Reset to Suggested Capacity', 'Kembali ke Kapasitas Saran')}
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
                          {t('Evidence', 'Bukti')} — {m.displayName} ({m.evidence.length} {t(m.evidence.length === 1 ? 'issue' : 'issues', 'isu')})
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
          <h3>{t('Unassigned Issues', 'Isu Belum Ditugaskan')} ({data.unassignedIssues.length})</h3>
          <p className="muted">
            {t('Unfinished sprint issues with no assignee.', 'Isu yang belum selesai dalam sprint ini dan belum memiliki penanggung jawab.')}
          </p>
          <UnassignedIssueList issues={data.unassignedIssues} />
        </div>
      )}

      {saveError && (
        <div className="state-banner banner-error" role="alert">
          {saveError === 'invalid'
            ? t(`Member capacity must be a positive number (unit: ${localizedUnit}).`,
                `Kapasitas anggota harus berupa angka positif (satuan: ${localizedUnit}).`)
            : `${saveError.action === 'save'
                ? t('Failed to save capacity', 'Gagal menyimpan kapasitas')
                : t('Failed to remove manual capacity', 'Gagal menghapus kapasitas manual')}: ${saveError.message}`}
        </div>
      )}
      <p className="muted">
        {t(
          'Capacity applies per sprint. Suggested capacity divides the workload equally. Classifications marked “· suggested” use this estimate and do not confirm overload. This analysis is read-only and does not change Jira.',
          'Kapasitas berlaku per sprint. Kapasitas saran membagi beban kerja secara merata. Klasifikasi bertanda “· saran” menggunakan perkiraan ini dan tidak memastikan adanya kelebihan beban. Analisis ini hanya membaca data dan tidak mengubah Jira.',
        )}
      </p>
    </section>
  );
}
