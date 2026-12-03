# Architecture Decision Records (ADR)

Dokumen ini mencatat keputusan arsitektur dan teknis Codegeist-Aura beserta alasan, alternatif, konsekuensi, dan status implementasinya.

Status ADR:
- **Decided**: keputusan telah disetujui.
- **Implemented**: implementasi telah tersedia dan dapat dibuktikan.
- **Pending**: keputusan telah dibuat, tetapi implementasinya belum selesai atau belum diverifikasi.
- **Open**: keputusan masih memerlukan evaluasi atau persetujuan.

---

## ADR-001: Menggunakan Custom UI (React + TypeScript)

**Status:** Decided — Implemented

### Konteks

Codegeist-Aura memerlukan dashboard dengan tabel, visualisasi workload, navigasi, dan tata letak yang dapat disesuaikan.

### Alternatif

- Forge UI Kit menggunakan `@forge/react`.
- Custom UI menggunakan React dan TypeScript.

### Keputusan

Menggunakan **Forge Custom UI** dengan Vite, React, dan TypeScript.

### Alasan

Custom UI memberikan fleksibilitas lebih besar untuk membangun dashboard, komponen visual, dan interaksi pengguna yang dibutuhkan aplikasi.

Pendekatan ini juga memungkinkan pengembangan frontend menggunakan ekosistem React dan TypeScript.

### Konsekuensi

- Frontend memerlukan proses build tersendiri.
- Hasil build ditempatkan pada `static/codegeist-aura/build/`.
- Integrasi dengan runtime Forge dilakukan melalui Forge Bridge.
- Pengembang harus memperhatikan perbedaan antara Vite development server dan lingkungan Jira.

### Bukti

- Direktori `static/codegeist-aura/` tersedia.
- Frontend menggunakan React, TypeScript, dan Vite.
- Aplikasi berhasil dimuat melalui instalasi Jira development.

---

## ADR-002: Menggunakan Modul `jira:globalPage`

**Status:** Decided — Implemented

### Konteks

Codegeist-Aura dirancang sebagai dashboard untuk engineering team lead yang membutuhkan gambaran workload tim, bukan hanya informasi satu issue.

### Alternatif

- `jira:issuePanel`
- `jira:projectPage`
- `jira:adminPage`
- `jira:globalPage`

### Keputusan

Menggunakan modul **`jira:globalPage`** sebagai titik masuk utama aplikasi.

### Alasan

Global Page menyediakan lokasi akses yang sesuai untuk aplikasi dashboard dan memungkinkan pengguna membuka Codegeist-Aura dari navigasi Jira.

### Konsekuensi

- Aplikasi memiliki halaman utama tersendiri di Jira.
- Pengambilan data tetap harus mengikuti konteks pengguna dan permission yang berlaku.
- Pemilihan proyek dan sprint perlu ditangani oleh aplikasi.

### Bukti

Modul `jira:globalPage` telah dikonfigurasi pada `manifest.yml` dan aplikasi telah di-install pada situs Jira development.

---

## ADR-003: Menggunakan Forge Resolver sebagai Jalur Backend Utama

**Status:** Decided — Pending full integration

### Konteks

Aplikasi memerlukan pengambilan data Jira, pengolahan workload, dan akses ke Forge KVS.

### Alternatif

- Mengambil data Jira langsung dari frontend menggunakan Forge Bridge.
- Menggunakan Forge Resolver sebagai backend.
- Menggunakan backend eksternal.

### Keputusan

Menggunakan **Forge Resolver** sebagai jalur utama komunikasi frontend dan backend.

Pembacaan data Jira direncanakan menggunakan `api.asUser().requestJira()` agar akses mengikuti otorisasi pengguna.

### Alasan

- Logika agregasi dan pemrosesan data lebih mudah dikelola di backend.
- Akses Jira mengikuti identitas dan permission pengguna.
- Pengelolaan penyimpanan dapat dilakukan pada lingkungan Forge.
- Mengurangi kebutuhan layanan backend eksternal.

### Konsekuensi

- Frontend berkomunikasi dengan resolver melalui Forge Bridge.
- Kontrak request dan response perlu dijaga konsistensinya.
- Kegagalan resolver harus ditangani dengan mekanisme error yang jelas.
- Penggunaan `asUser()` harus diverifikasi melalui pengujian integrasi.

### Catatan Implementasi

Entry point resolver dan handler dasar sudah tersedia pada `src/index.ts`.

Integrasi pengambilan data workload Jira belum diimplementasikan. Karena itu, keputusan arsitektur ini belum dapat dianggap selesai secara end-to-end.

