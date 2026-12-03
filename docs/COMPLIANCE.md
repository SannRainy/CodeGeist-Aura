# Codegeist 2026 Compliance

Dokumen ini mencatat persyaratan Codegeist 2026, kesesuaian Codegeist-Aura, status pemenuhan, dan bukti yang harus disiapkan sebelum submission.

Referensi utama:
- https://codegeist2026.devpost.com/
- https://codegeist2026.devpost.com/rules
- https://developer.atlassian.com/platform/forge/

Tanggal pemeriksaan: 1 Desember 2026. **Diperbarui 3 Desember 2026** berdasarkan audit Stage 7d/7e dan status aktual repository.

Aturan resmi Codegeist dapat berubah. Periksa kembali halaman rules sebelum submission. Jika terdapat perbedaan antara dokumen internal ini dan aturan resmi, aturan resmi yang berlaku.

## 1. Persyaratan Kompetisi

| Persyaratan | Ketentuan | Status Codegeist-Aura |
|---|---|---|
| Platform | Aplikasi harus dibangun menggunakan Atlassian Forge | Terpenuhi pada level scaffold dan deployment development |
| Integrasi Atlassian | Mengintegrasikan minimal satu produk atau kapabilitas Atlassian | Terpenuhi — Jira Global Page + integrasi data Jira (project, board, sprint, issue, field) terverifikasi live Tahap 3–6 |
| Kategori | Memilih satu kategori utama | Target: Apps for Software Teams |
| Fungsionalitas | Dapat di-install dan diuji pada environment juri | Terpenuhi pada environment development; installation link untuk juri belum disiapkan |
| Video demonstrasi | Video YouTube publik dengan durasi kurang dari 5 menit | Belum dibuat |
| Materi submission | Seluruh materi berbahasa Inggris atau disertai terjemahan Inggris | Belum diverifikasi |
| Instruksi pengujian | Menyediakan instruksi konfigurasi dan penggunaan untuk juri | Dokumentasi internal tersedia; instruksi final submission belum disiapkan |
| Deskripsi proyek | Menjelaskan fitur, fungsi, dan teknologi yang digunakan | Belum final |
| Orisinalitas | Karya harus memenuhi ketentuan kepemilikan dan hak kekayaan intelektual | Perlu pemeriksaan akhir |
| Kesiapan aplikasi | Aplikasi harus berjalan konsisten sesuai demonstrasi dan deskripsi | Tahap 3–6 terverifikasi live pada development (v3.0.0–v3.12.0); deployment production dan verifikasi final juri belum dilakukan |

Status di atas membedakan keberhasilan teknis awal dari pemenuhan persyaratan submission. Deployment development tidak otomatis berarti aplikasi siap diuji oleh juri.

## 2. Jadwal Kompetisi

| Peristiwa | Jadwal |
|---|---|
| Periode registrasi | 27 Oktober – 22 Desember 2026 |
| Deadline submission | 22 Desember 2026, 12:00 PM PST |
| Periode penjurian | 5 Januari – 3 Februari 2027 |
| Pengumuman pemenang | Sekitar 15 Februari 2027 |

Sumber jadwal: https://codegeist2026.devpost.com/rules

Deadline harus diperlakukan sebagai batas akhir. Tim perlu menyelesaikan implementasi, pengujian, video, dan materi submission sebelum tanggal tersebut.

## 3. Kategori yang Dipilih

**Target kategori: Apps for Software Teams**

Kategori ini ditujukan untuk aplikasi yang membantu tim pengembangan perangkat lunak memperoleh konteks yang lebih baik dalam proses pengembangan dan pengiriman software.

Codegeist-Aura ditujukan untuk engineering team lead yang menggunakan Jira Software.

Kesesuaian konsep:

- Membantu memahami distribusi workload anggota tim.
- Mengidentifikasi anggota yang berpotensi mengalami overload.
- Menampilkan pekerjaan yang belum ditugaskan.
- Memberikan rekomendasi redistribusi pekerjaan berdasarkan kapasitas.
- Menyediakan informasi pendukung keputusan perencanaan sprint.

