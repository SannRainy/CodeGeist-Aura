# Codegeist-Aura — Context & Evidence Log

Dokumen ini mencatat kondisi aktual proyek, lingkungan pengembangan, hasil verifikasi, keterbatasan, dan bukti implementasi.

Perbarui dokumen setelah setiap perubahan atau pengujian yang berdampak pada status proyek. Jangan mencatat hasil yang belum dijalankan atau belum diamati.

Referensi:
- [TASK.md](TASK.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [REQUIREMENTS.md](REQUIREMENTS.md)
- [DECISIONS.md](DECISIONS.md)
- [AGENT.md](../AGENT.md)

Snapshot: 3 Desember 2026

---

## 1. Project Status

| Tahap | Status | Kondisi |
|---|---|---|
| 0. Environment & Platform Readiness | PASS — sebagian | Forge CLI, autentikasi, registrasi aplikasi, Git, lint, dan situs Jira development telah digunakan. Data uji belum didokumentasikan. |
| 1. Application Foundation & Scaffold | PASS — sebagian besar | Frontend, resolver, build, deployment development, instalasi, dan pemuatan halaman Jira berhasil. KVS runtime belum diverifikasi. |
| 2. Jira API Integration | VERIFIED — live | Service, mapper, paginasi, resolver, dan bridge selesai; data Jira nyata (proyek KAN, board, sprint, issue) telah digunakan pada verifikasi live Stage 3–6. |
| 3. Capacity & Workload Calculation | VERIFIED — live | `buildWorkloadReport` + `workloadService` + resolver `getSprintWorkload` + `WorkloadPanel`; dideploy sebagai v3.0.0 dengan scope `storage:app` dan diverifikasi live oleh pemilik proyek (2 Des). |
| 4. Overload & Unassigned Detection | VERIFIED — live | `buildSprintAnalysis` + resolver `getSprintAnalysis` + `WorkloadPanel`; diverifikasi owner bersama verifikasi live Stage 5d (deploy v3.8.0, 3 Des). |
| 5. Recommendations | VERIFIED — live | `buildRecommendations` + `getSprintRecommendations` + `RecommendationsPanel`; 37 unit test + 7 test service; contoh live: KAN-4 → Sannrainy, utilisasi penerima 33,3% → 66,7% (deploy v3.8.0, disetujui owner, 3 Des). |
| 6. Dashboard, Settings & Reports | IMPLEMENTED — deployed v3.12.0 | App shell view-switcher + `SprintContext` global (6a, VERIFIED live v3.9.0); Dashboard KPI + member cards (6b); Settings kapasitas/estimasi/threshold (6c); Team Report deterministik + Copy Summary (6d). Deploy v3.9.0–v3.12.0 oleh owner; persetujuan owner diterima. Screenshot per layar belum dicatat. |
| 7. Validation, Testing & Compliance | IMPLEMENTED — verified lokal | 7a error-mapping murni + no-retry; 7b `sanitizeAppSettings` validasi server-side sebelum KVS write; 7c edge/scale/storage tests; 7d security & permission audit (2 scope tidak terpakai, temuan Low/Info terdokumentasi); 7e dokumentasi. 299/299 test PASS; typecheck/lint/build/forge lint PASS. Tanpa perubahan perilaku UI atau Jira mutation; tanpa deploy Stage 7. Live respons 403/404/429 ke Jira nyata tidak dapat dipaksakan — NOT VERIFIED live. |
| 8. Deployment, Demo & Submission | PARTIAL | Demo lokal dan panduan tersedia. Video, deployment production dan submission belum diverifikasi. |

### Current Product State

Codegeist-Aura telah memiliki fondasi aplikasi Forge Custom UI yang dapat diinstal dan dibuka melalui Jira Cloud.

Implementasi yang telah tersedia:
- Modul Jira global page.
- Frontend React dan TypeScript.
- Backend resolver Forge.
- Koneksi frontend ke resolver.
- Handler informasi aplikasi dan pengaturan.
- Lapisan penyimpanan settings menggunakan Forge KVS.
- Dashboard analitik (`Dashboard.tsx` + `buildDashboardSummary` di `src/shared/dashboard.ts`) — diimplementasikan pada Stage 6b.

Implementasi yang belum tersedia:
- Screenshot bukti visual tiap layar Stage 6 (belum diambil).
- Verifikasi live per layar untuk Stage 6b–6d dan respons error Jira 403/404/429 yang nyata (tidak dapat dipaksakan; unit/contract coverage tersedia).

Implementasi Stage 2 yang telah tersedia (2 Des):
- `src/services/jiraService.ts` — getProjects, getBoards, getSprints, getSprintIssues, getStoryPointsField.
- `src/services/jiraClient.ts` — klien `api.asUser().requestJira()` dengan `JiraApiError` (klasifikasi 401/403/404/429).
- `src/shared/jiraMapping.ts` — mapper murni response Jira → tipe internal + deteksi field Story Points + parse estimasi waktu.
- `src/shared/jiraTypes.ts` — tipe Jira bersama frontend/backend.
- `src/shared/pagination.ts` — paginasi `startAt`/`isLast` dan `nextPageToken` dengan batasi 50 halaman dan penanda data parsial.
- `src/storage/fieldCache.ts` — cache deteksi field Story Points di KVS (TTL 24 jam).
- Resolver baru di `src/index.ts`: `getBootstrap`, `getBoards`, `getSprints`, `getSprintIssues`, `getStoryPointsField`.
- Wrapper frontend `bridge.ts` untuk kelima resolver tersebut.
- `static/codegeist-aura/src/components/JiraExplorer.tsx` — UI integrasi Jira: cascading project→board→sprint→issue, tabel issue, dan status loading/empty/error/permission. Menggantikan placeholder statis.
- `src/shared/jiraErrors.ts` — klasifikasi `ServiceError` → kategori UI (permission/not-found/rate-limited/network/api), pure function.
- `tests/jiraErrors.test.ts` — 7 unit test untuk klasifikasi error.
- Tahap 3 (2 Des): `src/shared/workload.ts` (`buildWorkloadReport`, `isIssueEligible`, tipe `WorkloadReport`/`MemberWorkload`), `src/services/workloadService.ts` (`getSprintWorkload` + override `storyPointsFieldId`), resolver `getSprintWorkload`, `SprintIssuesOptions` di `jiraService`, komponen `WorkloadPanel.tsx` (tabel member + editor kapasitas → KVS), `tests/workload.test.ts` (18), `tests/workloadService.test.ts` (5).
- Tahap 4 (2 Des): `src/shared/analysis.ts` (`buildSprintAnalysis`, `classifyMember`, `sanitizeThresholds`, tipe `SprintAnalysis`/`MemberAnalysis`/`IssueEvidence` — pure), `MemberWorkload.issues` + `utilizationExact` (record issue untuk evidence; utilisasi presisi penuh untuk klasifikasi), `browseUrl` pada `JiraIssueRecord` via `browseUrlFromSelf` di `jiraMapping.ts` (validasi https + host `*.atlassian.net` atau gateway `api.atlassian.com/ex/jira/{cloudId}` dengan `siteUrl` tepercaya + tanpa kredensial/port + path issue + id cocok), `getSprintAnalysis` di `workloadService.ts` (fetch issue dipakai bersama dengan `getSprintWorkload` — tidak ada fetch ganda), resolver `getSprintAnalysis`, `bridge.ts` wrapper (mengirim `siteUrl` dari `view.getContext()`), `WorkloadPanel.tsx` (badge klasifikasi + evidence `<details>` + section unassigned), `IssueLink.tsx` (tautan issue shared: tabel Issue Sprint + evidence + unassigned), `tests/analysis.test.ts` (55).
- Tahap 5 (3 Des): `src/shared/recommendations.ts` (`buildRecommendations` + tipe `RecommendationReport`/`RedistributionRecommendation`/`SkippedReason` — pure, deterministik, hardening nilai non-finite), `getSprintRecommendations` di `workloadService.ts` (reuse `fetchSprintIssuesData` — satu fetch issue per request), resolver `getSprintRecommendations` (payload opsional `maxRecommendations`), `bridge.ts` wrapper, `RecommendationsPanel.tsx` (daftar rekomendasi + banner `partialData` + skipped + disclaimer advisory) di bawah `WorkloadPanel`, `tests/recommendations.test.ts` (37) + 7 test service baru.
- Tahap 6 (3 Des): app shell view-switcher state tanpa URL routing + `SprintContext` global (`sprintContext.ts`, `ContextSelector.tsx`, `sprintSelection.ts`); view Dashboard (`Dashboard.tsx` + `src/shared/dashboard.ts` — KPI + member cards + CSS utilization bars dengan marker 100%); view Tugas Belum Ditugaskan (`UnassignedPanel.tsx` + `UnassignedIssueList.tsx`); view Rekomendasi; view Pengaturan (`SettingsPanel.tsx` — mode estimasi per `projectId`, threshold, kapasitas per sprint via helper `settingsOps.ts` baru: `setCapacityOverride`/`setEstimationMode`/`setThresholds`/`isValidCapacityValue`); view Laporan Tim (`TeamReport.tsx` + `src/shared/reportText.ts` — generator plain-text deterministik, `generatedAt` eksplisit, Copy Summary + fallback clipboard/manual); `PlaceholderView` untuk view belum diimplementasikan (sudah tidak dipakai pada 3 Des — semua view Stage 6 aktif). Test baru: `sprintSelection.test.ts` (4), `dashboard.test.ts` (10), `reportText.test.ts` (13), `settingsOps.test.ts` (+12 → 18).
- Tahap 7 (3 Des): hardening & validasi — `classifyJiraStatus` pure di `jiraErrors.ts` (7a); `sanitizeAppSettings` validasi server-side sebelum KVS write + `loadSettings` sanitasi data tersimpan (7b); `tests/edgeCases.test.ts` + `tests/settingsStore.test.ts` + test recommendations edge → 299/299 (7c); audit keamanan read-only — `api.asUser()` tunggal, nol mutasi/egress/secret, 2 scope tidak terpakai, temuan Low/Info (7d); sinkronisasi dokumentasi + ADR-014 (7e). Tanpa perubahan perilaku UI, tanpa Jira mutation, tanpa deploy.

Dashboard kini terhubung ke data `SprintAnalysis` melalui `getSprintAnalysis`; laporan tim tersedia sebagai plain text yang dapat disalin.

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
| `npm test` | PASS — 299/299 | 16 test files: 8 calculations + 8 pagination + 17 jiraErrors + 20 jiraMapping + 33 jiraService + 6 boardCapabilities + 18 workload + 13 workloadService + 61 analysis + 29 settingsOps + 41 recommendations + 4 sprintSelection + 10 dashboard + 13 reportText + 10 edgeCases + 8 settingsStore (3 Des, Stage 7e). |
| `npm run lint` | PASS | ESLint selesai tanpa error. |
| `npm run build` | PASS | Vite menghasilkan build Custom UI; frontend bundle `index-DAS3PvDs.js` 262.98 kB (3 Des, Stage 6d + koreksi kosmetik). |
| `forge lint` | PASS | Output: `No issues found` — log terminal dikonfirmasi owner, 3 Des. |
| `forge deploy -e development` | PASS — versi 3.0.0 | Deploy dengan `--approve MAJOR_VERSION_RULE` (wajib untuk perubahan scope) berhasil, 2 Des. |
| `forge deploy -e development` | PASS — versi 3.8.0 | Deploy development Stage 5 berhasil dengan `--approve MAJOR_VERSION_RULE`, 3 Des — dikonfirmasi owner. |
| `forge deploy -e development` | PASS — versi 3.9.0 / 3.10.0 / 3.11.0 / 3.12.0 | Deploy development Stage 6a–6d oleh owner (log terminal), 3 Des; v3.12.0 memuat seluruh Stage 6 + koreksi audit. |
| `forge install --upgrade` | PASS | Upgrade instalasi menambahkan scope `storage:app` di `codegeist-aura.atlassian.net`, 2 Des. |
| `forge install` | PASS | Aplikasi berhasil diinstal pada situs Jira development. |
| `forge tunnel` | PASS | Fungsi berhasil dibundel dan tunnel berjalan. |
| Jira global page | PASS — scaffold | Halaman aplikasi berhasil dimuat di Jira. |
| Jira data retrieval (frontend) | PARTIAL | Live v2.4.0+: proyek `KAN` dan board `KAN board (simple)` termuat; `getSprints` gagal `Jira API 400: The board does not support sprints` — board `simple` memang tidak support sprint. Sudah ditangani: `supportsSprintAnalysis` mencegah pemanggilan `getSprints` untuk non-scrum + state informatif di UI; menunggu redeploy. |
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
- `storage:app` — Forge KVS (settingsStore, fieldCache). **Ditambahkan 2 Des** setelah error live "Request principal is not authorized to use storage resource"; tanpa scope ini seluruh operasi KVS ditolak runtime.

Scope tersebut harus ditinjau kembali ketika integrasi Jira mulai diimplementasikan. Pertahankan prinsip least privilege dan jangan menambahkan permission tanpa kebutuhan implementasi yang jelas.

---

## 5. Repository Structure

| Path | Tanggung Jawab |
|---|---|
| `manifest.yml` | Konfigurasi aplikasi dan modul Forge. |
| `src/index.ts` | Entry point resolver. |
| `src/shared/types.ts` | Tipe data bersama. |
| `src/shared/calculations.ts` | Fungsi perhitungan workload. |
| `src/shared/jiraTypes.ts` | Tipe data Jira bersama (project, board, sprint, issue, ServiceResult). |
| `src/shared/jiraMapping.ts` | Mapper murni response Jira → tipe internal. |
| `src/shared/pagination.ts` | Helper paginasi startAt/token untuk Jira Cloud. |
| `src/shared/jiraErrors.ts` | Klasifikasi ServiceError → kategori UI (permission/not-found/rate-limited/dll). |
| `src/shared/workload.ts` | `buildWorkloadReport` + tipe `WorkloadReport`/`MemberWorkload` (Stage 3, pure). |
| `src/shared/analysis.ts` | `buildSprintAnalysis` + `classifyMember` + `sanitizeThresholds` + tipe `SprintAnalysis`/`MemberAnalysis`/`IssueEvidence` (Stage 4, pure). |
| `src/shared/settingsOps.ts` | `removeCapacityOverride` — hapus override kapasitas manual per sprint/anggota (immutable, pure). |
| `src/shared/recommendations.ts` | `buildRecommendations` + tipe `RecommendationReport`/`RedistributionRecommendation`/`SkippedReason` (Stage 5, pure, deterministik). |
| `src/shared/safePath.ts` | Validasi parameter path route Jira (tolak `/ \ ? # ..` dan varian encoding). |
| `src/shared/boardCapabilities.ts` | `supportsSprintAnalysis` — hanya board `scrum` yang didukung alur sprint (board `simple`/`kanban` tidak, terverifikasi live). |
| `src/services/jiraClient.ts` | Klien `api.asUser().requestJira()` + `JiraApiError`. |
| `src/services/jiraService.ts` | Service akuisisi data Jira (projects, boards, sprints, issues, fields). |
| `src/storage/settingsStore.ts` | Akses penyimpanan settings. |
| `src/storage/fieldCache.ts` | Cache deteksi field Story Points di KVS (TTL 24 jam). |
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

Service, mapper, paginasi, resolver, wrapper frontend, dan komponen UI `JiraExplorer` telah diimplementasikan dan teruji via mock/unit test (57 test). Gap yang ditemukan dan diperbaiki: `App.tsx` sebelumnya hanya memanggil `getAppInfo` — resolver Stage 2 tidak pernah dipanggil dari frontend, sehingga dashboard menampilkan placeholder statis meskipun backend sudah ada. Setelah perbaikan, frontend memanggil `getBootstrap` saat mount dan merambat ke board/sprint/issue sesuai pilihan pengguna. **Namun, belum ada satu pun respons Jira Cloud nyata yang berhasil** — uji live v2.2.0 menghasilkan error Forge "Disallowing path manipulation attempt". Penyebab sudah diidentifikasi dan diperbaiki: `jiraClient.get(path: string)` meneruskan string path mentah ke `route`${path}``, sehingga seluruh path+query (yang mengandung `/`, `?`, `&`) dianggap satu parameter path dan ditolak Forge. Perbaikan: `JiraClient.get()` kini menerima `Route` yang dibangun di call site via tagged template `route` dengan struktur tetap; `boardId`/`sprintId` divalidasi `assertSafePathParam` sebelum interpolasi; query param di-encode otomatis oleh Forge. Diverifikasi via 8 regression test. Uji live v2.3.0 kemudian menunjukkan `getBootstrap` **berhasil** (proyek KAN tampil) tetapi `getBoards` gagal `Jira API 400: ... key 'undefined'` — penyebab kedua: `bridge.ts` membungkus argumen `invoke()` dengan `{ payload: {...} }`, padahal signature `invoke(key, payload)` langsung menjadikan argumen kedua sebagai `req.payload`; sehingga `req.payload.projectKeyOrId` = `undefined`. Perbaikan: payload dikirim langsung + validasi input `invalid-input` di `jiraService` (projectKeyOrId non-kosong, boardId/sprintId integer positif) — diverifikasi 4 regression test, **menunggu redeploy**. Varian paginasi endpoint issue sprint (`startAt` vs `nextPageToken`) belum diketahui varian mana yang dipakai situs dev; kode menangani keduanya secara otomatis. Temuan live terbaru: board `simple` tidak mendukung sprint (error Jira 400) — ditangani via `supportsSprintAnalysis` di frontend; jalur issue untuk board non-scrum belum diimplementasikan (di luar cakupan Stage 2).

### 7.2 Workload Calculation

`buildWorkloadReport` (pure) dan `getSprintWorkload` (service) telah diimplementasikan: resolusi mode estimasi per proyek (config → auto points→time→count), agregasi per `accountId`, issue done/resolved dikecualikan, unassigned dipisah, kapasitas dari KVS + saran pembagian merata (`capacityIsSuggested`), utilisasi via `calculateUtilizationPercent`. **Terverifikasi live** — panel beban kerja dikonfirmasi owner pada deploy v3.0.0 (2 Des) dan digunakan kembali pada verifikasi Stage 5d (v3.8.0, 3 Des). Keputusan yang perlu dicatat: (a) mode auto hanya memilih points/time jika ada ≥1 nilai — mencegah laporan semua-nol; (b) kapasitas disimpan per `sprintId` sesuai model `AppSettings` yang ada; (c) kompatibilitas satuan kapasitas diasumsikan dari mode estimasi — tidak ada field satuan eksplisit di model kapasitas (ambiguitas terdokumentasi); (d) `isSuggested` tersimpan di KVS tetap dihormati sebagai configured.

### 7.3 Capacity Storage

Lapisan kode Forge KVS tersedia untuk settings. Storage layer kini diuji via mock `@forge/kvs` in-memory (Stage 7c); persistensi runtime live pada layar Settings belum diverifikasi per layar oleh owner.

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
| Data uji Jira | USED | Proyek KAN, sprint, dan issue nyata digunakan pada verifikasi live Stage 3–6 (2–3 Des). |
| Resolver `getAppInfo` | PARTIAL | Bukti respons runtime dari Jira. |
| Resolver `getSettings` | PARTIAL | Dipakai `SettingsPanel` (6c, deployed v3.11.0); verifikasi persistensi live per layar belum dicatat owner. |
| Resolver `setSettings` | PARTIAL | Validasi server-side ditambahkan Stage 7b; verifikasi persistensi live per layar belum dicatat owner. |
| Forge KVS | PARTIAL | `settingsStore`/`fieldCache` diuji via mock in-memory (Stage 7c, `settingsStore.test.ts`); editor kapasitas & field cache dipakai live. |
| Jira project retrieval | VERIFIED — live | `getProjects`/`getBootstrap`; proyek KAN termuat di Jira (2 Des) dan digunakan Stage 3–6. |
| Board retrieval | VERIFIED — live | `getBoards`; board proyek KAN termuat di Jira (2 Des). |
| Sprint retrieval | VERIFIED — live | `getSprints`; sprint board Scrum termuat dan dipakai analisis Stage 3–6. |
| Issue retrieval | VERIFIED — live | `getSprintIssues` dengan paginasi ganda + dedup; issue sprint nyata dianalisis Stage 3–6. |
| Field metadata | VERIFIED — live | `getStoryPointsField` + cache KVS; deteksi field Story Points berfungsi pada data nyata. |
| Sprint workload report | VERIFIED — live | Deploy v3.0.0 + upgrade scope `storage:app` berhasil (2 Des); pemilik proyek mengonfirmasi panel "Beban Kerja Anggota" tampil normal di Jira. |
| Workload report | VERIFIED — live | Dikonfirmasi pemilik proyek bersama verifikasi Stage 3 (2 Des). |
| Sprint analysis (klasifikasi + evidence + unassigned) | VERIFIED — live | Diverifikasi owner bersama verifikasi live Stage 5d, 3 Des (deploy v3.8.0). |
| Overload detection | VERIFIED — live | Diverifikasi owner bersama verifikasi live Stage 5d, 3 Des. |
| Unassigned detection | VERIFIED — live | Diverifikasi owner bersama verifikasi live Stage 5d, 3 Des. |
| Recommendations | VERIFIED — live | `getSprintRecommendations` + `RecommendationsPanel`; contoh output live: KAN-4 → Sannrainy, utilisasi penerima 33,3% → 66,7% (deploy v3.8.0, disetujui owner, 3 Des). |
| App shell & shared context (Stage 6a) | VERIFIED — live | View-switcher + `SprintContext` + `ContextSelector` global; deploy v3.9.0, diverifikasi owner 3 Des. |
| Dashboard (Stage 6b) | IMPLEMENTED — deployed v3.10.0 | KPI + member cards + CSS utilization bars dari `getSprintAnalysis`; 10 test `dashboard.test.ts`; deploy v3.10.0 oleh owner. |
| Capacity Settings (Stage 6c) | IMPLEMENTED — deployed v3.11.0 | Mode estimasi per projectId, threshold, kapasitas per sprint via KVS; 12 test `settingsOps.test.ts` baru; koreksi audit (race guard, refresh pasca-simpan, rebuild drafts); deploy v3.11.0 oleh owner. |
| Team Report (Stage 6d) | IMPLEMENTED — deployed v3.12.0 | `buildReportText` deterministik + Copy Summary + fallback; 13 test `reportText.test.ts`; koreksi kosmetik reset copyState; deploy v3.12.0 oleh owner; persetujuan owner diterima. |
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
| 2 Des 2026 | Stage 4 — Sprint Analysis | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` | PASS — 146/146 test (47 test `analysis.test.ts`, termasuk regresi audit presisi utilisasi & validasi host browseUrl), build `index-DgkXBIpo.js` | `tests/analysis.test.ts`, `src/shared/analysis.ts`, `src/shared/workload.ts`, `src/shared/jiraMapping.ts` |
| 2 Des 2026 | Koreksi tautan issue Jira (v2) | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` | PASS — 166/166 test. Live v3.4.0 masih gagal → dua perbaikan: (a) fallback `browseUrlFromSite` (siteUrl tepercaya + pola issue key) ketika self link tidak dikenali; (b) navigasi `IssueLink` via `router.open({target: Issue})` native Forge, bukan hanya `<a target=_blank>` yang dapat diblokir iframe | `src/shared/jiraMapping.ts`, `IssueLink.tsx`, `tests/analysis.test.ts` |
| 2 Des 2026 | Koreksi tautan issue Jira | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` | PASS — 160/160 test (+8 test gateway/siteUrl); build `index-BBZZ6mJ_.js`. Live v3.2.0 menunjukkan browseUrl kosong karena self link Forge berupa gateway `api.atlassian.com` — diperbaiki dengan meneruskan `siteUrl` dari `view.getContext()` | `src/shared/jiraMapping.ts`, `src/services/jiraService.ts`, `src/services/workloadService.ts`, `src/index.ts`, `bridge.ts`, `IssueLink.tsx`, `JiraExplorer.tsx`, `WorkloadPanel.tsx`, `tests/analysis.test.ts` |
| 2 Des 2026 | Reset kapasitas manual | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` | PASS — 152/152 test (6 test `settingsOps.test.ts` baru); build `index-LwOjAitp.js` | `src/shared/settingsOps.ts`, `WorkloadPanel.tsx`, `tests/settingsOps.test.ts` |
| 2 Des 2026 | Stage 4 — `getSprintAnalysis` live | Deploy + uji di Jira | VERIFIED | Diverifikasi owner bersama verifikasi live Stage 5d, 3 Des (deploy v3.8.0). |
| 3 Des 2026 | Stage 5a/5b — Algoritma rekomendasi | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` | PASS — 203/203 test (37 test `recommendations.test.ts`, termasuk hardening non-finite & `maxRecommendations` invalid) | `src/shared/recommendations.ts`, `tests/recommendations.test.ts` |
| 3 Des 2026 | Stage 5c — Backend integration | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` | PASS — 210/210 test (13 test `workloadService.test.ts`, +7 untuk `getSprintRecommendations`) | `src/services/workloadService.ts`, `src/index.ts`, `bridge.ts`, `tests/workloadService.test.ts` |
| 3 Des 2026 | Stage 5d — Frontend panel | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint` (log owner); `forge deploy -e development` v3.8.0 (log owner) | PASS — build `index-DDvuw3NE.js` 237.56 kB; forge lint "No issues found"; deploy v3.8.0 berhasil | `RecommendationsPanel.tsx`, `JiraExplorer.tsx`, `styles.css` |
| 3 Des 2026 | Stage 5d — Live verification | Uji UI Jira oleh owner | VERIFIED — KAN-4 direkomendasikan kepada Sannrainy; utilisasi penerima 33,3% → 66,7% | Disetujui owner |
| 3 Des 2026 | Stage 6a — App shell & shared context | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint`; deploy v3.9.0 (log owner) | PASS — 214/214 test (4 test `sprintSelection.test.ts`); build `index-BX_5R0Cc.js`; forge lint "No issues found" | `App.tsx`, `sprintContext.ts`, `ContextSelector.tsx`, `JiraExplorer.tsx`, `PlaceholderView.tsx`, `UnassignedPanel.tsx`, `UnassignedIssueList.tsx`, `styles.css` |
| 3 Des 2026 | Stage 6a — Live verification | Uji UI Jira oleh owner | VERIFIED — navigasi dan shared context terlihat; integrasi fitur lama berfungsi | Disetujui owner |
| 3 Des 2026 | Stage 6b — Dashboard | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint`; deploy v3.10.0 (log owner) | PASS — 224/224 test (10 test `dashboard.test.ts`); koreksi audit: cancelled-flag race guard | `dashboard.ts`, `Dashboard.tsx`, `App.tsx`, `WorkloadPanel.tsx`, `styles.css` |
| 3 Des 2026 | Stage 6c — Capacity Settings | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint`; deploy v3.11.0 (log owner) | PASS — 236/236 test (+12 `settingsOps.test.ts`); koreksi audit: cancelled guard `loadSettings`, refresh analysis pasca-simpan, rebuild `capacityDrafts` | `settingsOps.ts`, `SettingsPanel.tsx`, `App.tsx`, `tests/settingsOps.test.ts` |
| 3 Des 2026 | Stage 6d — Team Report | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint`; deploy v3.12.0 (log owner) | PASS — 249/249 test (13 test `reportText.test.ts`); koreksi kosmetik: reset `copyState` per sprint | `reportText.ts`, `TeamReport.tsx`, `App.tsx`, `styles.css` |
| 3 Des 2026 | Stage 6 — Persetujuan owner | Review laporan per substage | APPROVED — "setuju" setelah deploy v3.12.0 | Commit owner `6274ea9` |
| 3 Des 2026 | Stage 7a — Error-path hardening | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint` | PASS — 266/266 test (10 test `classifyJiraStatus` parameterized + 7 service-level error-mapping) | `src/shared/jiraErrors.ts`, `src/services/jiraClient.ts`, `tests/jiraErrors.test.ts`, `tests/jiraService.test.ts` |
| 3 Des 2026 | Stage 7b — Settings validation | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint` | PASS — 277/277 test (+11 test `sanitizeAppSettings` di `settingsOps.test.ts`) | `src/shared/settingsOps.ts`, `src/index.ts`, `src/storage/settingsStore.ts`, `tests/settingsOps.test.ts`, `tests/workload.test.ts` |
| 3 Des 2026 | Stage 7c — Edge/scale/storage tests | `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`; `forge lint` | PASS — 299/299 test (16 file); koreksi: blok test duplikat di `workload.test.ts` dihapus → file identik HEAD | `tests/edgeCases.test.ts`, `tests/settingsStore.test.ts`, `tests/recommendations.test.ts` |
| 3 Des 2026 | Stage 7d — Security & permission audit | Audit read-only kode aktual | PASS — tanpa Critical/High/Medium; 2 scope tidak terpakai (`read:jira-user`, `read:jql:jira`), 3 Low + 3 Info | Laporan audit; `manifest.yml` tidak diubah |
| 3 Des 2026 | Stage 7e — Compliance & dokumentasi | `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`; `forge lint`; `git diff --check` | PASS — dokumentasi disinkronkan; ADR-014 | `COMPLIANCE.md`, `TASK.md`, `CONTEXT.md`, `DECISIONS.md`, `ARCHITECTURE.md` |

Jangan mengganti hasil pengujian lama tanpa menyimpan konteks perubahan. Jika suatu fitur berubah dari belum terverifikasi menjadi terverifikasi, catat bukti pengujian barunya.

---

### 18 Des 2026: demo lokal (macOS, Node 22.20.0)

PASS: `npm run demo` di browser, enam tampilan dengan data sintetis. DEMO-5 dan DEMO-2 memproyeksikan utilisasi Bima 20% ke 40% lalu 90%. Pengaturan kapasitas Nadia dari 10 ke 15 mengubah dashboard dari 130% ke 86,7%, tanpa perubahan issue. `npm run build` berhasil; teks fixture tidak ditemukan di bundle produksi. Lihat [DEMO.md](DEMO.md). NOT VERIFIED: runtime Jira, KVS dan Forge lint pada mesin ini. Tidak ada deploy.

### 18 Des 2026: perbandingan beban tim (demo lokal)

PASS: `npm test` (301/301), `npm run typecheck`, `npm run lint`, `npm run build`. Di browser, rincian Nadia menampilkan DEMO-1 dan DEMO-2. Bandingkan dampak memperlihatkan proyeksi kumulatif Nadia 130% ke 80%, Bima 20% ke 90%, Sari tetap 80%. Tombol tinjau membuka dua langkah berurutan. Grafik tampil tanpa luapan horizontal dalam frame 360 dan 1280 piksel. Bukti regresi: `tests/demoBridge.test.ts`. Belum diuji di Jira atau dideploy.

### 18 Des 2026: simulasi interaktif (demo lokal)

PASS: `npm test` (304/304), `npm run typecheck`, `npm run lint`, `npm run build`. Pada lebar 360 dan 1280 piksel, utilisasi Bima terproyeksi 20% tanpa pilihan, 40% dengan DEMO-5, 70% dengan DEMO-2, 90% dengan keduanya. `tests/demoBridge.test.ts` memeriksa empat kombinasi, jumlah overload dan issue tanpa assignee, serta analisis awal yang tidak berubah. Tidak ada deploy atau verifikasi Jira.

### 18 Des 2026: Team Balance Score (demo lokal)

PASS di browser pada lebar 360 dan 1280 piksel: skor awal 62,2, DEMO-5 saja 68,9, DEMO-2 saja 95,6, keduanya 95,6. Skor menggunakan 100 dikurangi rata-rata deviasi absolut utilisasi dalam poin persentase, minimum 0. Bukan indikator overload. Belum diverifikasi di Jira.

### 18 Des 2026: risiko sprint (demo lokal)

PASS: `npm test` (311/311), `npm run typecheck`, `npm run lint`, `npm run build`. Di browser 360 dan 1280 piksel, risiko tinggi pada kondisi awal dan DEMO-5 saja, perlu ditinjau pada DEMO-2 saja, tidak ada indikasi untuk kedua langkah. Rincian DEMO-5 tampil. Beban termasuk issue tanpa assignee tetap 25 dari kapasitas 30 story points. `tests/dashboard.test.ts` mencakup kapasitas saran, estimasi hilang, ambang dan data parsial. Tanpa deploy atau pengujian Jira.

### 18 Des 2026: antarmuka Inggris dan Indonesia (demo lokal)

PASS: `npm test` (323/323), `npm run typecheck`, `npm run lint`, `npm run build`. Enam layar dibuka dalam kedua bahasa pada lebar 360 dan 1280 piksel tanpa luapan horizontal halaman. Pilihan satu dari dua rekomendasi bertahan saat bahasa berganti. Pratinjau laporan tampil sesuai pilihan. Bahasa awal Inggris, preferensi disimpan di browser bila tersedia. Belum diuji dalam iframe Jira dan belum dideploy.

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