---

## ADR-004: Mempertahankan Akses Read-only terhadap Jira

**Status:** Decided — Implemented at manifest level

### Konteks

Fokus MVP adalah analisis workload dan pemberian rekomendasi. Aplikasi tidak perlu mengubah data operasional Jira.

### Alternatif

- Memberikan permission read dan write.
- Memberikan permission read-only.

### Keputusan

Codegeist-Aura menggunakan permission pembacaan Jira saja.

Scope yang saat ini tercantum pada `manifest.yml`:

- `read:jira-work`
- `read:jira-user`
- `read:jql:jira`
- `read:issue-details:jira`
- `read:sprint:jira-software`
- `read:board-scope:jira-software`
- `read:project:jira`

### Alasan

- Meminimalkan risiko perubahan data Jira.
- Menjaga rekomendasi tetap bersifat advisory.
- Mengurangi kebutuhan permission yang tidak diperlukan.
- Mempertahankan batas keamanan aplikasi.

### Konsekuensi

- Aplikasi tidak boleh melakukan assignment otomatis.
- Aplikasi tidak boleh mengubah issue atau sprint.
- Rekomendasi hanya ditampilkan sebagai informasi bagi pengguna.
- Permission harus dievaluasi kembali jika terdapat perubahan kebutuhan.

### Batasan

Keberadaan scope dalam manifest tidak otomatis membuktikan seluruh endpoint dapat diakses. Setiap endpoint harus diuji menggunakan permission yang sesuai.

---

## ADR-005: Strategi Estimasi Workload Bertingkat

**Status:** Decided — Pending implementation

### Konteks

Data estimasi issue Jira dapat berbeda antarproyek dan antarinstalasi. Field Story Points tidak boleh diasumsikan selalu menggunakan ID tertentu seperti `customfield_10016`.

### Alternatif

- Menggunakan Story Points saja.
- Menggunakan Original Time Estimate saja.
- Menggunakan jumlah issue saja.
- Menggunakan strategi estimasi bertingkat.

### Keputusan

Menggunakan prioritas estimasi berikut:

1. Story Points.
2. Original Time Estimate.
3. Jumlah issue sebagai fallback.

Pemilihan field Story Points harus mendukung deteksi metadata atau konfigurasi manual sesuai kebutuhan implementasi.

### Alasan

- Mengakomodasi variasi konfigurasi Jira.
- Mengurangi ketergantungan pada ID custom field tertentu.
- Menyediakan fallback jika data estimasi tidak tersedia.
- Membuat metode estimasi dapat dijelaskan kepada pengguna.

### Konsekuensi

- Mode estimasi harus terlihat pada UI.
- Sistem tidak boleh mencampur satuan Story Points dan waktu.
- Penggunaan jumlah issue sebagai fallback harus diberi penjelasan bahwa ukuran pekerjaan menjadi kurang presisi.
- Data yang tidak tersedia harus ditangani secara eksplisit.

### Catatan

Strategi ini merupakan keputusan desain. Implementasi pengambilan dan pemilihan field estimasi masih harus diselesaikan dan diuji.

---

## ADR-006: Menggunakan Forge KVS untuk Penyimpanan Pengaturan

**Status:** Decided — Pending runtime verification

### Konteks

Aplikasi membutuhkan penyimpanan kapasitas anggota tim dan konfigurasi yang tidak berasal dari data issue Jira.

### Alternatif

- Field kustom Jira.
- Database eksternal.
- Forge KVS.

### Keputusan

Menggunakan **Forge KVS** untuk menyimpan pengaturan aplikasi.

Rancangan key menggunakan identitas konteks yang sesuai, misalnya:

- `capacity:{sprintId}`
- `settings:{key}`

Struktur key dan kebutuhan isolasi data harus disesuaikan dengan model penyimpanan final.

### Alasan

- Merupakan layanan penyimpanan native Forge.
- Menghindari infrastruktur database eksternal.
- Memisahkan konfigurasi aplikasi dari data operasional Jira.
- Sesuai dengan kebutuhan penyimpanan pengaturan MVP.

### Konsekuensi

- Akses penyimpanan dilakukan melalui backend Forge.
- Struktur data perlu memiliki validasi.
- Kegagalan baca dan tulis harus ditangani.
- Isolasi data harus mengikuti konteks instalasi dan pengguna yang sesuai.

### Bukti dan Batasan

Lapisan storage telah tersedia pada `src/storage/settingsStore.ts`.