Kesesuaian konsep tidak otomatis membuktikan kelayakan aplikasi. Fitur tersebut harus benar-benar diimplementasikan, diuji, dan diperlihatkan dalam demonstrasi.

## 4. Bukti Penggunaan Atlassian Forge

Komponen teknis yang menjadi dasar integrasi:

| Komponen | Lokasi | Status |
|---|---|---|
| Forge manifest | `manifest.yml` | Terimplementasi |
| Jira Global Page | `manifest.yml` | Terimplementasi |
| Forge Resolver | `src/index.ts` | Entry dan handler dasar tersedia |
| Custom UI | `static/codegeist-aura/` | Scaffold frontend tersedia |
| Forge Bridge | `static/codegeist-aura/src/services/bridge.ts` | Implementasi tersedia |
| Forge API | Backend `src/` | Terverifikasi — `api.asUser()` pada seluruh request Jira (audit 7d) |
| Forge KVS | `src/storage/settingsStore.ts`, `src/storage/fieldCache.ts` | Terverifikasi — 2 key (`settings:app`, `cache:fields:story-points`); diuji via mock in-memory (7c) dan dipakai live |
| Jira workload retrieval | `src/services/jiraClient.ts`, `jiraService.ts`, `workloadService.ts` | Terimplementasi dan terverifikasi live Tahap 3–6 |
| Deployment development | Forge CLI | Berhasil — v3.0.0–v3.12.0 (Tahap 3–6) |
| Deployment production | Forge CLI | Belum — Stage 8 |
| Instalasi development | Jira | Berhasil |

Identitas aplikasi:

    ari:cloud:ecosystem::app/cc5b2678-e6b4-4031-b6b3-87cd709baa3c

Situs Jira development:

    codegeist-aura.atlassian.net

Keberadaan manifest, resolver, bridge, dan deployment menunjukkan penggunaan Forge secara nyata. Namun, implementasi integrasi data Jira tetap harus dibuktikan melalui fitur yang berjalan.

Referensi dokumentasi:
- https://developer.atlassian.com/platform/forge/
- https://developer.atlassian.com/platform/forge/build-a-custom-ui-app-in-jira/
- https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/

## 5. Persyaratan Teknis dan Keamanan

Prinsip implementasi yang harus dipertahankan:

- Gunakan Atlassian Forge sebagai platform aplikasi.
- Gunakan permission minimum sesuai kebutuhan.
- Pertahankan karakteristik aplikasi read-only terhadap data Jira.
- Jangan menambahkan operasi yang mengubah issue, assignee, sprint, atau data Jira lainnya.
- Jangan menyimpan token dan kredensial secara hardcoded.
- Gunakan mekanisme autentikasi dan otorisasi Forge sesuai konteks pengguna.
- Jangan mengirim data ke layanan eksternal tanpa peninjauan arsitektur dan kepatuhan.
- Pastikan error dan keterbatasan data ditampilkan secara jelas.
- Jangan menyatakan fitur telah berjalan apabila belum diuji.

### Jira access dan endpoint aktual (audit Stage 7d)

Seluruh request Jira menggunakan `api.asUser()` — aplikasi berjalan dalam konteks izin pengguna yang sedang login. `api.asApp()` tidak digunakan. Tidak ada operasi mutasi (POST/PUT/PATCH/DELETE); aplikasi read-only.

| Endpoint | Method | Scope pendukung |
|---|---|---|
| `GET /rest/api/3/project/search` | GET | `read:jira-work`, `read:project:jira` |
| `GET /rest/agile/1.0/board` | GET | `read:board-scope:jira-software`, `read:project:jira` |
| `GET /rest/agile/1.0/board/{boardId}/sprint` | GET | `read:sprint:jira-software` |
| `GET /rest/agile/1.0/sprint/{sprintId}/issue` | GET | `read:sprint:jira-software`, `read:issue-details:jira` |
| `GET /rest/api/3/field` | GET | `read:jira-work` |

