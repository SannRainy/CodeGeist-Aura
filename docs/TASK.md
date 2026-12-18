# Codegeist-Aura — Task Implementation

Dokumen ini berisi urutan implementasi Codegeist-Aura. Setiap checklist hanya boleh ditandai `[x]` apabila pekerjaan selesai dan memiliki bukti yang dapat diperiksa.

> **Aturan verifikasi:** Keberadaan file, deklarasi fungsi, atau scaffold tidak membuktikan bahwa fitur telah berjalan. Setiap item yang dicentang harus memiliki bukti berupa hasil perintah, pengujian, kode yang dapat diperiksa, atau hasil pengujian langsung. Catat bukti tersebut di [CONTEXT.md](CONTEXT.md).

**Deadline:** 22 Desember 2026, 12:00 PST.

Prinsip dan batasan proyek mengacu pada [ARCHITECTURE.md](ARCHITECTURE.md), [REQUIREMENTS.md](REQUIREMENTS.md), dan [DECISIONS.md](DECISIONS.md).

---

## Tahap 0 — Environment & Platform Readiness

- [x] Forge CLI terinstal dan dapat dijalankan. Bukti: `forge --version` menghasilkan versi `16.0.0`.
- [x] Autentikasi Atlassian tersedia. Bukti: perintah Forge seperti `forge lint`, `forge deploy`, dan `forge install` berhasil dijalankan.
- [x] Aplikasi Forge terdaftar. Bukti: `manifest.yml` berisi App ID asli, bukan placeholder.
- [x] Repository Git lokal tersedia dan menggunakan branch `main`. Bukti: riwayat Git dan commit awal `5340618`.
- [x] Pemeriksaan `forge lint` berhasil. Bukti: output `No issues found`.
- [x] Situs Jira Cloud development telah digunakan untuk instalasi aplikasi. Bukti: aplikasi terinstal pada `codegeist-aura.atlassian.net`.
- [ ] Versi Node.js dipindahkan ke versi yang secara resmi didukung Forge CLI, yaitu Node.js 22 atau 24.
- [ ] Data uji tersedia: minimal satu proyek dengan sprint, issue, dan anggota tim yang dapat digunakan untuk pengujian workload.

**Catatan kompatibilitas:** Node.js `v26.14.0` pernah digunakan untuk menjalankan Forge CLI, tetapi CLI memberikan peringatan bahwa versi yang didukung adalah Node.js 22.x atau 24.x. Keberhasilan menjalankan CLI pada Node.js 26 tidak berarti versi tersebut didukung secara resmi.

**Kriteria keluar:** lingkungan pengembangan dapat menjalankan Forge CLI, mengakses situs Jira development, dan menyediakan data uji yang cukup.

## Tahap 1 — Application Foundation & Scaffold

- [x] `manifest.yml` mendefinisikan modul `jira:globalPage`, resource Custom UI, dan function resolver.
- [x] Struktur frontend tersedia di `static/codegeist-aura/` menggunakan Vite, React, dan TypeScript.
- [x] Build frontend menghasilkan artefak produksi di `static/codegeist-aura/build/`.
- [x] Resolver entry tersedia di `src/index.ts`.
- [x] Handler `getAppInfo`, `getSettings`, dan `setSettings` telah didefinisikan.
- [x] Frontend memiliki service bridge untuk memanggil resolver menggunakan `invoke()`.
- [x] Integrasi Forge KVS telah disiapkan melalui `@forge/kvs` dan `src/storage/settingsStore.ts`.
- [x] Unit test Vitest, ESLint, dan TypeScript telah dijalankan. Bukti: 8/8 test lulus, lint tanpa error, dan typecheck tanpa error.
- [x] Deployment development berhasil dijalankan.
- [x] Aplikasi berhasil diinstal pada situs Jira development.
- [x] Halaman global aplikasi berhasil dimuat di Jira dan menampilkan dashboard scaffold.
- [x] Koneksi frontend ke resolver telah diuji dalam lingkungan Forge.
- [ ] Perilaku penyimpanan dan pembacaan settings melalui KVS diverifikasi langsung saat runtime.
- [ ] Tampilan scaffold diperiksa pada kondisi loading, error, dan empty state.

**Batas status:** dashboard yang saat ini tampil masih berupa scaffold. Keberhasilan pemuatan halaman tidak membuktikan bahwa pengambilan data Jira atau analisis workload telah tersedia.

**Kriteria keluar:** fondasi aplikasi berjalan di Jira, resolver dapat dipanggil dari frontend, dan penyimpanan settings terverifikasi.

## Tahap 2 — Jira API Integration & Data Acquisition