Pengujian runtime baca-tulis pada instalasi Jira belum diverifikasi sepenuhnya. Karena itu, integrasi KVS belum dinyatakan selesai.

---

## ADR-007: Menggunakan Mesin Rekomendasi Deterministik

**Status:** Decided — Pending implementation

### Konteks

Codegeist-Aura memerlukan rekomendasi redistribusi workload yang dapat dipahami dan dipertanggungjawabkan.

### Alternatif

- Menggunakan LLM eksternal.
- Menggunakan model AI yang berjalan di luar Forge.
- Menggunakan algoritma deterministik.

### Keputusan

Menggunakan **algoritma deterministik** untuk menghasilkan rekomendasi redistribusi workload.

Implementasi direncanakan sebagai fungsi bisnis murni yang terpisah dari Forge dan Jira API.

### Alasan

- Hasil dapat diuji secara konsisten.
- Alasan rekomendasi dapat dijelaskan.
- Tidak membutuhkan layanan AI eksternal.
- Lebih sesuai dengan batas waktu dan scope MVP.
- Mengurangi risiko rekomendasi yang tidak dapat diverifikasi.

### Konsekuensi

- Rekomendasi bergantung pada kualitas data workload dan kapasitas.
- Algoritma perlu mempertimbangkan batas kapasitas dan status pekerjaan.
- Setiap rekomendasi harus memiliki alasan dan bukti pendukung.
- Sistem tidak melakukan perubahan assignment secara otomatis.

### Catatan

Keputusan algoritma telah ditetapkan, tetapi implementasi dan pengujian rekomendasi belum dinyatakan selesai.

---

## ADR-008: Menggunakan Chart.js untuk Visualisasi

**Status:** Decided — Pending implementation verification

### Konteks

Dashboard memerlukan visualisasi distribusi workload dan utilisasi kapasitas anggota tim.

### Alternatif

- Chart.js.
- Visualisasi berbasis SVG.
- Library grafik lain yang kompatibel dengan React.

### Keputusan

Chart.js dipilih sebagai kandidat utama untuk visualisasi frontend, dengan integrasi React melalui `react-chartjs-2`.

### Alasan

- Mendukung berbagai jenis grafik.
- Fleksibel untuk visualisasi dashboard.
- Dapat digunakan pada frontend React.
- Memiliki dokumentasi dan ekosistem yang matang.

### Konsekuensi

- Dependency harus dikelola pada package frontend.
- Komponen grafik harus menangani data kosong dan error.
- Visualisasi harus konsisten dengan desain UI.
- Ukuran bundle dan performa tetap perlu diperhatikan.

### Catatan

Keputusan penggunaan Chart.js perlu diverifikasi terhadap dependency aktual. Jangan menganggap library telah terpasang atau grafik telah diimplementasikan sebelum terdapat bukti pada source code dan hasil build.

---

## ADR-009: Menunda Integrasi Atlassian Teamwork Graph

**Status:** Open — Outside MVP priority

### Konteks

Integrasi Teamwork Graph dapat menjadi peluang pengembangan tambahan, tetapi bukan kebutuhan utama untuk menyelesaikan MVP.

### Alternatif

- Mengintegrasikan Teamwork Graph dalam MVP.
- Melakukan evaluasi terpisah setelah fitur inti selesai.
- Tidak menggunakan Teamwork Graph.

### Keputusan

Integrasi Teamwork Graph tidak menjadi dependensi MVP.

Evaluasi hanya dapat dilakukan setelah seluruh kebutuhan prioritas utama terpenuhi dan akses API telah diverifikasi.

### Alasan

- Menjaga fokus pada fungsi utama workload intelligence.
- Mengurangi risiko integrasi yang belum teruji.
- Menghindari perluasan scope menjelang deadline.
- Tidak menjadikan bonus prize sebagai syarat keberhasilan MVP.

### Konsekuensi

- Tidak ada klaim integrasi Teamwork Graph pada submission.
- Setiap rencana integrasi baru memerlukan evaluasi API, permission, dan manfaat produk.
- Perubahan scope memerlukan persetujuan.

---

## ADR-010: Menggunakan Vitest untuk Unit Testing

**Status:** Decided — Implemented for existing tests

### Konteks

Logika perhitungan dan aturan bisnis perlu diuji tanpa bergantung pada runtime Forge.

### Alternatif

- Jest.
- Vitest.
- Pengujian manual saja.

### Keputusan

Menggunakan **Vitest** untuk pengujian otomatis, terutama pada fungsi bisnis murni.

