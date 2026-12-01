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

- [ ] Buat `src/services/jiraService.ts` untuk mengambil metadata proyek dan daftar board atau sprint menggunakan Jira REST API.
- [ ] Ambil daftar sprint dari board yang dapat diakses pengguna.
- [ ] Ambil issue dalam sprint melalui `GET /rest/agile/1.0/sprint/{id}/issue`.
- [ ] Tangani paginasi menggunakan parameter `startAt` dan `maxResults`.
- [ ] Ambil metadata field melalui `GET /rest/api/3/field` untuk mendeteksi field Story Points.
- [ ] Ambil informasi pengguna berdasarkan `accountId` untuk menampilkan nama anggota tim.
- [ ] Implementasikan resolver `getBootstrap` untuk mengembalikan proyek dan sprint yang dapat diakses pengguna.
- [ ] Implementasikan resolver `getSprintIssues` untuk mengambil issue dari sprint terpilih.
- [ ] Tangani respons Jira 403, 404, dan 429 dengan pesan error yang dapat dipahami frontend.
- [ ] Pastikan akses Jira menggunakan konteks pengguna yang sesuai dan tidak melewati izin Jira.
- [ ] Catat contoh respons Jira yang telah disanitasi di `CONTEXT.md`.

**Kriteria keluar:** aplikasi dapat mengambil proyek, sprint, anggota, dan issue dari Jira secara nyata melalui resolver.

## Tahap 3 — Capacity & Workload Calculation

- [ ] Implementasikan resolusi mode estimasi per proyek.
- [ ] Prioritaskan Story Points, kemudian `timeoriginalestimate`, lalu jumlah issue sebagai fallback.
- [ ] Deteksi field Story Points secara otomatis dan sediakan override manual untuk field `customfield_*`.
- [ ] Hitung workload berdasarkan issue yang belum selesai dan memiliki assignee.
- [ ] Pisahkan issue tanpa assignee dari workload anggota.
- [ ] Ambil kapasitas anggota dari Forge KVS.
- [ ] Sediakan nilai kapasitas awal yang disarankan apabila konfigurasi belum tersedia.
- [ ] Tandai kapasitas default yang belum dikonfirmasi sebagai nilai saran (`isSuggested`).
- [ ] Hitung utilisasi dengan rumus `workload / capacity * 100`.
- [ ] Gunakan fungsi bersama di `src/shared/calculations.ts` untuk klasifikasi utilisasi.
- [ ] Implementasikan resolver `getSprintWorkload` dengan respons bertipe `WorkloadReport`.
- [ ] Sertakan anggota, issue, nilai workload, kapasitas, utilisasi, dan mode estimasi dalam hasil perhitungan.
- [ ] Tambahkan unit test untuk mode estimasi, fallback, kapasitas, dan utilisasi.
- [ ] Catat hasil perhitungan dari sprint uji di `CONTEXT.md`.

**Aturan perhitungan:** satu laporan tidak boleh mencampur Story Points, waktu, dan jumlah issue sebagai satuan workload yang sama.

**Kriteria keluar:** workload dan utilisasi dihitung secara deterministik berdasarkan data Jira nyata dan konfigurasi kapasitas.

## Tahap 4 — Overload & Unassigned Work Detection

- [ ] Deteksi anggota dengan utilisasi yang mencapai atau melewati ambang overload.
- [ ] Gunakan ambang awal 100% dan dukung konfigurasi ambang.
- [ ] Tampilkan daftar issue yang menjadi penyebab overload setiap anggota.
- [ ] Deteksi issue belum selesai yang tidak memiliki assignee dalam cakupan proyek atau sprint.
- [ ] Sertakan issue key, prioritas, estimasi, dan tautan Jira pada daftar unassigned.
- [ ] Tampilkan satuan dan sumber estimasi agar angka workload dapat ditelusuri.
- [ ] Bedakan kondisi overload, mendekati kapasitas, dan masih memiliki kapasitas.
- [ ] Tambahkan unit test untuk ambang batas dan kondisi tanpa assignee.
- [ ] Catat hasil pengujian dan bukti tampilan di `CONTEXT.md`.

**Kriteria keluar:** overload dan unassigned work dapat ditelusuri kembali ke issue Jira yang menjadi sumbernya.

## Tahap 5 — Deterministic Work Redistribution Recommendations