> Status: **diimplementasikan & teruji via mock — verifikasi Jira Cloud
> menunggu deploy** (lihat CONTEXT.md §7). Jangan anggap integrasi berhasil
> di Jira sampai resolver dipanggil dari aplikasi terinstal.
> Frontend `JiraExplorer` sudah memanggil `getBootstrap`/`getBoards`/
> `getSprints`/`getSprintIssues`/`getStoryPointsField` dan menampilkan
> data Jira nyata; verifikasi visual di Jira menunggu redeploy.

- [x] `src/services/jiraService.ts`: `getProjects` (`/rest/api/3/project/search`), `getBoards` (`/rest/agile/1.0/board`), `getSprints` (`/rest/agile/1.0/board/{id}/sprint`), `getSprintIssues` (`/rest/agile/1.0/sprint/{id}/issue`), `getStoryPointsField` (`/rest/api/3/field`) — semua via `api.asUser().requestJira()` — **bukti**: `tests/jiraService.test.ts` 14 test lulus
- [x] Daftar sprint dari board dengan filter state (`active`/`future`/`closed`) — **bukti**: `getSprints` + test
- [x] Paginasi ganda: `startAt`/`maxResults`+`isLast` **dan** `nextPageToken` — deteksi otomatis dari respons pertama; dedup issue by `id`; `maxPages=50`; error halaman pertama = gagal, error tengah = `complete:false` — **bukti**: `tests/pagination.test.ts` + `jiraService.test.ts`
- [x] Metadata field via `GET /rest/api/3/field` → deteksi Story Points berbasis heuristik nama (tanpa asumsi ID, kandidat ditampilkan); cache KVS 24 jam (`cache:fields:story-points`) — **bukti**: `detectStoryPointsField` + test cache
- [x] Informasi pengguna: identitas assignee diambil dari payload issue (`accountId` sebagai identifier utama, `displayName` hanya tampilan) — tanpa panggilan user individual
- [x] Resolver `getBootstrap`, `getBoards`, `getSprints`, `getSprintIssues`, `getStoryPointsField` + wrapper frontend `bridge.ts` — **bukti**: `src/index.ts`, `bridge.ts`
- [x] Error Jira 401/403/404/429 → `JiraApiError` → `ServiceResult { ok:false, error:{code,message,status} }` — **bukti**: test error-path
- [x] Seluruh akses via `api.asUser()`; tidak ada `asApp`, tidak ada scope tulis — **bukti**: `src/services/jiraClient.ts`, `manifest.yml`
- [x] Frontend memanggil resolver dan menampilkan data Jira: cascading project→board→sprint→issues di `JiraExplorer.tsx`; loading/empty/error/permission states via `classifyServiceError` (`src/shared/jiraErrors.ts`) — **bukti**: build Vite PASS, 7 test `jiraErrors.test.ts` lulus
- [x] Perbaikan route Forge: seluruh request Jira dibangun via tagged template `route` dengan struktur tetap; hanya parameter path individual yang divalidasi (`assertSafePathParam`); query param di-encode otomatis oleh Forge — **bukti**: 8 regression test `route construction` di `tests/jiraService.test.ts` lulus
- [x] Penanganan board tanpa dukungan sprint: `supportsSprintAnalysis` (`src/shared/boardCapabilities.ts`) — hanya board `scrum` yang memicu `getSprints`; board `kanban`/`simple` menampilkan state informatif tanpa memanggil endpoint sprint — **bukti**: `tests/boardCapabilities.test.ts` 6 test lulus; verifikasi live board `simple` menunggu redeploy
- [x] Perbaikan payload `invoke()`: argumen kedua `invoke(key, payload)` langsung menjadi `req.payload` — bug `{ payload: {...} }` menyebabkan `projectKeyOrId=undefined` (error Jira 400) diperbaiki di `getBoards`/`getSprints`/`getSprintIssues`/`setSettings`; validasi input `invalid-input` ditambahkan di service — **bukti**: 4 regression test `input validation` lulus (KAN, boardId/sprintId invalid, tanpa request `undefined`); verifikasi live menunggu redeploy
- [ ] **Respons Jira nyata tersanitasi di CONTEXT.md** — menunggu deploy development + install (sisa Tahap 1)

**Kriteria keluar:** aplikasi dapat mengambil proyek, sprint, anggota, dan issue dari Jira secara nyata melalui resolver — **belum terpenuhi hingga deploy dev site**.

## Tahap 3 — Capacity & Workload Calculation

> Status: **diimplementasikan & teruji via unit test — verifikasi live
> menunggu deploy**. Perhitungan murni di `src/shared/workload.ts`,
> orkestrasi di `src/services/workloadService.ts`, resolver
> `getSprintWorkload`, UI `WorkloadPanel`.