### Alasan

- Integrasi dengan ekosistem TypeScript dan Vite.
- Dapat menjalankan unit test tanpa runtime Forge.
- Cocok untuk menguji fungsi perhitungan dan aturan bisnis.
- Konfigurasi relatif sederhana.

### Konsekuensi

- Fungsi bisnis harus dipisahkan dari akses eksternal jika memungkinkan.
- Perubahan logika harus disertai pengujian relevan.
- Pengujian integrasi resolver memerlukan mock atau lingkungan Forge yang sesuai.

### Bukti

Unit test pada `tests/calculations.test.ts` telah tersedia dan sebelumnya berhasil dijalankan dengan hasil 8/8 test lulus.

Jumlah dan hasil pengujian harus diperbarui berdasarkan eksekusi terbaru setelah perubahan kode.

---

## ADR-011: Klasifikasi Utilisasi, Kapasitas Saran, dan URL Issue (Stage 4)

**Status:** Decided — Approved by project owner (Stage 4)

### Konteks

Stage 4 mengubah `WorkloadReport` menjadi analisis yang dapat ditindaklanjuti. Beberapa aturan bisnis tidak tertutup secara eksplisit di dokumen sebelumnya dan telah disetujui pemilik proyek.

### Keputusan

1. **Klasifikasi utilisasi.** `on-track` <80%, `watch` 80–<100%, `overloaded` ≥100%, dan **`unknown`** ketika utilisasi tidak tersedia (`utilizationExact === null`, mis. kapasitas ≤0). `unknown` bukan `on-track` — tidak boleh menyiratkan kondisi aman ketika data tidak valid.
2. **Threshold.** Diambil dari `settings.thresholds`; nilai invalid (non-finite, negatif, atau `overload <= watch`) di-sanitize ke `DEFAULT_CLASSIFICATION_THRESHOLDS` (80/100) agar tidak menghasilkan klasifikasi keliru.
3. **Kapasitas saran.** Klasifikasi tetap dihitung dari kapasitas saran tetapi wajib ditandai (`classificationIsSuggested` + label "· saran") — bukan overload aktual terkonfirmasi.
4. **Cakupan unassigned.** Hanya issue unfinished (`isIssueEligible`) dalam sprint terpilih — tidak mengambil project backlog.
5. **URL issue.** Diturunkan dari `self` link response Jira. Self link situs (`*.atlassian.net`) → origin dari self; self link gateway Forge (`api.atlassian.com/ex/jira/{cloudId}/...`, ditemukan saat verifikasi live v3.2.0) → origin dari `siteUrl` yang berasal dari `view.getContext()` Forge dan divalidasi ulang backend (https + `*.atlassian.net`, tanpa kredensial/port). Semua bentuk tetap memerlukan pola path endpoint issue + kecocokan id, ditambah fallback `browseUrlFromSite` (origin tepercaya + pola issue key Jira) ketika self link tidak dapat ditafsirkan. Tanpa `siteUrl` valid → tanpa link, bukan tautan palsu. Navigasi UI memakai `router.open({target: Issue})` native Forge. URL tidak pernah dibentuk dari issue key di frontend. Tidak ada API call atau Forge scope baru.
6. **Presisi utilisasi untuk klasifikasi.** Klasifikasi memakai `utilizationExact` (workload/capacity tanpa pembulatan); `utilizationPercent` tetap dibulatkan 1 desimal khusus tampilan UI. Koreksi audit Stage 4.
7. **Batas Stage 4/5.** Stage 4 tidak mencakup rekomendasi redistribusi; algoritma greedy tetap Tahap 5.

### Alasan

- Menghindari kesimpulan overload yang tidak berdasar data valid.
- Menjaga transparansi antara kapasitas aktual dan kapasitas estimasi.
- Mematuhi prinsip read-only dan minimisasi scope Forge.
- Memisahkan deteksi dari rekomendasi sesuai `docs/TASK.md`.

### Konsekuensi

- `classifyUtilization` di `calculations.ts` mempertahankan semantik Stage 3 (null → `on-track`); pemetaan null → `unknown` dilakukan di `analysis.ts`.
- `JiraIssueRecord` memiliki `browseUrl?` opsional; UI harus menangani ketiadaannya.
- `MemberWorkload` membawa `issues` (record lengkap) untuk evidence tanpa fetch tambahan, dan `utilizationExact` untuk klasifikasi presisi.

---

## ADR-012: Algoritma Rekomendasi Redistribusi (Stage 5)

**Status:** Decided — Approved by project owner (Stage 5, FINAL v4)

