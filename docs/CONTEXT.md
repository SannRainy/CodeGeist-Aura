# Codegeist-Aura — Context & Evidence Log

Dokumen ini mencatat kondisi aktual proyek, lingkungan pengembangan, hasil verifikasi, keterbatasan, dan bukti implementasi.

Perbarui dokumen setelah setiap perubahan atau pengujian yang berdampak pada status proyek. Jangan mencatat hasil yang belum dijalankan atau belum diamati.

Referensi:
- [TASK.md](TASK.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [REQUIREMENTS.md](REQUIREMENTS.md)
- [DECISIONS.md](DECISIONS.md)
- [AGENT.md](../AGENT.md)

Snapshot: 1 Desember 2026

---

## 1. Project Status

| Tahap | Status | Kondisi |
|---|---|---|
| 0. Environment & Platform Readiness | PASS — sebagian | Forge CLI, autentikasi, registrasi aplikasi, Git, lint, dan situs Jira development telah digunakan. Data uji belum didokumentasikan. |
| 1. Application Foundation & Scaffold | PASS — sebagian besar | Frontend, resolver, build, deployment development, instalasi, dan pemuatan halaman Jira berhasil. KVS runtime belum diverifikasi. |
| 2. Jira API Integration | NOT IMPLEMENTED | Pengambilan proyek, sprint, dan issue Jira belum diimplementasikan. |
| 3. Capacity & Workload Calculation | PARTIAL | Fungsi perhitungan dasar tersedia dan unit test lulus. Integrasi data Jira dan kapasitas belum selesai. |
| 4. Overload & Unassigned Detection | NOT IMPLEMENTED | Deteksi berdasarkan data Jira belum tersedia. |
| 5. Recommendations | NOT IMPLEMENTED | Algoritma rekomendasi redistribusi belum tersedia. |
| 6. Dashboard, Settings & Reports | PARTIAL | Halaman dashboard scaffold sudah tampil di Jira. Fitur workload dan laporan belum tersedia. |
| 7. Validation, Testing & Compliance | PARTIAL | Pengujian lokal dan Forge lint telah lulus. Pengujian fungsional terhadap data Jira belum dilakukan. |
| 8. Deployment, Demo & Submission | NOT STARTED | Deployment development selesai. Deployment production dan deliverable submission belum diverifikasi. |

### Current Product State

Codegeist-Aura telah memiliki fondasi aplikasi Forge Custom UI yang dapat diinstal dan dibuka melalui Jira Cloud.

Implementasi yang telah tersedia:
- Modul Jira global page.
- Frontend React dan TypeScript.
- Backend resolver Forge.
- Koneksi frontend ke resolver.
- Handler informasi aplikasi dan pengaturan.
- Lapisan penyimpanan settings menggunakan Forge KVS.
- Dashboard awal sebagai scaffold.

Implementasi yang belum tersedia:
- Pengambilan proyek, sprint, dan issue dari Jira.
- Perhitungan workload dari issue Jira.
- Pengelolaan kapasitas anggota yang telah diverifikasi runtime.
- Deteksi overload dan unassigned work.
- Rekomendasi redistribusi.
- Laporan tim berdasarkan data Jira.

Dashboard yang tampil di Jira belum boleh dianggap sebagai dashboard workload yang berfungsi penuh.

---

## 2. Verified Command Results

| Pemeriksaan | Hasil | Catatan |
|---|---|---|
| `forge --version` | PASS — `16.0.0` | Forge CLI tersedia. |
| `node --version` | PASS — `v26.14.0` | Berjalan melalui PATH lokal nvm. Forge CLI memberikan peringatan dukungan versi. |
| `npm --version` | PASS — `11.21.3` | Menggunakan Node.js 26. |
| `git log --oneline` | PASS | Commit awal `5340618 Initialize Aura Forge application`. |
| `git remote -v` | PASS | Remote GitHub `SannRainy/CodeGeist-Aura` terkonfigurasi. |
| `npm run typecheck` | PASS | TypeScript selesai tanpa error. |
| `npm test` | PASS — 8/8 | Seluruh unit test yang tersedia lulus. |
| `npm run lint` | PASS | ESLint selesai tanpa error. |
| `npm run build` | PASS | Vite menghasilkan build Custom UI. |
| `forge lint` | PASS | Output: `No issues found`. |
| `forge deploy -e development` | PASS | Deployment development berhasil. |
| `forge install` | PASS | Aplikasi berhasil diinstal pada situs Jira development. |
| `forge tunnel` | PASS | Fungsi berhasil dibundel dan tunnel berjalan. |
| Jira global page | PASS — scaffold | Halaman aplikasi berhasil dimuat di Jira. |
| Jira workload retrieval | NOT VERIFIED | Belum ada implementasi pengambilan data Jira. |
| KVS runtime read/write | NOT VERIFIED | Kode storage tersedia, tetapi pengujian runtime belum dicatat. |

### Interpretation

- PASS pada build berarti frontend dapat dikompilasi, bukan berarti fitur aplikasi telah selesai.
- PASS pada Forge lint berarti konfigurasi dan kode lolos pemeriksaan linter Forge.
- PASS pada deployment berarti aplikasi berhasil dikirim ke environment development.
- PASS pada instalasi berarti aplikasi berhasil dipasang pada situs Jira.
- PASS pada pemuatan halaman berarti modul global page dapat dibuka di Jira.
- Belum ada klaim bahwa workload telah dihitung dari issue Jira nyata.

---

## 3. Application Environment

| Komponen | Versi / Konfigurasi |
|---|---|
| Operating System | Windows |
| Shell | PowerShell dan Git Bash |
| Project Directory | `C:\Users\satya\OneDrive\Desktop\CodeGeist-Aura` |
| Node.js aktif | `v26.14.0` |
| npm aktif | `11.21.3` |
| Forge CLI | `16.0.0` |
| Git | `2.52.0` |
| Forge runtime | `nodejs22.x` |
| Frontend | React 18.3.x, TypeScript 5.9.3, Vite 6.4.6 |
| Frontend bridge | `@forge/bridge` 7.4.0 |
| Backend API | `@forge/api` 8.5.1 |
| Backend resolver | `@forge/resolver` 2.0.2 |
| Storage | `@forge/kvs` 2.1.3 |
| Test runner | Vitest 3.2.7 |

### Node.js Compatibility

Node.js aktif yang digunakan untuk menjalankan Forge CLI adalah `v26.14.0`.

Forge CLI memberikan peringatan bahwa versi yang didukung adalah Node.js 22.x atau 24.x. Keberhasilan penggunaan Node.js 26 tidak boleh dianggap sebagai dukungan resmi.

Node.js global sebelumnya adalah `v25.2.1`.

Lokasi Node.js 26 yang digunakan melalui PATH sesi:

`C:\Users\satya\.config\herd\bin\nvm\v26.14.0`

Runtime aplikasi Forge pada `manifest.yml` menggunakan `nodejs22.x`. Versi Node.js lokal untuk CLI dan runtime aplikasi Forge merupakan dua konfigurasi yang berbeda.

---

## 4. Application Configuration

### Forge Application

| Item | Nilai |
|---|---|
| Application | Codegeist-Aura |
| App ID | `ari:cloud:ecosystem::app/cc5b2678-e6b4-4031-b6b3-87cd709baa3c` |
| Jira development site | `codegeist-aura.atlassian.net` |
| Module | `jira:globalPage` |
| Runtime | `nodejs22.x` |
| Frontend resource | `static/codegeist-aura/build` |
| Resolver function | `resolver` |

### Declared Permissions

Scope yang tercatat di manifest:

- `read:jira-work`
- `read:jira-user`
- `read:jql:jira`
- `read:issue-details:jira`
- `read:sprint:jira-software`
- `read:board-scope:jira-software`
- `read:project:jira`

Scope tersebut harus ditinjau kembali ketika integrasi Jira mulai diimplementasikan. Pertahankan prinsip least privilege dan jangan menambahkan permission tanpa kebutuhan implementasi yang jelas.

---

## 5. Repository Structure

| Path | Tanggung Jawab |
|---|---|
| `manifest.yml` | Konfigurasi aplikasi dan modul Forge. |
| `src/index.ts` | Entry point resolver. |
| `src/shared/types.ts` | Tipe data bersama. |
| `src/shared/calculations.ts` | Fungsi perhitungan workload. |
| `src/storage/settingsStore.ts` | Akses penyimpanan settings. |
| `static/codegeist-aura/` | Source frontend Custom UI. |
| `static/codegeist-aura/build/` | Hasil build frontend. |
| `tests/` | Unit test. |
| `docs/` | Dokumentasi teknis dan implementasi. |
| `AGENT.md` | Instruksi kerja agent dan aturan repository. |

File atau modul yang belum diimplementasikan tidak boleh dianggap tersedia hanya karena tercantum dalam TASK.md.

---

## 6. Reproduction Commands

Jalankan perintah berikut dari root repository.

### Activate Node.js PATH

PowerShell:

`$env:PATH = "C:\Users\satya\.config\herd\bin\nvm\v26.14.0;$env:PATH"`

Git Bash:

`export PATH="/c/Users/satya/.config/herd/bin/nvm/v26.14.0:$PATH"`

### Local Validation

Perintah validasi lokal:

- `npm run typecheck`
- `npm test`
- `npm run lint`
- `npm run build`

### Forge Validation

`forge lint`

### Development Deployment

- `forge deploy -e development`
- `forge install`

### Development Tunnel

`forge tunnel`

Tunnel digunakan untuk pengembangan dan pengamatan request runtime. Tunnel bukan pengganti deployment.

---

## 7. Known Limitations

### 7.1 Jira Data Integration

Pengambilan proyek, sprint, issue, dan anggota tim belum diimplementasikan. Karena itu, belum ada hasil workload yang bersumber dari Jira.

### 7.2 Workload Calculation

Fungsi perhitungan dasar telah tersedia dan memiliki unit test. Namun, alur pengambilan estimasi dari issue Jira, pemilihan mode estimasi, dan agregasi workload belum selesai.

### 7.3 Capacity Storage

Lapisan kode Forge KVS tersedia untuk settings. Perilaku penyimpanan dan pembacaan data saat aplikasi berjalan di Jira masih perlu diuji.

### 7.4 Dashboard

Dashboard saat ini merupakan scaffold awal. Komponen visual yang telah tampil tidak membuktikan bahwa filter proyek, filter sprint, KPI workload, grafik, atau rekomendasi telah berfungsi.

### 7.5 Dependency Audit

Pernah ditemukan laporan kerentanan pada dependency development dan frontend melalui pemeriksaan audit npm.

Temuan tersebut perlu diperiksa ulang menggunakan lockfile dan dependency tree terkini sebelum menentukan tindakan perbaikan. Jangan menjalankan pembaruan dependency besar tanpa memeriksa potensi breaking change.

### 7.6 Node.js Version

Forge CLI memberikan peringatan terkait penggunaan Node.js 26. Penggunaan Node.js 22 atau 24 perlu dipertimbangkan untuk menyelaraskan lingkungan dengan versi yang didukung CLI.

---

## 8. Pending Verification

| Item | Status | Bukti yang Diperlukan |
|---|---|---|
| Data uji Jira | PENDING | Proyek, sprint, issue, dan anggota yang dapat diakses. |
| Resolver `getAppInfo` | PARTIAL | Bukti respons runtime dari Jira. |
| Resolver `getSettings` | PENDING | Hasil pembacaan settings dari aplikasi Jira. |
| Resolver `setSettings` | PENDING | Hasil penyimpanan dan pembacaan ulang settings. |
| Forge KVS | PENDING | Pengujian read/write pada runtime. |
| Jira project retrieval | NOT IMPLEMENTED | Implementasi dan respons Jira. |
| Sprint retrieval | NOT IMPLEMENTED | Implementasi dan respons Jira. |
| Issue retrieval | NOT IMPLEMENTED | Implementasi, paginasi, dan respons Jira. |
| Workload report | NOT IMPLEMENTED | Hasil perhitungan dari sprint uji. |
| Overload detection | NOT IMPLEMENTED | Hasil deteksi dan issue evidence. |
| Unassigned detection | NOT IMPLEMENTED | Daftar issue tanpa assignee. |
| Recommendations | NOT IMPLEMENTED | Unit test dan contoh output. |
| Production deployment | NOT STARTED | Hasil `forge deploy -e production`. |

---

## 9. Evidence Update Procedure

Setiap pembaruan status harus mencantumkan:

1. Tanggal pengujian.
2. Lingkungan yang digunakan.
3. Perintah atau tindakan yang dilakukan.
4. Hasil aktual.
5. Status PASS, FAIL, PARTIAL, atau NOT VERIFIED.
6. Referensi file, output, atau screenshot jika tersedia.

Format catatan baru:

| Tanggal | Komponen | Pemeriksaan | Hasil | Bukti |
|---|---|---|---|---|
| YYYY-MM-DD | Nama komponen | Perintah atau skenario | PASS/FAIL/PARTIAL | Output atau referensi artefak |

Jangan mengganti hasil pengujian lama tanpa menyimpan konteks perubahan. Jika suatu fitur berubah dari belum terverifikasi menjadi terverifikasi, catat bukti pengujian barunya.

---

## 10. Related Documents

- [README.md](../README.md)
- [TASK.md](TASK.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [REQUIREMENTS.md](REQUIREMENTS.md)
- [SPECIFICATION.md](SPECIFICATION.md)
- [SETUP.md](SETUP.md)
- [DECISIONS.md](DECISIONS.md)
- [COMPLIANCE.md](COMPLIANCE.md)
- [TEAM.md](TEAM.md)
- [AGENT.md](../AGENT.md)