- [x] Implementasikan resolusi mode estimasi per proyek — **bukti**: `resolveEstimationMode` di `workload.ts`; prioritas config `settings.estimation[projectId]` lalu auto points→time→count; `estimationSource` membedakan config vs auto
- [x] Prioritaskan Story Points, kemudian `timeoriginalestimate`, lalu jumlah issue sebagai fallback — **bukti**: `tests/workload.test.ts` 18 test (precedence, fallback, tanpa pencampuran satuan)
- [x] Deteksi field Story Points otomatis + override manual `customfield_*` — **bukti**: deteksi Stage 2 + `SprintIssuesOptions.storyPointsFieldId` + refetch di `workloadService`; test override di `workloadService.test.ts`
- [x] Hitung workload berdasarkan issue unfinished + assignee — **bukti**: `isIssueEligible` (statusCategory done/resolution → excluded); test done-exclusion
- [x] Pisahkan issue tanpa assignee — **bukti**: `unassignedIssues` + `totals.unassignedCount` di report
- [x] Ambil kapasitas anggota dari Forge KVS — **bukti**: `settings.capacity[sprintId][accountId]` via `loadSettings`; test `workloadService.test.ts` kapasitas→report
- [x] Kapasitas awal disarankan bila belum dikonfigurasi — **bukti**: `suggestEqualCapacity(totalWorkload, memberCount)`
- [x] Tandai kapasitas saran `isSuggested`/`capacityIsSuggested` — **bukti**: field report + badge UI "saran"/"manual"
- [x] Utilisasi `workload / capacity * 100` — **bukti**: `calculateUtilizationPercent`; null jika kapasitas ≤0/bukan angka
- [x] Fungsi bersama `src/shared/calculations.ts` untuk utilisasi — **bukti**: `calculateUtilizationPercent` dipakai `workload.ts` (klasifikasi overload sendiri = Tahap 4)
- [x] Resolver `getSprintWorkload` → `WorkloadReport` — **bukti**: `src/index.ts`, `workloadService.ts`, `bridge.ts`, `tests/workloadService.test.ts` 5 test
- [x] Anggota, issue, workload, kapasitas, utilisasi, mode estimasi dalam hasil — **bukti**: tipe `WorkloadReport`/`MemberWorkload` di `workload.ts`
- [x] Unit test mode estimasi, fallback, kapasitas, utilisasi — **bukti**: `tests/workload.test.ts` 18 + `workloadService.test.ts` 5, total suite 98/98 PASS
- [x] Scope `storage:app` ditambahkan ke `manifest.yml` — memperbaiki error live `Request principal is not authorized to use storage resource` pada `loadSettings`/KVS; error storage kini `ServiceResult code:'storage-error'` (bukan throw mentah) — **bukti**: manifest.yml, `jiraTypes.ts`, `jiraErrors.ts`, `workloadService.ts`; verifikasi live menunggu redeploy + upgrade instalasi
- [x] Reset kapasitas manual → kembali ke kapasitas saran — **bukti**: `removeCapacityOverride` di `src/shared/settingsOps.ts` (pure, immutable) + tombol "Reset ke Kapasitas Saran" di `WorkloadPanel` (hanya tampil jika `capacityConfigured`); setelah reset label kembali `saran` dan klasifikasi bertanda `classificationIsSuggested`; `tests/settingsOps.test.ts` 6 test termasuk fallback ke suggested
- [x] Catat hasil perhitungan sprint uji di `CONTEXT.md` — **dikonfirmasi owner: Stage 3 terverifikasi live**
- [x] Verifikasi live `getSprintWorkload` di Jira — **dikonfirmasi owner setelah deploy v3.0.0 + `forge install --upgrade`**

**Aturan perhitungan:** satu laporan tidak boleh mencampur Story Points, waktu, dan jumlah issue sebagai satuan workload yang sama — ditegakkan oleh resolusi mode tunggal per laporan (`estimationMode`); issue tanpa nilai pada mode aktif dihitung 0 + flag `issuesMissingEstimate`, bukan fallback diam-diam ke satuan lain.

**Kriteria keluar:** workload dan utilisasi dihitung secara deterministik berdasarkan data Jira nyata dan konfigurasi kapasitas — **parsial: deterministik & teruji via mock; menunggu verifikasi data Jira nyata**.

## Tahap 4 — Overload & Unassigned Work Detection

> Status: **diimplementasikan & teruji via unit test — verifikasi live
> menunggu deploy**. Analisis murni di `src/shared/analysis.ts`,
> orkestrasi reuse `workloadService.ts` (`getSprintAnalysis`, satu fetch
> issue per request), resolver `getSprintAnalysis`, UI `WorkloadPanel`
> (badge klasifikasi + evidence + section unassigned).