### Konteks

Stage 5 menambahkan rekomendasi redistribusi workload yang deterministik di atas `SprintAnalysis` Stage 4. Owner menetapkan aturan algoritma melalui beberapa ronde audit perencanaan; seluruh keputusan berikut telah disetujui dan diimplementasikan di `src/shared/recommendations.ts`.

### Keputusan

1. **Satu urutan untuk evaluasi dan tampilan.** Urutan kandidat sekaligus menjadi urutan `recommendations[]` yang ditampilkan — tidak ada ranking atau sorting ulang setelah simulasi.
2. **Prioritas kandidat.** Issue unassigned unfinished diproses lebih dahulu (`fromMember: null`, rekomendasi penempatan), kemudian issue dari anggota `classification === 'overloaded'`. Watch/on-track bukan sumber.
3. **Urutan dalam grup.** `estimateValue` descending, lalu `issueKey` ascending; `estimateValue` null/non-finite/≤0 diurutkan terendah dan dicatat `skipped 'tanpa-estimasi'`.
4. **`maxRecommendations` = batas penerimaan.** Default 5; iterasi `break` setelah jumlah rekomendasi berhasil mencapai batas. Kandidat yang belum dievaluasi tidak masuk `skipped` dan tidak memengaruhi simulasi.
5. **Validasi sumber per kandidat.** Sebelum issue dari anggota overloaded dievaluasi, proyeksi utilisasi sumber saat itu dicek; jika `< overloadPercent` → `skipped 'sumber-tidak-lagi-overload'` (dicatat eksplisit, bukan di-drop diam-diam).
6. **Simulasi berurutan.** `projWorkload` per anggota diperbarui dua arah tiap rekomendasi diterima; before/after utilization direkam pada state simulasi tepat saat rekomendasi dibuat.
7. **Penerima.** `capacity > 0` valid, bukan anggota sumber itu sendiri, dan utilisasi proyeksi setelah pemindahan `< overloadPercent` (presisi penuh). Pilihan: `utilAfter` terendah, tie-break `accountId` asc. Anggota yang sebelumnya menjadi sumber boleh menjadi penerima jika proyeksi terbaru memenuhi syarat.
8. **Kapasitas saran sebagai penerima.** Diizinkan tetapi selalu ditandai (`recipientCapacityIsSuggested`, `involvesSuggestedCapacity`, label "· kapasitas saran" pada reason/UI) — tidak disebut kapasitas aktual atau overload terkonfirmasi. Anti-overload tetap memakai angka kapasitas yang sama dengan simulasi.
9. **`partialData`.** `analysis.complete === false` → `partialData: true`; rekomendasi tetap ditampilkan dengan banner peringatan data parsial — tidak dibatasi atau dibuang.
10. **Advisory read-only.** Tidak ada mutasi assignee/data Jira; perubahan dilakukan manual oleh pengguna. UI menampilkan disclaimer sesuai SPEC 4.4.
11. **Unit estimasi.** Semua `estimateValue` berada dalam unit mode laporan (`estimationUnit`); tidak ada pencampuran satuan.

### Alasan

- Urutan tunggal evaluasi=tampilan menghilangkan ambiguitas prioritas unassigned dan membuat `maxRecommendations` berlaku pada hasil yang benar-benar ditampilkan.
- Validasi sumber per kandidat mencegah rekomendasi berlebih dari anggota yang sudah turun di bawah ambang — sesuai maksud "anggota overload" sebagai sumber.
- `skipped` eksplisit menjaga transparansi: setiap kandidat yang dievaluasi terakuntansi dengan alasan spesifik.
- Kapasitas saran tetap dipakai karena merupakan estimasi beban riil tim; penanda mencegah kesimpulan yang terlalu kuat.
- Data parsial tetap ditampilkan karena membatasi akan menyembunyikan nilai analisis; banner menjaga agar tidak diklaim lengkap.

### Konsekuensi

- `RecommendationReport` memuat `recommendations` (urutan penerimaan), `skipped` + `SKIPPED_REASON_LABEL`, `partialData`, `maxRecommendations`, `estimationUnit`.
- `estimateValue` non-finite (NaN/±Infinity) diperlakukan `tanpa-estimasi` melalui `Number.isFinite` eksplisit — hasil audit hardening.
- Resolver `getSprintRecommendations` menerima `maxRecommendations` opsional dari payload (divalidasi di service; non-number diabaikan).
- Sumber kandidat `overloaded`-saja berarti anggota `watch` tidak pernah direkomendasikan sebagai sumber — keputusan disengaja sesuai checklist TASK.md.

