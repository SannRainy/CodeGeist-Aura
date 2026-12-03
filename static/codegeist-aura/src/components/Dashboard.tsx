import { useEffect, useState } from 'react';
import { getSprintAnalysis } from '../services/bridge';
import { useSprintContext } from '../sprintContext';
import { classifyServiceError } from '../../../../src/shared/jiraErrors';
import { buildDashboardSummary } from '../../../../src/shared/dashboard';
import { ESTIMATION_UNIT_LABEL } from '../../../../src/shared/workload';
import type { SprintAnalysis } from '../../../../src/shared/analysis';
import type { ServiceError } from '../../../../src/shared/jiraTypes';
import {
  ClassificationBadge,
  formatWorkload,
} from './WorkloadPanel';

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

function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

/**
 * View "Dashboard" (Stage 6b): KPI ringkas + member cards dengan
 * utilization bar. Data berasal dari getSprintAnalysis yang sama dengan
 * Analisis Sprint — agregasi murni via buildDashboardSummary.
 */
export default function Dashboard() {
  const { sprintId, boardLacksSprintSupport } = useSprintContext();
  const [state, setState] = useState<LoadState<SprintAnalysis>>({
    status: 'loading',
  });

  // sprintId → analisis. Flag cancelled mencegah respons request lama
  // menimpa state ketika sprint berubah cepat atau komponen unmount.
  useEffect(() => {
    if (sprintId === null) return;
    let cancelled = false;
    setState({ status: 'loading' });
    getSprintAnalysis(sprintId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setState({ status: 'ok', data: result.data });
      } else {
        setState({ status: 'error', error: result.error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sprintId]);

  if (boardLacksSprintSupport || sprintId === null) {
    return (
      <section className="card">
        <h2>Dashboard</h2>
        <div className="state-banner banner-empty">
          <strong>Belum ada sprint dipilih</strong>
          <p>
            Pilih board bertipe Scrum dan sprint pada bagian Konteks Analisis
            untuk melihat dashboard workload.
          </p>
        </div>
      </section>
    );
  }

  if (state.status === 'loading') {
    return (
      <section className="card">
        <h2>Dashboard</h2>
        <p className="muted">Menghitung analisis sprint…</p>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section className="card">
        <h2>Dashboard</h2>
        <ErrorBanner error={state.error} />
      </section>
    );
  }

  const summary = buildDashboardSummary(state.data);
  const unit = ESTIMATION_UNIT_LABEL[summary.estimationMode];

  // Skala bar: minimal 100% agar referensi 100% selalu terlihat;
  // jika ada utilisasi >100%, skala mengikuti nilai maksimum.
  const maxUtil = summary.members.reduce(
    (max, m) =>
      m.utilizationPercent !== null ? Math.max(max, m.utilizationPercent) : max,
    100,
  );

  return (
    <>
      <section className="card">
        <h2>Dashboard</h2>
        {!summary.complete && (
          <div className="state-banner banner-warning" role="alert">
            <strong>Data tidak lengkap</strong>
            <p>
              Issue sprint terambil parsial
              {summary.stoppedReason ? ` (${summary.stoppedReason})` : ''} —
              angka di bawah adalah data parsial, bukan data lengkap.
            </p>
          </div>
        )}
        <div className="kpi-strip">
          <div className="kpi-card">
            <span className="kpi-value">
              {formatWorkload(summary.kpis.totalWorkload, unit)}
            </span>
            <span className="kpi-label">Total Workload</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value kpi-value-danger">
              {summary.kpis.overloadedCount}
            </span>
            <span className="kpi-label">Anggota Overloaded</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value">{summary.kpis.unassignedCount}</span>
            <span className="kpi-label">Issue Belum Ditugaskan</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value">
              {summary.kpis.averageUtilization === null
                ? 'Tidak tersedia'
                : formatPercent(summary.kpis.averageUtilization)}
            </span>
            <span className="kpi-label">
              Rata-rata Utilisasi
              {summary.kpis.averageUtilizationMemberCount > 0 &&
                ` (${summary.kpis.averageUtilizationMemberCount} anggota)`}
            </span>
          </div>
        </div>
        <p className="muted">
          Mode estimasi: <strong>{summary.estimationMode}</strong>
          {summary.estimationSource === 'auto' ? ' (otomatis)' : ' (dikonfigurasi)'}
          {' · '}
          {summary.memberCount} anggota · sprint #{summary.sprintId}
        </p>
      </section>

      <section className="card">
        <h2>Distribusi Beban Anggota</h2>
        {summary.members.length === 0 ? (
          <div className="state-banner banner-empty">
            <strong>Tidak ada anggota</strong>
            <p>
              Tidak ada issue unfinished yang memiliki assignee dalam sprint
              ini.
            </p>
          </div>
        ) : (
          <div className="member-grid">
            {summary.members.map((m) => (
              <div key={m.accountId} className="member-card">
                <div className="member-card-head">
                  <span className="member-name">{m.displayName}</span>
                  <ClassificationBadge
                    classification={m.classification}
                    suggested={m.classificationIsSuggested}
                  />
                </div>
                <div className="member-stats">
                  <span>
                    {formatWorkload(m.workload, unit)}
                    {m.issueCount > 0 && ` · ${m.issueCount} issue`}
                  </span>
                  <span className="muted">
                    Kapasitas:{' '}
                    {m.capacity === null ? (
                      '—'
                    ) : (
                      <>
                        {m.capacity}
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
                  </span>
                </div>
                <div className="util-bar util-bar-lg">
                  {m.utilizationPercent !== null && (
                    <div
                      className="util-bar-fill"
                      style={{
                        width: `${Math.min(
                          (m.utilizationPercent / maxUtil) * 100,
                          100,
                        )}%`,
                      }}
                    />
                  )}
                  <div
                    className="util-marker"
                    style={{ left: `${(100 / maxUtil) * 100}%` }}
                    title="Ambang 100%"
                  />
                </div>
                <div className="member-util-label">
                  {m.utilizationPercent === null
                    ? 'Utilisasi tidak tersedia'
                    : formatPercent(m.utilizationPercent)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
