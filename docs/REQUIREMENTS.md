# TeamBalance — Kebutuhan Produk

## 1. Pengguna Target

| Persona | Deskripsi |
|---|---|
| **Tech Lead Engineering / Scrum Master** (utama) | Mengelola perencanaan sprint dan cek tengah sprint; membutuhkan visibilitas beban kerja yang cepat dan tepercaya. |
| **Engineering Manager** (sekunder) | Meninjau kesehatan tim antar-sprint; menggunakan Laporan Tim. |
| **Individual contributor** (tersier) | Dapat melihat dasbor untuk memahami bebannya dibandingkan kapasitas. |

## 2. User Story

### Ringkasan Beban Kerja
- Sebagai tech lead, saya ingin melihat total beban kerja setiap anggota tim untuk sebuah sprint agar dapat melihat ketidakseimbangan sekilas.
- Sebagai tech lead, saya ingin memfilter berdasarkan proyek dan sprint Jira agar hanya melihat pekerjaan yang relevan.
- Sebagai tech lead, saya ingin melihat utilisasi sebagai persentase kapasitas terkonfigurasi agar "kelebihan beban" terdefinisi, bukan ditebak.

### Deteksi Beban Berlebih
- Sebagai tech lead, saya ingin anggota yang melebihi kapasitas ditandai otomatis agar tidak ada yang terlewat.
- Sebagai tech lead, saya ingin melihat *isu-isu mana* yang berkontribusi pada beban berlebih agar dapat mengambil keputusan redistribusi yang tepat.

### Pekerjaan Belum Ditugaskan
- Sebagai tech lead, saya ingin daftar isu belum selesai tanpa assignee dalam cakupan tertentu agar tidak ada pekerjaan yang terlewat.
- Sebagai tech lead, saya ingin prioritas dan estimasi ditampilkan untuk setiap isu belum ditugaskan agar dapat triase dengan cepat.
- Sebagai pengguna, saya ingin membuka isu Jira asli dari daftar agar dapat langsung menindaklanjuti.

### Analisis Sprint
- Sebagai tech lead, saya ingin tampilan distribusi beban kerja di seluruh sprint agar dapat melihat konsentrasi vs. penyebaran.
- Sebagai tech lead, saya ingin risiko ketidakseimbangan disorot (misalnya satu orang memegang >X% total beban).

### Rekomendasi Cerdas
- Sebagai tech lead, saya ingin saran redistribusi deterministik dengan alasan dalam bahasa sederhana agar dapat mengevaluasi dan menyetujui pemindahan sendiri.
- Sebagai pengguna, saya ingin jaminan bahwa aplikasi tidak pernah mengubah assignee isu secara otomatis.

### Pengaturan Kapasitas
- Sebagai pengguna berwenang, saya ingin mengatur kapasitas setiap anggota per sprint (dalam points atau jam) karena ketersediaan berbeda (cuti, paruh waktu, rapat).
- Sebagai pengguna, saya ingin membedakan dengan jelas kapasitas terkonfigurasi dari beban kerja yang berasal dari Jira.

### Laporan Tim
- Sebagai tech lead, saya ingin laporan ringkas (jumlah beban berlebih, jumlah isu belum ditugaskan, statistik utilisasi, temuan penting) untuk dibagikan di standup atau sprint review.

## 3. Kebutuhan Fungsional

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-1 | Mengambil isu untuk proyek + sprint Jira terpilih melalui Jira REST/Agile API | P0 |
| FR-2 | Menghitung beban kerja per anggota menggunakan strategi estimasi yang dapat dikonfigurasi (Story Points → estimasi waktu → jumlah isu sebagai cadangan) | P0 |
| FR-3 | Menampilkan dasbor beban kerja: anggota, total, utilisasi %, grafik distribusi | P0 |
| FR-4 | Mendeteksi dan menjelaskan beban berlebih (anggota > ambang kapasitas) dengan daftar isu penyebab | P0 |
| FR-5 | Mendaftar isu belum selesai tanpa assignee beserta prioritas, estimasi, sprint; deep-link ke isu Jira | P0 |
| FR-6 | Memungkinkan filter berdasarkan proyek dan sprint (sprint aktif + mendatang jika memungkinkan) | P0 |
| FR-7 | Tampilan analisis sprint: perbandingan per anggota, sorotan ketidakseimbangan | P1 |
| FR-8 | Menghasilkan rekomendasi redistribusi deterministik dengan alasan | P1 |
| FR-9 | Menyimpan pengaturan kapasitas per anggota di Forge Storage; dapat diedit oleh pengguna berwenang | P1 |
| FR-10 | Tampilan laporan ringkas tim | P1 |
| FR-11 | Status kosong/loading/error untuk semua tampilan; penanganan kolom estimasi yang hilang secara graceful | P0 |
| FR-12 | Setiap isu yang didaftar ditautkan kembali ke halaman isu Jira-nya | P0 |