### Permission pada manifest

Scope aktif (audit Stage 7d):

| Scope | Bukti penggunaan | Penilaian |
|---|---|---|
| `read:jira-work` | Terpakai — `/field`, `/project/search`, field issue | Diperlukan |
| `read:jira-user` | **Tidak ada** endpoint `/user/*` atau assignable yang dipanggil | Tidak terpakai — penghapusan menunggu keputusan owner |
| `read:jql:jira` | **Tidak ada** call `/search/jql` | Tidak terpakai — penghapusan menunggu keputusan owner |
| `read:issue-details:jira` | Terpakai — field sprint issue | Diperlukan |
| `read:sprint:jira-software` | Terpakai — sprint list + issues | Diperlukan |
| `read:board-scope:jira-software` | Terpakai — board list | Diperlukan |
| `read:project:jira` | Terpakai — project search + filter board | Diperlukan |
| `storage:app` | Terpakai — KVS `settings:app`, `cache:fields:story-points` | Diperlukan |

Kedua scope yang tidak terpakai **masih aktif di `manifest.yml`** — belum dihapus; penghapusan memerlukan keputusan dan persetujuan owner terpisah.

### Storage

- Hanya 2 key KVS: `settings:app` (konfigurasi: mode estimasi per project, kapasitas per sprint, threshold) dan `cache:fields:story-points` (metadata field + timestamp). **Tidak ada data issue/Jira yang dipersist.**
- Model isolasi: Forge KVS di-scope per instalasi aplikasi pada site — settings bersifat shared untuk semua pengguna yang membuka aplikasi (desain konfigurasi tim, ADR-013). Tidak ada klaim isolasi per-user.
- Keterbatasan yang diterima: read-modify-write race multi-user pada `settings:app` (tanpa CAS, ADR-013); ditangani frontend dengan read-fresh → build → save → verifikasi baca-ulang.

### Security posture (hasil audit Stage 7d)

- **Input validation**: `isValidJiraId` (integer positif) untuk boardId/sprintId; `assertSafePathParam` menolak karakter path berbahaya; `projectKeyOrId` hanya ke query param ter-encode.
- **Settings write path**: `sanitizeAppSettings` memvalidasi payload di resolver sebelum KVS write (Stage 7b); key `__proto__`/`constructor`/`prototype` ditolak; payload invalid tidak pernah tersimpan.
- **URL trust chain**: `siteUrl` wajib `https:` + host `*.atlassian.net` tanpa kredensial/port; `browseUrl` dibangun dari origin tepercaya + pola issue key dengan verifikasi id; `IssueLink` memakai `rel="noopener noreferrer"`.
- **XSS**: nol `dangerouslySetInnerHTML`/`innerHTML`/`eval`; data Jira dirender sebagai teks React.
- **Error handling**: tidak ada stack trace ke frontend; `classifyServiceError` menghasilkan pesan UI terkontrol. Risiko Low: body error Jira (maks. 300 char) dapat ikut tampil di banner error — tidak mengandung credential.
- **Secret & egress**: nol hardcoded token/API key; nol `console.*` di `src/` dan `static/`; `permissions.external` tidak ada; nol `fetch`/analytics/telemetry; dependency minimal (`@forge/*`, `react`, `react-dom`, `@forge/bridge`).
- **Temuan terbuka (Low/Info, belum diperbaiki)**: echo error body Jira; `read:jira-user` & `read:jql:jira` tidak terpakai; estimasi negatif tidak di-clamp (Jira tidak mengirim nilai ini dalam praktik); `MAX_PAGES=50` dapat menghasilkan data parsial (sudah ditandai `complete=false` + banner).

Setiap penambahan permission harus memiliki alasan teknis dan melalui review sebelum diterapkan.

Referensi:
- https://developer.atlassian.com/platform/forge/
- https://developer.atlassian.com/cloud/jira/software/scopes-for-oauth-2-3LO-and-forge-apps/