- [x] Deteksi anggota dengan utilisasi yang mencapai atau melewati ambang overload — **bukti**: `classifyMember` di `analysis.ts`; `utilizationPercent >= overloadPercent` → `overloaded`; `overloadedCount` di `SprintAnalysis`
- [x] Gunakan ambang awal 100% dan dukung konfigurasi ambang — **bukti**: `settings.thresholds` diteruskan ke `buildSprintAnalysis`; `sanitizeThresholds` fallback ke `DEFAULT_CLASSIFICATION_THRESHOLDS` (80/100) jika invalid; ambang tampil di UI
- [x] Tampilkan daftar issue yang menjadi penyebab overload setiap anggota — **bukti**: `MemberAnalysis.evidence` (`IssueEvidence`: key, summary, status, priority, assignee, estimasi+unit, browseUrl); UI `<details>` "Evidence" per anggota
- [x] Deteksi issue belum selesai yang tidak memiliki assignee dalam cakupan proyek atau sprint — **bukti**: `unassignedIssues` dari `WorkloadReport` (aturan `isIssueEligible` Stage 3: unfinished saja, sprint terpilih — bukan backlog proyek, sesuai keputusan owner)
- [x] Sertakan issue key, prioritas, estimasi, dan tautan Jira pada daftar unassigned — **bukti**: `IssueEvidence` + `browseUrl` diturunkan dari `self` link via `browseUrlFromSelf` di `jiraMapping.ts`; validasi https, host tepercaya `*.atlassian.net` atau gateway `api.atlassian.com/ex/jira/{cloudId}` + `siteUrl` dari `view.getContext()` (dikirim via payload resolver, divalidasi ulang backend), tanpa kredensial/port, path issue + id cocok; tanpa self valid → fallback `browseUrlFromSite` (siteUrl tepercaya + pola issue key) atau teks biasa. Koreksi live: self link Forge berupa gateway → `siteUrl` diteruskan frontend→resolver→mapper; navigasi memakai `router.open({target: Issue})` native Forge (anchor href tetap sebagai fallback); tautan dirender di tabel Issue Sprint, Evidence, dan Unassigned via `IssueLink` (`rel="noopener noreferrer"`)
- [x] Tampilkan satuan dan sumber estimasi agar angka workload dapat ditelusuri — **bukti**: `estimateUnit` per evidence + baris mode/sumber estimasi di panel
- [x] Bedakan kondisi overload, mendekati kapasitas, dan masih memiliki kapasitas — **bukti**: `MemberClassification` = `on-track`/`watch`/`overloaded`/`unknown`; `unknown` untuk utilisasi null (kapasitas tidak valid); klasifikasi dari kapasitas saran ditandai `classificationIsSuggested` + badge "· saran"
- [x] Tambahkan unit test untuk ambang batas dan kondisi tanpa assignee — **bukti**: `tests/analysis.test.ts` 61 test (batas 79.99/80/99.99/100/>100 + regresi presisi 79.96/80/99.96/100/100.04 via `utilizationExact`, threshold custom/invalid, evidence, unassigned, determinisme, browseUrl positif/negatif termasuk jalur gateway + siteUrl + fallback key); suite total 166/166 PASS
- [ ] Catat hasil pengujian dan bukti tampilan di `CONTEXT.md` — **unit test dicatat; bukti tampilan menunggu verifikasi live**
- [ ] Verifikasi live `getSprintAnalysis` di Jira — menunggu deploy

**Aturan bisnis Stage 4 (disetujui owner):** utilisasi null → `unknown`, bukan `on-track`; klasifikasi dari kapasitas saran tetap dihitung tetapi wajib bertanda "· saran" (bukan overload terkonfirmasi); unassigned dibatasi issue unfinished dalam sprint terpilih; URL issue diturunkan dari `self` link tanpa API call/scope baru; klasifikasi memakai utilisasi presisi penuh (`utilizationExact`), pembulatan hanya untuk tampilan; tidak ada rekomendasi redistribusi (itu Tahap 5).

**Kriteria keluar:** overload dan unassigned work dapat ditelusuri kembali ke issue Jira yang menjadi sumbernya — **parsial: tertelusur via `browseUrl` + evidence; menunggu verifikasi live**.

## Tahap 5 — Deterministic Work Redistribution Recommendations