---

## ADR-013: App Shell, Shared Context, dan Fitur Stage 6 (Dashboard, Settings, Team Report)

**Status:** Decided — Approved by project owner (Stage 6 scope lock + persetujuan per substage 6a–6e)

### Konteks

Stage 6 mengubah aplikasi dari satu halaman panjang menjadi multi-view: Dashboard, Analisis Sprint, Tugas Belum Ditugaskan, Rekomendasi, Laporan Tim, dan Pengaturan. Owner menyetujui scope dan keputusan desain melalui scope lock, kemudian menyetujui implementasi per substage (6a–6e) dengan audit terbatas di antaranya.

### Keputusan

1. **View-switcher berbasis state, tanpa URL routing.** `App.tsx` memegang `activeView` dan me-render view secara kondisional (unmount/remount → fetch ulang otomatis). Forge global page tidak memiliki router path; state switch sudah cukup.
2. **Satu `SprintContext` global.** `projectKey`/`boardId`/`sprintId` + loader cascade diangkat dari `JiraExplorer` ke `App.tsx`; `ContextSelector` adalah satu-satunya selector. Semua view sprint-dependent memakai `sprintId` dari konteks — tidak ada selector duplikat.
3. **Board non-scrum tetap didukung.** `supportsSprintAnalysis` mencegah `getSprints`; sprint select disabled dengan opsi "Tidak didukung board ini"; view sprint-dependent menampilkan placeholder "pilih board Scrum + sprint".
4. **Race protection standar `cancelled` flag** pada seluruh effect async (App cascade, selector issue, Dashboard, TeamReport, SettingsPanel analysis) + `sprintIdRef` guard untuk refresh pasca-simpan — respons request lama tidak menimpa state terbaru.
5. **Dashboard = agregasi murni `SprintAnalysis`.** `buildDashboardSummary` (`src/shared/dashboard.ts`) hanya memetakan field Stage 3–4; average utilisasi hanya dari `utilizationExact !== null` (presisi penuh, bukan pembulatan tampilan), denominator ditampilkan, kosong → `null` (bukan 0%). Visualisasi CSS/div bars dengan marker referensi 100% — tanpa Chart.js/dependency baru (keputusan owner).
6. **Settings via helper pure `settingsOps.ts`.** `setCapacityOverride` (validasi finite >0 → null jika invalid), `setEstimationMode` (null = auto/hapus config; `storyPointsFieldId` preserved), `setThresholds` (aturan identik `sanitizeThresholds`). Frontend selalu `getSettings()` fresh → build → `setSettings` → verifikasi baca-ulang (read-modify-write; KVS tanpa CAS — risiko lost-update multi-session diterima sebagai keterbatasan terdokumentasi).
7. **Mode estimasi dikunci `projectId`.** `settings.estimation` memakai Jira project id — UI me-resolve `JiraProject.id` via konteks; konsisten dengan `workload.ts` yang membaca `issue.projectId`.
8. **Team Report = generator deterministik.** `buildReportText(analysis, ctx, generatedAt)` pure; `generatedAt` parameter eksplisit (tidak ada waktu sistem tersembunyi); metrik via `buildDashboardSummary` (nol perhitungan baru); `complete === false` tetap menghasilkan laporan dengan penanda PARSIAL eksplisit di teks — kebijakan khusus Team Report, tidak mengubah Stage 5.
9. **Copy Summary berjenjang.** `navigator.clipboard.writeText` → fallback `execCommand('copy')` → state `manual` dengan `<pre>` selectable — aman untuk iframe Forge; `copyState` di-reset per pergantian sprint.
10. **Nilai kapasitas nol tidak diizinkan** — konsisten kontrak Stage 3 (`capacity > 0` disyaratkan; ≤0 fallback suggested). "Tanpa kapasitas" diekspresikan lewat Reset ke saran, bukan 0.

### Alasan

- Satu konteks sprint menjamin Dashboard, Analisis, Rekomendasi, Pengaturan, dan Laporan selalu membaca sprint yang sama — sesuai requirement "konteks proyek dan sprint yang sama".
- Pure helper + test membuat seluruh logika baru dapat diverifikasi tanpa infrastructure komponen (repo tidak memiliki component-test infra; dependency baru dilarang).
- Read-modify-write KVS dipertahankan karena atomic CAS resolver baru tidak diperlukan untuk single-user Forge app dan akan menambah kompleksitas tanpa manfaat terukur.
- Generator laporan dengan timestamp eksplisit menjaga determinisme test sambil tetap memberi waktu pembuatan yang akurat.