## 6. Bonus Prize

Bonus prize bersifat opsional dan tidak menggantikan persyaratan kategori utama.

| Bonus Prize | Persyaratan Utama | Keputusan Proyek |
|---|---|---|
| Best Agents | Menggunakan modul Rovo Agent atau kapabilitas agent yang ditentukan aturan | Di luar scope saat ini |
| Best app with Atlassian MCP | Mengekspos tools melalui Atlassian MCP menggunakan modul yang ditentukan | Di luar scope saat ini |
| Best apps with Teamwork Graph integration | Menghubungkan atau menggunakan data melalui Teamwork Graph API | Belum direncanakan |
| Best Marketplace published app | Dipublikasikan atau diajukan untuk listing Marketplace | Opsional; bukan target MVP |

Jangan mengklaim kelayakan bonus prize tanpa implementasi dan bukti yang sesuai aturan resmi.

Referensi lengkap:
https://codegeist2026.devpost.com/rules

## 7. Kriteria Penilaian

Submission yang memenuhi persyaratan awal akan dinilai berdasarkan lima kriteria berikut:

| Kriteria | Fokus Evaluasi | Implikasi untuk Codegeist-Aura |
|---|---|---|
| Technological Implementation | Implementasi nyata, berfungsi, dan tidak sekadar demo hardcoded | Integrasi Jira dan perhitungan workload harus berjalan |
| Design | Pengalaman produk yang lengkap dan koheren | Dashboard harus mudah dipahami dan konsisten |
| Potential Impact | Dampak nyata terhadap pengguna dan masalah yang diselesaikan | Tunjukkan bagaimana informasi workload membantu team lead |
| Innovation / Idea | Kebaruan dan perbedaan solusi | Jelaskan nilai tambah analisis distribusi workload |
| Presentation | Kejelasan demonstrasi dan penyampaian solusi | Video harus memperlihatkan alur aplikasi secara end-to-end |

Kelima kriteria memiliki bobot yang sama menurut aturan kompetisi.

Implikasi penting: aplikasi tidak cukup hanya memiliki tampilan menarik. Juri harus dapat mencoba fungsi utama dan melihat hasil yang sesuai dengan deskripsi serta video.

## 8. Checklist Submission

### A. Aplikasi

- [x] Fitur utama telah diimplementasikan. — Tahap 1–6, terverifikasi live development (v3.0.0–v3.12.0)
- [x] Integrasi Jira telah diuji dengan data nyata. — Proyek KAN, sprint, issue nyata (2–3 Des)
- [x] Perhitungan workload dan kapasitas telah diverifikasi. — Tahap 3, live v3.0.0
- [x] Deteksi overload telah diverifikasi. — Tahap 5d, live v3.8.0
- [x] Deteksi pekerjaan belum ditugaskan telah diverifikasi. — Tahap 5d, live v3.8.0
- [x] Rekomendasi redistribusi telah diuji. — Tahap 5d, live v3.8.0 + 41 test
- [x] Pengaturan kapasitas telah diuji. — Editor kapasitas live Tahap 3; Settings panel 6c deployed v3.11.0 (persistensi live per layar belum dicatat)
- [x] Tidak ada operasi yang mengubah data Jira. — Audit 7d: `api.asUser()` tunggal, nol mutasi
- [ ] Aplikasi berhasil di-deploy ke environment yang sesuai. — Development selesai; production = Stage 8
- [ ] Installation link untuk juri tersedia dan dapat digunakan.
- [ ] Aplikasi dapat diuji sesuai instruksi submission.

### B. Dokumentasi dan Materi

- [ ] Deskripsi proyek final dalam bahasa Inggris.
- [ ] Penjelasan penggunaan Atlassian Forge.
- [ ] Instruksi instalasi dan konfigurasi untuk juri.
- [ ] Instruksi pengujian fitur utama.
- [ ] Video demonstrasi berdurasi kurang dari 5 menit.
- [ ] Video diunggah ke YouTube dan dapat diakses publik.
- [ ] Seluruh materi submission berbahasa Inggris atau memiliki terjemahan Inggris.
- [ ] Tautan repository dan dokumentasi diperiksa jika disertakan.

