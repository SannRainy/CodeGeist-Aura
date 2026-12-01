import { useEffect, useState } from 'react';
import { getAppInfo } from './services/bridge';
import type { AppInfo } from '../../../src/shared/types';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'sprint', label: 'Analisis Sprint' },
  { key: 'unassigned', label: 'Tugas Belum Ditugaskan' },
  { key: 'recommendations', label: 'Rekomendasi' },
  { key: 'report', label: 'Laporan Tim' },
  { key: 'settings', label: 'Pengaturan' },
] as const;

export default function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [backendStatus, setBackendStatus] = useState<'loading' | 'ok' | 'error'>(
    'loading',
  );

  useEffect(() => {
    getAppInfo()
      .then((info) => {
        setAppInfo(info);
        setBackendStatus('ok');
      })
      .catch(() => setBackendStatus('error'));
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-name">Codegeist-Aura</span>
          <span className="brand-tagline">Balance the work. Empower the team.</span>
        </div>
        <nav className="nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              className="nav-item"
              disabled={item.key !== 'dashboard'}
              title={item.key === 'dashboard' ? undefined : 'Segera hadir'}
            >
              {item.label}
              {item.key !== 'dashboard' && <span className="nav-badge">P1</span>}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <h1>Dashboard</h1>
          <div className="topbar-status">
            {backendStatus === 'loading' && <span>Memeriksa koneksi backend…</span>}
            {backendStatus === 'ok' && appInfo && (
              <span className="status-ok">
                Backend resolver terhubung — {appInfo.name} v{appInfo.version}
              </span>
            )}
            {backendStatus === 'error' && (
              <span className="status-error">
                Gagal terhubung ke resolver Forge
              </span>
            )}
          </div>
        </header>

        <section className="content">
          <div className="placeholder-card">
            <h2>Ringkasan Beban Kerja</h2>
            <p>
              Fondasi Forge sudah aktif. Integrasi data Jira (proyek, sprint,
              beban kerja, overload, dan tugas belum ditugaskan) akan
              diimplementasikan pada Stage 3 sesuai{' '}
              <code>docs/ARCHITECTURE.md</code> dan{' '}
              <code>docs/ROADMAP.md</code>.
            </p>
            <p className="muted">
              Tidak ada data Jira yang ditampilkan pada tahap ini — aplikasi
              belum mengambil data dari Jira.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