### Konsekuensi

- File baru Stage 6: `sprintContext.ts`, `ContextSelector.tsx`, `PlaceholderView.tsx`, `UnassignedIssueList.tsx`, `UnassignedPanel.tsx`, `Dashboard.tsx`, `SettingsPanel.tsx`, `TeamReport.tsx` (frontend); `sprintSelection.ts`, `dashboard.ts`, `reportText.ts` + ekstensi `settingsOps.ts` (shared).
- Nol resolver/bridge/manifest/storage-schema baru — seluruh data dari `getSprintAnalysis` + `getSettings`/`setSettings` existing.
- Test suite tumbuh 210 → 249 (14 file); seluruh test Stage 1–5 tetap PASS.
- Deploy development v3.9.0 → v3.12.0 oleh owner; 6a diverifikasi live eksplisit, 6b–6d diimplementasikan+deploy dengan persetujuan owner; screenshot per layar belum dicatat.

---

## ADR-014: Validasi Server-side, Error Mapping Murni, dan Postur Keamanan Stage 7

**Status:** Decided — Approved by project owner (persetujuan per substage 7a–7e)

### Konteks

Audit baseline Stage 7 menemukan celah: `setSettings` menyimpan payload apa adanya ke KVS tanpa validasi server-side (mode estimasi malformed bisa masuk storage), status error Jira dipetakan di dalam `jiraClient` yang sulit diuji langsung, dan belum ada coverage edge/scale serta audit keamanan/permission formal. Owner menyetujui perbaikan bertahap 7a–7e.

### Keputusan

1. **Error mapping dipindahkan ke pure helper.** `classifyJiraStatus` di `src/shared/jiraErrors.ts` memetakan status HTTP → kode error (`401/403`→permission, `404`→not-found, `429`→rate-limited, lainnya→`jira-api-error`). `JiraApiError` menurunkan `code` dari `status` bila code tidak diberikan; `classifyServiceError` tetap menjadi satu-satunya pemetaan error→UI.
2. **Tidak ada retry/backoff untuk 429.** Respons `rate-limited` ditampilkan apa adanya; retry menjadi tanggung jawab pengguna. Konsisten dengan model Forge function per-invoke dan menghindari retry storm.
3. **Settings divalidasi server-side sebelum write.** `sanitizeAppSettings` (pure, `settingsOps.ts`) memvalidasi seluruh payload — estimation mode, capacity (>0 finite atau null), thresholds (finite ≥0), key prototype-pollution (`__proto__`/`constructor`/`prototype`) — dan melempar error untuk payload invalid. `setSettings` resolver menolak payload invalid **sebelum** `saveSettings`.
4. **`loadSettings` men-sanitasi data tersimpan.** Data KVS yang malformed/kortup jatuh ke `defaultSettings()` (fallback, bukan error); kegagalan baca KVS sendiri tetap dipropagasikan sebagai error storage — dibedakan dari data invalid.
5. **Coverage edge/scale ditambah tanpa mengubah algoritma.** `edgeCases.test.ts` (27 anggota, sprint tidak biasa, estimasi edge) + `settingsStore.test.ts` (KVS mock in-memory) + test recommendation edge. Nul perubahan perilaku produksi pada 7c.
6. **Seluruh scope manifest dipertahankan.** Audit 7d mengidentifikasi `read:jira-user` dan `read:jql:jira` tidak terpakai, tetapi penghapusan memerlukan keputusan owner terpisah — manifest tidak diubah selama Stage 7.
7. **Temuan Low/Info tidak diperbaiki dalam Stage 7.** Echo error body Jira (300 char) dan estimasi negatif yang tidak di-clamp tetap sebagai temuan terdokumentasi, bukan perubahan perilaku yang disetujui diam-diam.

### Alasan

- Validasi di resolver (bukan hanya frontend) menutup jalur bypass — frontend bisa dipalsukan atau diakses langsung via invoke.
- Pure helper membuat seluruh mapping error dapat diuji tanpa mock `@forge/api`, selaras prinsip business logic terpisah dari platform.
- Fallback defaults untuk data KVS korup mencegah satu payload rusak melumpuhkan seluruh aplikasi; propagasi error KVS menjaga kegagalan infrastruktur tetap terlihat.
- Menjaga scope yang tidak terpakai (daripada menghapus sepihak) menghormati boundary permission yang memerlukan approval eksplisit.

### Konsekuensi