### C. Pemeriksaan Akhir

- [x] Pemeriksaan secret dan kredensial. — Audit 7d: nol secret/credential di repo
- [x] Pemeriksaan permission dan keamanan. — Audit 7d: scope inventory, input validation, egress
- [ ] Pemeriksaan lisensi dependency dan aset.
- [ ] Pemeriksaan kepemilikan serta orisinalitas proyek.
- [ ] Semua tautan submission diuji.
- [ ] Formulir Devpost lengkap.
- [ ] Kategori dan bonus prize dipilih dengan benar.
- [ ] Submission dikirim sebelum deadline.

## 9. Risiko Kepatuhan

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Integrasi Jira belum selesai | Gagal memenuhi ekspektasi aplikasi fungsional | Prioritaskan alur data Jira end-to-end |
| Installation link belum tersedia | Juri tidak dapat menguji aplikasi | Siapkan proses sharing aplikasi Forge |
| Demo tidak sesuai implementasi | Mengurangi kredibilitas submission | Rekam berdasarkan versi aplikasi yang sudah diuji |
| Materi tidak berbahasa Inggris | Tidak memenuhi persyaratan bahasa | Siapkan versi Inggris atau terjemahan |
| Permission berlebihan | Risiko keamanan dan review | Gunakan scope minimum |
| Secret masuk repository | Risiko keamanan dan pelanggaran | Lakukan pemeriksaan sebelum publikasi |
| Klaim fitur tidak akurat | Ketidaksesuaian deskripsi dan aplikasi | Cocokkan dokumentasi dengan bukti aktual |
| Keterlambatan submission | Kehilangan kesempatan mengikuti kompetisi | Selesaikan pekerjaan berdasarkan prioritas TASK.md |

## 10. Orisinalitas dan Hak Kekayaan Intelektual

Sebelum submission, pastikan:

- Proyek memenuhi ketentuan karya asli dalam aturan kompetisi.
- Seluruh anggota tim memahami dan menyetujui kepemilikan hasil pekerjaan.
- Dependency dan aset pihak ketiga digunakan sesuai lisensinya.
- Aset visual, ikon, font, dan materi demonstrasi tidak melanggar hak pihak lain.
- Musik dan materi berhak cipta dalam video hanya digunakan jika memiliki izin yang diperlukan.
- Tidak ada materi rahasia atau data pribadi yang tidak semestinya dimasukkan ke submission.

Ketentuan kepemilikan dan lisensi harus diperiksa berdasarkan aturan resmi Codegeist.

## 11. Sumber Resmi

1. Codegeist 2026 - Homepage:
   https://codegeist2026.devpost.com/

2. Codegeist 2026 - Official Rules:
   https://codegeist2026.devpost.com/rules

3. Atlassian Forge:
   https://developer.atlassian.com/platform/forge/

4. Build a Custom UI App in Jira:
   https://developer.atlassian.com/platform/forge/build-a-custom-ui-app-in-jira/

5. Forge Resolver:
   https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/

6. Jira Software Scopes:
   https://developer.atlassian.com/cloud/jira/software/scopes-for-oauth-2-3LO-and-forge-apps/

7. Jira Software Agile REST API:
   https://developer.atlassian.com/cloud/jira/software/rest/api-group-sprint/

8. Sharing Forge Apps:
   https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app

## 12. Dokumen Terkait

- [README](../README.md)
- [Requirements](REQUIREMENTS.md)
- [Architecture](ARCHITECTURE.md)
- [Specification](SPECIFICATION.md)
- [Task](TASK.md)
- [Context](CONTEXT.md)
- [Team](TEAM.md)
- [Setup](SETUP.md)
- [Decisions](DECISIONS.md)
- [Agent Instructions](../AGENT.md)