## 4. Kebutuhan Non-Fungsional

- **Kinerja**: dasbor termuat dalam < 5 detik untuk tim ≤ 20 anggota dan sprint ≤ 500 isu; paginasi pemanggilan Jira API.
- **Keamanan**: tidak ada kredensial di frontend; semua akses Jira melalui bridge/resolver Forge dengan scope yang dideklarasikan; menghormati izin Jira pengguna yang sedang melihat.
- **Privasi**: akses baca-saja ke data isu; tidak ada pengiriman data ke layanan eksternal; tidak ada telemetri di luar default Forge.
- **Keandalan**: menangani error Jira API (403/404/429) dengan pesan UI yang jelas; mudah di-retry.
- **Maintainability**: TypeScript strict; modul perhitungan murni yang teruji unit; komponen modular.
- **Kompatibilitas**: khusus Jira Cloud (Forge). Bekerja pada proyek Jira Software mana pun yang menggunakan sprint.

## 5. Model Perhitungan Beban Kerja

**Strategi estimasi (per proyek, dapat dikonfigurasi):**

1. **Story Points** — digunakan ketika kolom story points terdeteksi atau dikonfigurasi manual. Kolom *tidak pernah diasumsikan*; aplikasi menemukan kandidat melalui metadata field Jira atau menerima override manual `customfield_*`.
2. **Estimasi waktu** — `timeoriginalestimate` (detik → jam) ketika dikonfigurasi.
3. **Jumlah isu** — setiap isu belum selesai = 1 unit; diberi label jelas "Jumlah isu (tanpa estimasi)".

**Beban kerja per anggota** = Σ unit estimasi isu belum selesai yang ditugaskan ke anggota tersebut, dalam cakupan proyek+sprint terpilih.

**Utilisasi %** = beban kerja ÷ kapasitas × 100. Kapasitas dikonfigurasi pengguna per anggota per periode sprint (default: saran pembagian merata, dapat diedit).

**Beban berlebih** = utilisasi ≥ ambang (default 100%, dapat dikonfigurasi). Sub-status: `on-track` (< 80%), `watch` (80–100%), `overloaded` (≥ 100%).

**Provenance data**: setiap angka di layar dapat ditelusuri ke isu Jira atau kapasitas yang dikonfigurasi pengguna; mode estimasi yang digunakan selalu ditampilkan di UI.

## 6. Kriteria Penerimaan MVP

- [ ] Aplikasi terinstal di situs Jira Cloud melalui tautan deployment Forge.
- [ ] Dasbor menampilkan anggota/isu nyata dari situs Jira terhubung — tanpa data mock.
- [ ] Deteksi beban berlebih mencantumkan isu-isu penyebab untuk setiap anggota yang overload.
- [ ] Daftar isu belum ditugaskan berfungsi dan menaut ke Jira.
- [ ] Kapasitas dapat dikonfigurasi dan tersimpan antar-reload.
- [ ] Rekomendasi deterministik, dijelaskan, dan tidak pernah mengubah Jira.
- [ ] Menangani proyek tanpa estimasi terkonfigurasi (cadangan jumlah) tanpa error.
- [ ] Dokumentasi bahasa Inggris + video demo < 5 menit + repositori GitHub publik.

## 7. Di Luar Cakupan (dikecualikan secara eksplisit)

- Pengubahan assignee atau operasi tulis Jira apa pun (masa depan: memerlukan alur persetujuan eksplisit).
- Integrasi Confluence, Bitbucket, JSM.
- Fitur AI/LLM eksternal, agen Rovo, server MCP (hanya evaluasi P2).
- Analitik historis/velocity, grafik burndown, tren antar-sprint (P2+).
- Integrasi Teamwork Graph (hanya kandidat bonus prize P2).
- Aplikasi native mobile; orkestrasi multi-instance di luar satu situs Jira.
- Autentikasi/peran pengguna di luar izin Jira bawaan (aplikasi mengandalkan izin proyek Jira).
