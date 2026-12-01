# UI/UX Specification

## 1. Purpose

Dokumen ini mendefinisikan struktur antarmuka, perilaku interaksi, dan kondisi tampilan Codegeist-Aura.

Spesifikasi ini menjadi acuan implementasi frontend. Dokumen ini tidak menyatakan bahwa seluruh tampilan dan fitur telah tersedia. Status implementasi aktual dicatat dalam `CONTEXT.md`.

## 2. Design Principles

Antarmuka mengikuti prinsip berikut:

- **Atlassian-oriented:** menggunakan pola navigasi, hierarki informasi, dan bahasa visual yang familier bagi pengguna Jira.
- **Information density:** menampilkan informasi beban kerja secara ringkas tanpa menghilangkan konteks penting.
- **Evidence-first:** setiap status overload dan rekomendasi harus dapat ditelusuri ke data isu yang mendasarinya.
- **Consistent semantics:** status yang sama harus memiliki label dan perlakuan visual yang konsisten di seluruh halaman.
- **Read-only:** antarmuka tidak menyediakan tindakan untuk mengubah assignee atau data isu Jira.

### 2.1 Visual Language

| Elemen | Perlakuan |
|---|---|
| Background | Permukaan netral |
| Card | Permukaan terpisah dengan border halus |
| On track | Hijau dan label teks |
| Watch | Amber dan label teks |
| Overloaded | Merah dan label teks |
| Informational | Biru dan label teks |
| Utilization bar | Mengikuti klasifikasi utilisasi |
| Tables | Padat, konsisten, dan mudah dipindai |

Warna tidak boleh menjadi satu-satunya indikator status. Setiap indikator visual harus disertai label teks.

Penggunaan Atlassian Design System atau design token harus mengikuti dependensi dan kemampuan yang benar-benar tersedia pada proyek. Jangan mengasumsikan suatu library telah terpasang sebelum diverifikasi.

### 2.2 Theme

Antarmuka perlu mengikuti tema yang diberikan oleh lingkungan Forge apabila tersedia. Implementasi tema harus menggunakan mekanisme yang didukung oleh versi `@forge/bridge` dan konfigurasi aplikasi yang digunakan.

## 3. Application Layout

Codegeist-Aura menggunakan satu halaman Jira global page dengan navigasi antartampilan.

Struktur navigasi target:

    Codegeist-Aura
    ├── Dashboard
    ├── Analisis Sprint
    ├── Tugas Belum Ditugaskan
    ├── Rekomendasi
    ├── Laporan Tim
    └── Pengaturan

### 3.1 Navigation

- Dashboard menjadi tampilan awal.
- Navigasi digunakan untuk berpindah antartampilan tanpa mengubah data Jira.
- Item navigasi aktif harus dapat dikenali secara visual.
- Pada viewport sempit, navigasi dapat disederhanakan atau dilipat.

### 3.2 Global Header

| Elemen | Fungsi |
|---|---|
| Project selector | Memilih proyek Jira yang dianalisis |
| Sprint selector | Memilih sprint dalam cakupan proyek |
| Refresh | Meminta pemuatan ulang data |
| Estimation badge | Menampilkan mode estimasi aktif |

Pemilihan proyek menjadi konteks bagi pemilihan sprint. Sprint yang tidak termasuk dalam proyek terpilih tidak boleh ditampilkan sebagai pilihan valid.

Kontrol yang belum memiliki integrasi backend tidak boleh menampilkan hasil seolah-olah data telah berhasil dimuat.

## 4. Screen Specifications

Seluruh layar pada bagian ini merupakan target perilaku produk. Ketersediaannya harus diverifikasi terhadap status implementasi.

### 4.1 Dashboard

Tujuan: memberikan ringkasan distribusi beban kerja dan kapasitas anggota tim.

Urutan informasi:

1. Filter proyek dan sprint.
2. Ringkasan KPI.
3. Distribusi beban kerja anggota.
4. Visualisasi utilisasi.

#### KPI