- File berubah Stage 7: `src/shared/jiraErrors.ts`, `src/services/jiraClient.ts`, `src/index.ts`, `src/storage/settingsStore.ts`, `src/shared/settingsOps.ts`; test: `jiraErrors.test.ts`, `jiraService.test.ts`, `settingsOps.test.ts`, `workload.test.ts`, `edgeCases.test.ts` (baru), `settingsStore.test.ts` (baru), `recommendations.test.ts`.
- Test suite tumbuh 249 → 299 (16 file); seluruh test Stage 1–6 tetap PASS.
- `setSettings` kini dapat menolak payload yang sebelumnya diterima — breaking change internal yang disengaja dan terdokumentasi; UI tidak mengirim payload invalid.
- Tanpa deploy Stage 7; kode baru akan ikut deploy berikutnya (Stage 8).

---

## 11. Keputusan Umum yang Berlaku

Selain ADR di atas, seluruh pengembangan mengikuti prinsip berikut:

### 11.1 Tidak Mengubah Data Jira

Codegeist-Aura merupakan aplikasi analitik read-only. Rekomendasi tidak boleh mengeksekusi perubahan pada issue, assignee, sprint, atau data Jira lainnya.

### 11.2 Tidak Menggunakan Backend Eksternal untuk MVP

Pemrosesan aplikasi dirancang menggunakan Atlassian Forge. Penambahan layanan eksternal memerlukan evaluasi dan persetujuan arsitektur.

### 11.3 Memisahkan Logika Bisnis dari Integrasi

Perhitungan workload, utilisasi, dan rekomendasi sebaiknya berada pada modul yang dapat diuji secara independen.

### 11.4 Mengutamakan Bukti Implementasi

Keputusan desain tidak boleh dilaporkan sebagai fitur selesai tanpa bukti berupa source code, hasil pengujian, atau verifikasi pada lingkungan yang relevan.

### 11.5 Menjaga Scope MVP

Fitur tambahan tidak boleh menghambat penyelesaian kebutuhan utama yang telah disetujui dalam `docs/REQUIREMENTS.md` dan `docs/TASK.md`.

---

## 12. Risiko dan Hal yang Perlu Diverifikasi

| No. | Risiko atau Pertanyaan | Tindakan |
|---|---|---|
| 1 | Kompatibilitas Node.js | Gunakan Node.js 22.x atau 24.x yang didukung Forge CLI 16 |
| 2 | Sinkronisasi proyek melalui OneDrive | Periksa masalah file watching atau bundling jika muncul |
| 3 | Kesesuaian permission Jira | Uji endpoint menggunakan permission pada manifest |
| 4 | Ketersediaan data sprint | Pastikan situs development memiliki data pengujian |
| 5 | Paginasi Agile API | Verifikasi mekanisme paginasi endpoint yang digunakan |
| 6 | Field Story Points | Periksa metadata field dan variasi konfigurasi Jira |
| 7 | Forge KVS | Uji operasi baca dan tulis pada instalasi development |
| 8 | Rekomendasi workload | Uji algoritma menggunakan skenario kapasitas dan workload |
| 9 | Chart.js | Periksa dependency dan implementasi aktual |
| 10 | Teamwork Graph | Evaluasi hanya jika scope utama selesai dan ada persetujuan |

---

## 13. Prosedur Perubahan Keputusan

Setiap perubahan arsitektur atau teknologi harus:

1. Menjelaskan masalah atau kebutuhan yang mendasari perubahan.
2. Menyebutkan alternatif yang dipertimbangkan.
3. Menjelaskan alasan pemilihan solusi.
4. Mengidentifikasi dampak terhadap implementasi dan dokumentasi.
5. Mendapatkan persetujuan sebelum perubahan besar diterapkan.
6. Memperbarui ADR yang relevan.
7. Memperbarui `docs/ARCHITECTURE.md`, `docs/TASK.md`, dan `docs/CONTEXT.md` jika terdampak.

Keputusan yang sudah tidak berlaku harus tetap tercatat sebagai riwayat, bukan dihapus tanpa penjelasan.

---

## 14. Dokumen Terkait

- [README](../README.md)
- [Requirements](REQUIREMENTS.md)
- [Architecture](ARCHITECTURE.md)
- [Specification](SPECIFICATION.md)
- [Task](TASK.md)
- [Context](CONTEXT.md)
- [Team](TEAM.md)
- [Compliance](COMPLIANCE.md)
- [Setup](SETUP.md)
- [Agent Instructions](../AGENT.md)