- [ ] Implementasikan algoritma rekomendasi di `src/shared/recommendations.ts`.
- [ ] Gunakan algoritma greedy dengan urutan kandidat yang stabil dan dapat diuji.
- [ ] Prioritaskan issue unassigned yang memenuhi kriteria rekomendasi.
- [ ] Pertimbangkan issue dari anggota overload sebagai kandidat redistribusi.
- [ ] Pilih penerima berdasarkan utilisasi terendah dan kapasitas tersisa.
- [ ] Sertakan `issueKey`, `fromMember`, `toMember`, dan alasan pada setiap rekomendasi.
- [ ] Tampilkan estimasi utilisasi sebelum dan sesudah rekomendasi jika datanya tersedia.
- [ ] Batasi jumlah rekomendasi yang ditampilkan, dengan nilai awal maksimal lima.
- [ ] Pastikan rekomendasi bersifat advisory dan tidak mengubah assignee atau data Jira.
- [ ] Sediakan tautan untuk membuka issue terkait di Jira.
- [ ] Tambahkan unit test determinisme: input yang sama harus menghasilkan output yang sama.
- [ ] Uji kasus ketika tidak ada anggota yang memiliki kapasitas tersisa.
- [ ] Catat contoh output rekomendasi di `CONTEXT.md`.

**Kriteria keluar:** rekomendasi memiliki alasan yang jelas, dapat diuji ulang, dan tidak melakukan mutasi terhadap Jira.

## Tahap 6 — Dashboard, Capacity Settings & Team Reports

- [ ] Implementasikan filter proyek dan sprint.
- [ ] Tampilkan KPI utama pada dashboard.
- [ ] Tampilkan kartu workload setiap anggota.
- [ ] Tampilkan utilization bar dan status kapasitas.
- [ ] Implementasikan visualisasi distribusi workload.
- [ ] Implementasikan tampilan analisis sprint.
- [ ] Implementasikan daftar unassigned work.
- [ ] Implementasikan tampilan rekomendasi redistribusi.
- [ ] Implementasikan laporan ringkas kondisi tim.
- [ ] Implementasikan pengaturan kapasitas per anggota.
- [ ] Simpan konfigurasi kapasitas menggunakan Forge KVS.
- [ ] Sediakan konfigurasi mode estimasi per proyek.
- [ ] Sediakan pengaturan ambang overload.
- [ ] Sediakan tombol untuk menyalin ringkasan laporan tim.
- [ ] Implementasikan loading, empty, error, dan success state.
- [ ] Tampilkan empty state yang menjelaskan kondisi ketika issue tidak memiliki estimasi.
- [ ] Pastikan seluruh informasi workload memiliki sumber dan satuan yang jelas.
- [ ] Catat screenshot setiap layar yang telah berfungsi di `CONTEXT.md`.

**Kriteria keluar:** seluruh layar MVP dapat digunakan dengan data Jira nyata dan menampilkan hasil perhitungan yang konsisten.

## Tahap 7 — Validation, Testing, Security & Compliance

- [ ] Lengkapi unit test untuk calculations, estimation fallback, dan recommendations.
- [ ] Uji sprint kosong.
- [ ] Uji issue tanpa field estimasi.
- [ ] Uji anggota tanpa kapasitas yang dikonfigurasi.
- [ ] Uji pengguna tanpa izin untuk mengakses proyek atau sprint.
- [ ] Uji respons Jira 403, 404, dan 429.
- [ ] Uji paginasi dan jumlah anggota lebih dari 20.
- [ ] Uji konsistensi hasil perhitungan antara frontend dan backend.
- [ ] Jalankan `npm run typecheck`.
- [ ] Jalankan `npm test`.
- [ ] Jalankan `npm run lint`.
- [ ] Jalankan `npm run build`.
- [ ] Jalankan `forge lint`.
- [ ] Catat hasil seluruh pemeriksaan di `CONTEXT.md`.
- [ ] Tinjau permission pada `manifest.yml` agar hanya scope yang diperlukan yang digunakan.
- [ ] Pastikan akses Jira mengikuti izin pengguna dan tidak menggunakan kredensial yang ditanam di source code.
- [ ] Pastikan tidak ada secret atau data sensitif di repository dan log.
- [ ] Tinjau kebutuhan transmisi data eksternal dan pastikan tidak ada egress yang tidak diperlukan.
- [ ] Verifikasi persyaratan Codegeist melalui [COMPLIANCE.md](COMPLIANCE.md).
- [ ] Perbarui dokumentasi apabila implementasi mengubah arsitektur atau keputusan teknis.

**Kriteria keluar:** pemeriksaan otomatis lulus, kasus tepi utama telah diuji, dan tinjauan keamanan serta compliance selesai.

## Tahap 8 — Deployment, Demo & Codegeist Submission

- [ ] Jalankan deployment production menggunakan `forge deploy -e production`.
- [ ] Verifikasi aplikasi pada environment production.
- [ ] Siapkan tautan instalasi aplikasi untuk juri.
- [ ] Pastikan repository GitHub publik tidak memuat secret atau artefak yang tidak seharusnya dibagikan.
- [ ] Lengkapi README dan dokumentasi dalam bahasa Inggris.
- [ ] Siapkan video demo berdurasi kurang dari lima menit.
- [ ] Pastikan demo memperlihatkan alur utama menggunakan data Jira yang nyata atau data uji yang representatif.
- [ ] Siapkan deskripsi produk dan kategori submission.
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