| KPI | Definisi |
|---|---|
| Total workload | Total beban kerja dalam mode estimasi aktif |
| Overloaded members | Jumlah anggota dengan utilisasi minimal 100% |
| Unassigned issues | Jumlah isu yang belum memiliki assignee |
| Average utilization | Rata-rata utilisasi anggota yang memiliki kapasitas valid |

KPI harus menggunakan cakupan proyek, sprint, dan mode estimasi yang sama.

#### Member Workload

Setiap anggota ditampilkan dengan informasi:

- Nama anggota.
- Total beban kerja.
- Kapasitas yang dikonfigurasi.
- Persentase utilisasi.
- Label status.
- Jumlah isu yang masuk dalam perhitungan.

Kartu anggota dapat membuka rincian isu yang membentuk total workload anggota tersebut.

Jika kapasitas belum dikonfigurasi atau tidak valid, utilisasi tidak boleh ditampilkan sebagai angka yang seolah-olah akurat.

#### Utilization Chart

Visualisasi distribusi menampilkan utilisasi anggota dalam bentuk bar chart horizontal.

- Setiap bar mewakili satu anggota.
- Nilai utilisasi ditampilkan dalam persentase.
- Garis referensi ditampilkan pada 100%.
- Label anggota harus tetap terbaca.
- Data chart harus berasal dari hasil perhitungan workload yang sama dengan tabel atau kartu anggota.

#### Dashboard States

- Loading: tampilkan skeleton atau indikator pemuatan.
- No project: minta pengguna memilih proyek.
- No sprint: tampilkan informasi bahwa belum ada sprint yang dipilih.
- Empty workload: tampilkan pesan bahwa tidak ada isu dalam cakupan analisis.
- Error: tampilkan pesan yang relevan dan tindakan untuk mencoba kembali.

### 4.2 Sprint Analysis

Tujuan: membandingkan distribusi workload antaranggota dalam satu sprint.

Informasi utama:

- Nama sprint.
- Periode sprint apabila tersedia.
- Jumlah isu dalam cakupan.
- Total workload.
- Tabel workload anggota.

Kolom tabel:

| Kolom | Keterangan |
|---|---|
| Member | Nama anggota |
| Workload | Beban kerja terhitung |
| Capacity | Kapasitas yang dikonfigurasi |
| Utilization | Persentase workload terhadap kapasitas |
| Share of total | Proporsi workload anggota terhadap total workload |

Analisis tambahan dapat menampilkan:

- Anggota dengan workload terbesar.
- Jumlah anggota dalam status watch.
- Jumlah anggota overloaded.
- Indikasi konsentrasi workload pada anggota tertentu.

Visualisasi tren sisa pekerjaan atau burndown bukan persyaratan MVP. Fitur tersebut hanya dapat ditambahkan apabila ketersediaan data historis dan waktu implementasi mendukungnya.

### 4.3 Unassigned Work

Tujuan: memperlihatkan isu dalam cakupan analisis yang belum memiliki assignee.

Kolom tabel:

| Kolom | Keterangan |
|---|---|
| Issue key | Kunci isu dan tautan menuju Jira |
| Summary | Ringkasan isu |
| Priority | Prioritas isu |
| Estimate | Estimasi sesuai mode aktif |
| Sprint | Sprint terkait apabila tersedia |
| Created | Tanggal pembuatan apabila tersedia |

Perilaku:

- Pengguna dapat mengurutkan daftar berdasarkan prioritas atau estimasi.
- Pengguna dapat memfilter berdasarkan prioritas.
- Data yang tidak tersedia ditampilkan secara eksplisit, bukan diganti dengan nilai asumsi.
- Isu tanpa estimasi tetap dapat ditampilkan.

Empty state:

> Semua isu dalam cakupan ini sudah memiliki assignee.

### 4.4 Recommendations

Tujuan: menyajikan usulan redistribusi workload berdasarkan hasil perhitungan.

Setiap rekomendasi harus memuat:

- Issue key.
- Assignee saat ini.
- Kandidat penerima.
- Alasan rekomendasi.
- Utilisasi sebelum redistribusi.
- Estimasi utilisasi setelah redistribusi.
- Tautan menuju isu di Jira.

