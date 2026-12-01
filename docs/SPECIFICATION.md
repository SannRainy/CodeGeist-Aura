# TeamBalance — Spesifikasi UI/UX

## 1. Arah Desain

TeamBalance harus terasa seperti aplikasi Atlassian native: bersih, padat namun mudah dibaca, permukaan netral dengan warna semantik yang dicadangkan untuk status. Menggunakan design token Atlassian (melalui token `@atlaskit` / variabel CSS yang diekspos bridge Custom UI Forge jika tersedia) dan Chart.js untuk visualisasi data. Mendukung dark mode melalui `theme` dari `view.getContext()`.

**Bahasa visual**
- Permukaan abu-abu netral, kartu putih, border halus.
- Warna status: hijau = on-track, amber = watch, merah = overloaded, biru = informasional.
- Bar utilisasi diwarnai sesuai klasifikasi.
- Tabel padat untuk isu; grid kartu untuk anggota.

## 2. Navigasi

Satu halaman global dengan sidebar kiri (dapat dilipat pada lebar sempit):

```
TeamBalance
├── Dashboard          (default)
├── Analisis Sprint
├── Tugas Belum Ditugaskan
├── Rekomendasi
├── Laporan Tim
└── Pengaturan         (kapasitas + konfigurasi estimasi)
```

Top bar: pemilih proyek + pemilih sprint (kontekstual ke tampilan saat ini), tombol refresh, badge mode estimasi.

## 3. Layar

### 3.1 Dashboard (Ringkasan Beban Kerja)

Tata letak: filter header → strip KPI → grid anggota → grafik distribusi.

- **Strip KPI**: Total beban kerja, jumlah overload, jumlah belum ditugaskan, rata-rata utilisasi.
- **Kartu anggota** (grid, 2–4 kolom): avatar, nama, unit beban kerja, kapasitas, bar utilisasi (berwarna sesuai status), chip klasifikasi, "N isu" yang dapat diperluas menjadi daftar isu.
- **Grafik distribusi**: bar chart horizontal — anggota (x) vs utilisasi % (y), garis referensi di 100%.
- Mengklik kartu anggota membuka detail daftar isunya.

Status: skeleton loading; status kosong ("Belum ada sprint dipilih / tidak ada isu"); banner error dengan tombol coba lagi.

### 3.2 Analisis Sprint

- Pemilih sprint + header ringkasan (nama sprint, tanggal, jumlah isu).
- Tabel perbandingan per anggota: beban kerja, kapasitas, utilisasi, share-of-total %.
- Sorotan ketidakseimbangan: kartu callout untuk "Pemegang terbesar > X% beban", "N anggota di watch/overload", risiko konsentrasi.
- Bar sisa-pekerjaan bergaya burndown (sederhana, opsional jika waktu memungkinkan).

### 3.3 Tugas Belum Ditugaskan

- Tabel: kunci isu (tautan), ringkasan, ikon prioritas, estimasi, sprint, tanggal dibuat.
- Dapat diurutkan berdasarkan prioritas/estimasi; filter berdasarkan prioritas.
- Status kosong: "Semua isu sudah ditugaskan — bagus."

### 3.4 Rekomendasi

- Kartu per saran: "Pindahkan PROJ-123 dari Alice → Bob", alasan bahasa sederhana, utilisasi sebelum/sesudah yang diestimasi.
- Banner disclaimer eksplisit: "Rekomendasi bersifat advisory. TeamBalance tidak pernah mengubah assignee isu."
- Tautan "Buka isu di Jira" per saran.

### 3.5 Laporan Tim

- Ringkasan satu layar: tanggal, proyek/sprint, statistik KPI, daftar overload, jumlah belum ditugaskan, poin temuan utama.
- Tombol "Salin ringkasan" (teks polos untuk Slack/standup).

### 3.6 Pengaturan (Kapasitas & Estimasi)

- Input kapasitas per anggota (angka + unit sesuai mode estimasi).
- Pemilih mode estimasi per proyek: Story Points (field ID opsional) / Waktu / Jumlah isu.
- Slider ambang (watch %, overload %).
- Helper "kapasitas yang disarankan" (pembagian merata) dengan label "belum dikonfigurasi" yang jelas.

## 4. Inventaris Komponen

| Komponen | Digunakan di |
|---|---|
| `AppShell` (sidebar + topbar) | semua |
| `FilterBar` (proyek/sprint/refresh) | Dashboard, Sprint, Belum Ditugaskan, Laporan |
| `KpiStrip` | Dashboard, Laporan |
| `MemberCard` + `UtilizationBar` | Dashboard, Sprint |
| `DistributionChart` (Chart.js) | Dashboard, Sprint |
| `IssueTable` | drill-down anggota, Belum Ditugaskan, Rekomendasi |
| `RecommendationCard` | Rekomendasi |
| `CapacityEditor` | Pengaturan |
| `StateView` (loading/empty/error) | semua tampilan data |
| `EstimationBadge` | topbar — menampilkan mode aktif |

## 5. Status & Kasus Tepi

| Status | Perlakuan |
|---|---|
| Muat awal | Skeleton kartu + "Memuat beban kerja…" |
| Belum ada proyek/sprint | Status kosong ramah + CTA untuk memilih filter |
| Sprint dengan 0 isu | "Sprint ini belum memiliki isu" |
| Belum ada estimasi terkonfigurasi | Banner info amber: "Menggunakan jumlah isu — atur Story Points di Pengaturan untuk beban kerja akurat" |
| Izin Jira ditolak | Error inline: "Anda tidak memiliki akses ke proyek ini di Jira" |
| Kegagalan API | Banner error + tombol Coba Lagi; tidak pernah layar kosong |
| Data parsial (batas halaman tercapai) | Toast peringatan: "Menampilkan N isu pertama — persempit filter" |
| Daftar anggota panjang | Grid bergulir; label grafik dibatasi |

## 6. Aksesibilitas & Responsivitas

- HTML semantik, label ARIA pada elemen interaktif, tabel dapat dinavigasi keyboard.
- Responsif: sidebar melipat < 900 px; grid anggota 1–4 kolom; tabel bergulir horizontal.
- Warna tidak pernah menjadi satu-satunya sinyal — chip klasifikasi membawa label teks.