- [x] Implementasikan algoritma rekomendasi di `src/shared/recommendations.ts` — **bukti**: `buildRecommendations(analysis, options)` pure function; `RecommendationReport`/`RedistributionRecommendation`/`SkippedReason`; 37 unit test.
- [x] Gunakan algoritma greedy dengan urutan kandidat yang stabil dan dapat diuji — **bukti**: satu urutan evaluasi = urutan hasil (unassigned → issue overloaded; `estimateValue desc` → `issueKey asc`); tidak ada ranking ulang; determinisme diuji deep-equal.
- [x] Prioritaskan issue unassigned yang memenuhi kriteria rekomendasi — **bukti**: grup kandidat unassigned diproses lebih dulu dengan `fromMember: null`; teruji di level pure dan service.
- [x] Pertimbangkan issue dari anggota overload sebagai kandidat redistribusi — **bukti**: hanya `classification === 'overloaded'` yang menjadi sumber; sumber divalidasi ulang per kandidat terhadap proyeksi terbaru (`sumber-tidak-lagi-overload`).
- [x] Pilih penerima berdasarkan utilisasi terendah dan kapasitas tersisa — **bukti**: `utilAfter` proyeksi terendah, tie-break `accountId`; kapasitas saran boleh dengan penanda; anti-overload `< overloadPercent` presisi penuh.
- [x] Sertakan `issueKey`, `fromMember`, `toMember`, dan alasan pada setiap rekomendasi — **bukti**: field kontrak + `reason` deterministik Bahasa Indonesia.
- [x] Tampilkan estimasi utilisasi sebelum dan sesudah rekomendasi jika datanya tersedia — **bukti**: `sourceUtilizationBefore/After` (null untuk unassigned) + `recipientUtilizationBefore/After`.
- [x] Batasi jumlah rekomendasi yang ditampilkan, dengan nilai awal maksimal lima — **bukti**: `maxRecommendations` default 5 sebagai batas penerimaan; kandidat setelah batas tidak dievaluasi.
- [x] Pastikan rekomendasi bersifat advisory dan tidak mengubah assignee atau data Jira — **bukti**: tidak ada mutasi Jira; disclaimer advisory di `RecommendationsPanel`; read-only terjaga.
- [x] Sediakan tautan untuk membuka issue terkait di Jira — **bukti**: `browseUrl` diteruskan dari `IssueEvidence` ke rekomendasi; `IssueLink`/`router.open`.
- [x] Tambahkan unit test determinisme: input yang sama harus menghasilkan output yang sama — **bukti**: test deep-equal + 37 test `recommendations.test.ts` (termasuk hardening non-finite estimate & `maxRecommendations` invalid).
- [x] Uji kasus ketika tidak ada anggota yang memiliki kapasitas tersisa — **bukti**: test `tidak-ada-penerima-kapasitas`, `capacity===0`, satu anggota, unknown utilization.
- [x] Catat contoh output rekomendasi di `CONTEXT.md` — **bukti**: live verification — KAN-4 → Sannrainy, utilisasi penerima 33,3% → 66,7% (deploy v3.8.0, disetujui owner).
- [x] Integrasi backend (5c): `getSprintRecommendations` di `workloadService` reuse `fetchSprintIssuesData`, resolver + `bridge.ts` — **bukti**: 7 test service baru; suite 210/210.
- [x] Integrasi frontend (5d): `RecommendationsPanel` di bawah `WorkloadPanel` — loading/error/empty state, banner `partialData`, daftar skipped, disclaimer advisory — **bukti**: live verification disetujui owner.

**Aturan bisnis Stage 5 (disetujui owner, FINAL v4):** sumber hanya anggota `overloaded` + unassigned unfinished; satu urutan evaluasi sekaligus urutan hasil; `maxRecommendations` = batas rekomendasi berhasil (bukan kandidat dievaluasi); validasi sumber per kandidat → `sumber-tidak-lagi-overload`; mantan sumber boleh menjadi penerima; kapasitas saran boleh dengan penanda; `partialData` tetap menampilkan rekomendasi + banner; estimasi non-finite/null/≤0 → `tanpa-estimasi`.

**Kriteria keluar:** rekomendasi memiliki alasan yang jelas, dapat diuji ulang, dan tidak melakukan mutasi terhadap Jira — **terpenuhi** (210/210 test PASS; live verification KAN-4 → Sannrainy disetujui owner).

## Tahap 6 — Dashboard, Capacity Settings & Team Reports

Diimplementasikan bertahap 6a–6e dengan persetujuan owner per substage. Deploy development: v3.9.0 (6a), v3.10.0 (6b), v3.11.0 (6c), v3.12.0 (6d + koreksi kosmetik). Commit owner: `0a0b7ad` (6a), `88279cc` (6b), `6274ea9` (6c+6d).