Alasan rekomendasi harus dapat dijelaskan menggunakan data workload dan kapasitas. Sistem tidak boleh menyajikan rekomendasi tanpa dasar perhitungan yang dapat diperiksa.

Peringatan read-only harus selalu terlihat:

> Rekomendasi bersifat advisory. Codegeist-Aura tidak mengubah assignee atau data isu di Jira.

Rekomendasi tidak boleh diterapkan secara otomatis. Perubahan assignee, apabila diperlukan, dilakukan secara terpisah oleh pengguna melalui Jira.

### 4.5 Team Report

Tujuan: menyajikan ringkasan kondisi workload yang mudah digunakan dalam evaluasi tim atau standup.

Isi laporan:

- Tanggal dan waktu pembuatan laporan.
- Proyek dan sprint yang dianalisis.
- Mode estimasi.
- Ringkasan KPI.
- Daftar anggota overloaded.
- Jumlah isu belum ditugaskan.
- Temuan utama dari distribusi workload.

Tombol **Salin Ringkasan** menyalin laporan dalam format teks biasa agar dapat digunakan pada komunikasi tim.

Isi laporan harus mencerminkan filter dan data yang sedang ditampilkan. Jika data belum berhasil dimuat, laporan tidak boleh dibuat dari data kosong yang menyesatkan.

### 4.6 Settings

Tujuan: mengelola parameter yang digunakan dalam perhitungan workload.

#### Capacity Configuration

Pengguna dapat mengatur kapasitas masing-masing anggota.

Informasi konfigurasi:

- Identitas anggota.
- Nilai kapasitas.
- Satuan kapasitas.
- Status konfigurasi.

Nilai kapasitas harus positif dan menggunakan satuan yang konsisten dengan mode estimasi.

#### Estimation Mode

Mode estimasi yang direncanakan:

| Mode | Sumber nilai |
|---|---|
| Story Points | Field Story Points Jira yang dikonfigurasi |
| Time-based | Estimasi waktu Jira |
| Issue count | Jumlah isu |

Konfigurasi field Story Points bersifat opsional karena nama dan ID field dapat berbeda antarsite Jira.

Sistem tidak boleh mencampurkan satuan dari mode estimasi yang berbeda dalam satu perhitungan.

#### Utilization Thresholds

Nilai ambang mengikuti aturan pada `REQUIREMENTS.md`:

| Status | Utilisasi |
|---|---|
| On track | Di bawah 80% |
| Watch | 80% hingga di bawah 100% |
| Overloaded | 100% atau lebih |

Perubahan ambang hanya boleh dilakukan apabila aturan bisnis dan implementasinya memang mendukung konfigurasi tersebut. Nilai default tetap mengikuti kebutuhan produk.

#### Capacity Guidance

Sistem dapat memberikan nilai kapasitas awal sebagai panduan pembagian merata. Nilai tersebut harus diberi label sebagai saran, bukan kapasitas aktual anggota.

## 5. Component Inventory

Komponen berikut merupakan pembagian tanggung jawab UI yang direkomendasikan. Nama komponen tidak mewajibkan implementasi dalam satu file atau struktur tertentu.

| Component | Responsibility |
|---|---|
| `AppShell` | Struktur utama dan navigasi |
| `GlobalHeader` | Konteks proyek, sprint, dan refresh |
| `FilterBar` | Kontrol filter tampilan |
| `KpiStrip` | Ringkasan metrik |
| `MemberCard` | Ringkasan workload anggota |
| `UtilizationBar` | Representasi utilisasi |
| `DistributionChart` | Visualisasi distribusi workload |
| `IssueTable` | Daftar isu |
| `RecommendationCard` | Informasi rekomendasi |
| `CapacityEditor` | Konfigurasi kapasitas |
| `EstimationBadge` | Mode estimasi aktif |
| `StateView` | Loading, empty, dan error states |

Komponen harus menerima data melalui kontrak yang jelas. Perhitungan bisnis tidak boleh diduplikasi di komponen presentasi.

## 6. Data and Interaction Rules

1. Seluruh tampilan analisis harus menggunakan konteks proyek dan sprint yang sama.
2. Perubahan filter harus memperbarui data yang relevan.
3. Tombol refresh harus memicu pemuatan ulang data, bukan sekadar mengubah tampilan.
4. Nilai workload, kapasitas, dan utilisasi harus berasal dari aturan perhitungan yang terpusat.
5. Data yang tidak tersedia harus dibedakan dari nilai nol.
6. Data parsial harus diberi penanda agar pengguna mengetahui keterbatasan hasil.
7. Tautan isu harus mengarah ke isu Jira yang bersangkutan.
8. Kegagalan pemuatan data tidak boleh ditampilkan sebagai kondisi tanpa isu.
9. Antarmuka tidak boleh mengubah data Jira.

## 7. UI States and Edge Cases

| Condition | Expected behavior |
|---|---|
| Initial loading | Skeleton atau indikator pemuatan |
| No project selected | Instruksi untuk memilih proyek |
| No sprint selected | Instruksi untuk memilih sprint |
| Sprint contains no issues | Pesan bahwa sprint belum memiliki isu |
| Missing capacity | Tandai kapasitas belum dikonfigurasi |
| Missing estimate | Tampilkan estimasi tidak tersedia |
| Invalid capacity | Tampilkan status konfigurasi tidak valid |
| Jira permission denied | Tampilkan pesan akses ditolak |
| API request failed | Tampilkan error dan tindakan retry |
| Partial result | Jelaskan bahwa data yang ditampilkan tidak lengkap |
| Large member list | Pertahankan keterbacaan tabel dan grafik |

Pesan error harus menjelaskan masalah tanpa menampilkan token, kredensial, stack trace, atau detail internal yang tidak diperlukan pengguna.

## 8. Accessibility and Responsive Behavior

Persyaratan aksesibilitas:

- Gunakan elemen HTML semantik.
- Setiap kontrol interaktif memiliki nama atau label yang jelas.
- Navigasi utama dapat digunakan dengan keyboard.
- Fokus keyboard harus terlihat.
- Tabel memiliki struktur header yang benar.
- Status tidak hanya dibedakan menggunakan warna.
- Grafik menyediakan label atau ringkasan tekstual yang dapat dipahami tanpa mengandalkan visualisasi.

Persyaratan responsivitas:

- Navigasi menyesuaikan ruang layar yang tersedia.
- Kartu anggota menggunakan grid responsif.
- Tabel dapat digulir secara horizontal pada layar sempit.
- Informasi penting tidak boleh terpotong tanpa mekanisme untuk melihatnya.
- Kontrol filter tetap dapat digunakan pada viewport kecil.

Breakpoint final ditentukan berdasarkan pengujian layout, bukan hanya angka desain.

## 9. Acceptance Criteria

Implementasi UI dapat dinyatakan memenuhi spesifikasi apabila:

- [ ] Navigasi utama dapat berpindah antartampilan.
- [ ] Filter proyek dan sprint mempertahankan konteks analisis.
- [ ] KPI menggunakan sumber dan cakupan data yang konsisten.
- [ ] Workload anggota dapat ditelusuri ke daftar isu.
- [ ] Utilisasi menampilkan status dan nilai yang benar.
- [ ] Tabel isu mendukung kebutuhan pengurutan dan filter yang ditentukan.
- [ ] Rekomendasi menyertakan alasan yang dapat diperiksa.
- [ ] Pengaturan kapasitas memvalidasi input.
- [ ] Laporan mencerminkan filter dan data aktif.
- [ ] Loading, empty, error, dan partial states ditangani.
- [ ] Antarmuka dapat digunakan dengan keyboard.
- [ ] Tidak ada tindakan yang mengubah data Jira.

Checklist ini hanya boleh dicentang setelah implementasi dan pengujian memberikan bukti.

## 10. Related Documents

- [Requirements](REQUIREMENTS.md)
- [Architecture](ARCHITECTURE.md)
- [Implementation Tasks](TASK.md)
- [Context and Evidence](CONTEXT.md)
- [Team Responsibilities](TEAM.md)
- [Codegeist Compliance](COMPLIANCE.md)
- [Decisions and ADRs](DECISIONS.md)
- [Setup Guide](SETUP.md)