- [x] Implementasikan filter proyek dan sprint. — **bukti**: `ContextSelector` global di `App.tsx` (proyek→board→sprint), satu `SprintContext` untuk seluruh view; cascade + race guard `cancelled`; Kanban/Simple didukung tanpa sprint (6a, VERIFIED live v3.9.0).
- [x] Tampilkan KPI utama pada dashboard. — **bukti**: `Dashboard.tsx` + `buildDashboardSummary` (`src/shared/dashboard.ts`); KPI: total workload, overloaded, unassigned, average utilisasi + denominator; 10 test `dashboard.test.ts`.
- [x] Tampilkan kartu workload setiap anggota. — **bukti**: member cards di `Dashboard.tsx` (nama, workload, kapasitas + badge saran/manual, utilisasi, klasifikasi Stage 4).
- [x] Tampilkan utilization bar dan status kapasitas. — **bukti**: CSS/div bars `util-bar-lg` + marker referensi 100% (`util-marker`); badge kapasitas konsisten dengan WorkloadPanel.
- [x] Implementasikan visualisasi distribusi workload. — **bukti**: member grid + bar utilisasi CSS tanpa dependency grafik (keputusan owner Stage 6).
- [x] Implementasikan tampilan analisis sprint. — **bukti**: view "Analisis Sprint" = `JiraExplorer` (tabel issue + `WorkloadPanel`) via shared context.
- [x] Implementasikan daftar unassigned work. — **bukti**: view "Tugas Belum Ditugaskan" (`UnassignedPanel` + `UnassignedIssueList` shared) + section unassigned di WorkloadPanel.
- [x] Implementasikan tampilan rekomendasi redistribusi. — **bukti**: view "Rekomendasi" memakai `RecommendationsPanel` existing dengan `sprintId` dari context; algoritma Stage 5 tidak berubah.
- [x] Implementasikan laporan ringkas kondisi tim. — **bukti**: `TeamReport.tsx` + `buildReportText` (`src/shared/reportText.ts`) — generator pure deterministik dengan `generatedAt` eksplisit; 13 test `reportText.test.ts`.
- [x] Implementasikan pengaturan kapasitas per anggota. — **bukti**: section Kapasitas Anggota di `SettingsPanel.tsx`; simpan via `setCapacityOverride`, reset via `removeCapacityOverride`; validasi finite >0.
- [x] Simpan konfigurasi kapasitas menggunakan Forge KVS. — **bukti**: `getSettings`/`setSettings` → `settingsStore.ts` KVS `settings:app`; persist diverifikasi baca-ulang; tanpa resolver baru.
- [x] Sediakan konfigurasi mode estimasi per proyek. — **bukti**: select auto/points/time/count per `projectId` via `setEstimationMode`; auto = hapus config → deteksi Stage 3; `storyPointsFieldId` preserved.
- [x] Sediakan pengaturan ambang overload. — **bukti**: input Watch/Overloaded via `setThresholds` — aturan sama dengan `sanitizeThresholds` Stage 4; default 80/100.
- [x] Sediakan tombol untuk menyalin ringkasan laporan tim. — **bukti**: Copy Summary → `navigator.clipboard` → fallback `execCommand` → state `manual` dengan `<pre>` selectable.
- [x] Implementasikan loading, empty, error, dan success state. — **bukti**: semua view punya loading/error/empty/no-sprint/partial; SettingsPanel punya feedback ok/error + validasi input.
- [x] Tampilkan empty state yang menjelaskan kondisi ketika issue tidak memiliki estimasi. — **bukti**: `issuesMissingEstimate` ditampilkan per anggota "(N tanpa estimasi)" di WorkloadPanel + `issuesMissingEstimate` di member cards; mode estimasi & sumber selalu ditampilkan.
- [x] Pastikan seluruh informasi workload memiliki sumber dan satuan yang jelas. — **bukti**: mode estimasi + sumber (otomatis/dikonfigurasi) + `ESTIMATION_UNIT_LABEL` ditampilkan di Dashboard, Settings, dan laporan; ambang threshold ditampilkan.
- [ ] Catat screenshot setiap layar yang telah berfungsi di `CONTEXT.md`. — **belum**: screenshot belum diambil; verifikasi visual live per layar menunggu konfirmasi owner.

**Kriteria keluar:** seluruh layar MVP dapat digunakan dengan data Jira nyata dan menampilkan hasil perhitungan yang konsisten — **terpenuhi secara implementasi** (249/249 test PASS; deploy v3.12.0; persetujuan owner diterima). Screenshot bukti visual belum tersedia.

## Tahap 7 — Validation, Testing, Security & Compliance

Diimplementasikan bertahap 7a–7e dengan persetujuan owner per substage. Hasil: **299/299 test PASS (16 file)**; typecheck, lint, build, dan `forge lint` PASS. Tidak ada perubahan perilaku UI, tidak ada Jira mutation, tidak ada deploy Stage 7.

**7a — Error-path hardening (selesai, disetujui owner):**
- [x] Ekstrak `classifyStatus` → `classifyJiraStatus` pure di `src/shared/jiraErrors.ts`; `JiraApiError` menurunkan `code` dari `status` bila code tidak diberikan.
- [x] Parameterized test mapping status: 401/403/404/429 + non-mapping→`jira-api-error`; service-level test 429/5xx/network exception.
- [x] Keputusan no-retry/backoff didokumentasikan (429 → `rate-limited`, retry manual).

**7b — Server-side settings validation (selesai, disetujui owner):**
- [x] `sanitizeAppSettings` pure di `settingsOps.ts` — strict validation + normalisasi; payload invalid ditolak sebelum KVS write.
- [x] `setSettings` resolver validasi sebelum `saveSettings`; error KVS dibungkus pesan bersih.
- [x] `loadSettings` men-sanitasi data tersimpan; korup → `defaultSettings()`; KVS failure tetap error.
- [x] 11 test `sanitizeAppSettings` (payload malformed, mode invalid, capacity/threshold invalid, `__proto__`, normalisasi).

**7c — Edge cases & scale tests (selesai, disetujui owner):**
- [x] `tests/edgeCases.test.ts` (10 test): >20 anggota + tie-break, sprint all-done/unassigned-only/kosong, estimasi edge.
- [x] `tests/recommendations.test.ts` +4 test edge; `tests/settingsStore.test.ts` (8 test, KVS mock in-memory).
- [x] Duplikasi test tidak disengaja dibersihkan — suite final 299/299.

**7d — Security & permission audit (selesai, disetujui owner):**
- [x] Audit read-only: semua Jira access `api.asUser()`, nol mutasi, nol egress, nol secret, nol logging.
- [x] Inventaris endpoint ↔ scope; `read:jira-user` & `read:jql:jira` teridentifikasi **tidak terpakai** — masih aktif di manifest, penghapusan menunggu keputusan owner.
- [x] Temuan Low/Info terdokumentasi (error body 300 char, estimasi negatif, settings shared per-install, MAX_PAGES).

**7e — Compliance & dokumentasi (tahap ini):**
- [x] Perbarui COMPLIANCE.md, CONTEXT.md, DECISIONS.md (ADR-014), ARCHITECTURE.md, TASK.md.

Checklist umum Tahap 7:
- [x] Lengkapi unit test untuk calculations, estimation fallback, dan recommendations. — **bukti**: 299/299 test; coverage edge cases Stage 7c.
- [x] Uji sprint kosong. — **bukti**: `edgeCases.test.ts` + `workload.test.ts` (members/unassigned/totals kosong).
- [x] Uji issue tanpa field estimasi. — **bukti**: `issuesMissingEstimate` tests Stage 3 + 7c.
- [x] Uji anggota tanpa kapasitas yang dikonfigurasi. — **bukti**: suggested-capacity tests Stage 3 + `edgeCases`.
- [x] Uji pengguna tanpa izin untuk mengakses proyek atau sprint. — **bukti**: unit/contract level (`forbidden`→permission classification, `jiraService.test.ts`, `jiraErrors.test.ts`); **live 403 belum diverifikasi** — Jira tidak dapat dipaksa mengembalikan 403 pada demand.
- [x] Uji respons Jira 403, 404, dan 429. — **bukti**: mapping status→kode ditest langsung (`classifyJiraStatus`, service-level); live response belum diverifikasi.
- [x] Uji paginasi dan jumlah anggota lebih dari 20. — **bukti**: `pagination.test.ts` (8) + `edgeCases.test.ts` 27 anggota.
- [x] Uji konsistensi hasil perhitungan antara frontend dan backend. — **bukti**: tidak ada duplikasi logika — frontend hanya merender `SprintAnalysis`/`WorkloadReport` dari backend; shared pure helpers dipakai satu sumber.
- [x] Jalankan `npm run typecheck`. — **bukti**: PASS (7e).
- [x] Jalankan `npm test`. — **bukti**: PASS — 299/299.
- [x] Jalankan `npm run lint`. — **bukti**: PASS.
- [x] Jalankan `npm run build`. — **bukti**: PASS — `index-DAS3PvDs.js` 262.98 kB.
- [x] Jalankan `forge lint`. — **bukti**: PASS — "No issues found".
- [x] Catat hasil seluruh pemeriksaan di `CONTEXT.md`. — **bukti**: evidence log Stage 7a–7e.
- [x] Tinjau permission pada `manifest.yml` agar hanya scope yang diperlukan yang digunakan. — **bukti**: audit 7d; 2 scope tidak terpakai diidentifikasi, penghapusan menunggu owner.
- [x] Pastikan akses Jira mengikuti izin pengguna dan tidak menggunakan kredensial yang ditanam di source code. — **bukti**: audit 7d — `api.asUser()` tunggal, nol secret.
- [x] Pastikan tidak ada secret atau data sensitif di repository dan log. — **bukti**: audit 7d — nol `console.*`, nol credential.
- [x] Tinjau kebutuhan transmisi data eksternal dan pastikan tidak ada egress yang tidak diperlukan. — **bukti**: audit 7d — `permissions.external` tidak ada; nol `fetch`/analytics.
- [x] Verifikasi persyaratan Codegeist melalui [COMPLIANCE.md](COMPLIANCE.md). — **bukti**: diperbarui di 7e.
- [x] Perbarui dokumentasi apabila implementasi mengubah arsitektur atau keputusan teknis. — **bukti**: ADR-014 + sinkronisasi dokumen.

**Kriteria keluar:** pemeriksaan otomatis lulus, kasus tepi utama telah diuji, dan tinjauan keamanan serta compliance selesai — **terpenuhi** (dengan catatan: verifikasi live respons 403/404/429 terhadap Jira nyata tidak dapat dipaksakan dan dicatat sebagai NOT VERIFIED live; screenshot per layar Stage 6 tetap pending).

## Tahap 8 — Deployment, Demo & Codegeist Submission

- [ ] Jalankan deployment production menggunakan `forge deploy -e production`.
- [ ] Verifikasi aplikasi pada environment production.
- [ ] Siapkan tautan instalasi aplikasi untuk juri.
- [ ] Pastikan repository GitHub publik tidak memuat secret atau artefak yang tidak seharusnya dibagikan.
- [ ] Lengkapi README dan dokumentasi dalam bahasa Inggris.
- [ ] Siapkan video demo berdurasi kurang dari lima menit.
- [x] Pastikan demo memperlihatkan alur utama menggunakan data Jira yang nyata atau data uji yang representatif. Demo lokal sintetis (`npm run demo`), bukan video atau verifikasi Jira.
- [x] Siapkan deskripsi produk dan kategori submission. Lihat [DEMO.md](DEMO.md).
- [ ] Lengkapi halaman Devpost dengan deskripsi, kategori Apps for Software Teams, repository, tautan instalasi, dan video demo.
- [ ] Periksa kembali seluruh tautan dan akses submission.
- [ ] Submit sebelum 22 Desember 2026, pukul 12:00 PST.

**Kriteria keluar:** aplikasi ter-deploy, dapat diakses oleh juri, dan seluruh persyaratan submission terpenuhi.

---

## Prioritas Implementasi

Prioritas berikut digunakan untuk menjaga ruang lingkup tetap realistis apabila waktu pengerjaan terbatas.

| Prioritas | Cakupan |
|---|---|
| P0 | Fondasi Forge, integrasi Jira, pengambilan issue, workload, kapasitas, overload, dan unassigned work |
| P1 | Rekomendasi redistribusi, dashboard lengkap, pengaturan kapasitas, dan laporan tim |
| P2 | Penyempurnaan visual, fitur tambahan, dan eksplorasi di luar MVP |

Urutan pemotongan fitur jika waktu terbatas:

1. Kurangi penyempurnaan visual yang tidak memengaruhi fungsi utama.
2. Tunda fitur laporan tim lanjutan.
3. Tunda analisis sprint tambahan.
4. Sederhanakan rekomendasi redistribusi sebelum menghapus validasi hasilnya.

Fitur inti yang tidak boleh dihilangkan dari MVP adalah pengambilan data Jira nyata, perhitungan workload, deteksi overload, dan daftar unassigned work.

## Risiko dan Dependensi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Akses situs Jira atau data uji terlambat | Integrasi dan pengujian tertunda | Siapkan proyek dan sprint uji sebelum implementasi integrasi |
| Field Story Points berbeda antarproyek | Perhitungan workload tidak konsisten | Deteksi field dan sediakan override manual |
| Permission Jira tidak mencukupi | Data proyek atau sprint tidak dapat diakses | Uji scope dan izin pengguna sejak tahap integrasi |
| API Jira terkena rate limit | Pengambilan data terhenti atau parsial | Tangani HTTP 429 dan batasi permintaan |
| Paginasi tidak ditangani | Data workload tidak lengkap | Uji pengambilan seluruh halaman dan tampilkan status data parsial |
| Forge CLI dan versi Node.js tidak kompatibel | Perintah development atau deployment gagal | Gunakan Node.js 22 atau 24 sesuai dukungan Forge CLI |
| Waktu implementasi terbatas | Fitur MVP tidak selesai | Dahulukan P0 dan tunda fitur P2 |

## Aturan Pemeliharaan Task

- Checklist hanya boleh dicentang setelah verifikasi selesai.
- Catat tanggal, lingkungan, perintah, hasil, dan referensi bukti di `CONTEXT.md`.
- Jika implementasi berubah, perbarui task dan dokumentasi terkait.
- Jangan menandai fitur selesai hanya karena komponen UI, tipe data, atau resolver sudah dibuat.
- Pisahkan status implementasi, pengujian lokal, dan verifikasi runtime di Jira.
- Perubahan scope atau keputusan teknis yang berdampak pada arsitektur harus dicatat di `DECISIONS.md`.

## Dokumen Terkait

- [README.md](../README.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [REQUIREMENTS.md](REQUIREMENTS.md)
- [SPECIFICATION.md](SPECIFICATION.md)
- [CONTEXT.md](CONTEXT.md)
- [DECISIONS.md](DECISIONS.md)
- [COMPLIANCE.md](COMPLIANCE.md)
- [SETUP.md](SETUP.md)
- [TEAM.md](TEAM.md)
- [AGENT.md](../AGENT.md)
