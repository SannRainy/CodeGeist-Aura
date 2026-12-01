# TeamBalance — Peta Jalan Pengembangan

**Deadline: 22 Desember 2026 @ 12:00 siang PST** (pengumpulan Codegeist). Hari ini: 1 Des — **±3 minggu** tersisa.

Kecepatan kerja mengasumsikan Devin mengimplementasikan, TM1 mengelola Jira/deploy/penerimaan produk, TM2 menangani QA skenario uji.

---

## Fase 0 — Fondasi (Hari 1–2, target 2 Des)

| Tugas | Penanggung jawab | Hasil |
|---|---|---|
| Instal Forge CLI, `forge login` (TM1, interaktif) | TM1 + Devin | CLI terautentikasi |
| Verifikasi akses situs dev Jira, catat URL situs | TM1 | Situs terkonfirmasi |
| Scaffold aplikasi Jira via `forge create` (template Custom UI) | Devin | Aplikasi "hello world" berjalan |
| `forge deploy` pertama + instalasi di situs dev | TM1 | Tautan instalasi berfungsi |
| Git init + repositori GitHub | Devin | Skeleton repo publik |
| Sepakati default strategi estimasi (points→time→count) | Semua | Dikonfirmasi di DECISIONS.md |

**Kriteria keluar**: aplikasi terinstal dan ter-render di dalam Jira.

## Fase 1 — Inti P0 (Hari 3–7, target 6 Des)

| Tugas | Penanggung jawab | Hasil |
|---|---|---|
| Finalisasi scope manifest (`forge lint --fix`) | Devin | Scope terverifikasi |
| `shared/types.ts` + `shared/calculations.ts` + unit test Vitest | Devin | Logika murni + test hijau |
| `jiraService.ts`: isu sprint, metadata sprint, penemuan field, detail pengguna | Devin | Data Jira nyata di fungsi |
| Resolver `getSprintWorkload` / `getBootstrap` | Devin | Permukaan API bertipe |
| Tampilan Dashboard: filter, strip KPI, kartu anggota, bar utilisasi | Devin | Dasbor inti |
| Grafik distribusi (Chart.js) | Devin | Grafik berfungsi |
| Deteksi overload + drill-down isu | Devin | Overload berbasis bukti |
| Tampilan isu belum ditugaskan + tautan dalam Jira | Devin | Daftar berfungsi |
| Status loading/empty/error di semua tempat | Devin | UX kegagalan yang halus |

**Kriteria keluar**: dasbor menampilkan beban kerja, overload, dan belum ditugaskan nyata untuk sprint nyata.

## Fase 2 — Fitur P1 (Hari 8–13, target 11 Des)

| Tugas | Penanggung jawab | Hasil |
|---|---|---|
| Tampilan Analisis Sprint + sorotan ketidakseimbangan | Devin | Layar analisis |
| Pengaturan Kapasitas (persistensi KVS, konfigurasi mode estimasi) | Devin | Pengaturan berfungsi |
| Mesin rekomendasi + tampilan Rekomendasi | Devin | Saran advisory |
| Tampilan Laporan Tim + salin-ringkasan | Devin | Laporan yang dapat dibagikan |
| Skenario uji TM2 dieksekusi; bug ditriage | TM2 | Laporan QA |
| Poles UI (token, spacing, dark mode) | Devin + TM2 | Tanda-tangan QA visual |

**Kriteria keluar**: semua fitur MVP berfungsi di situs dev.

## Fase 3 — Penguatan & Deployment (Hari 14–18, target 16 Des)

| Tugas | Penanggung jawab | Hasil |
|---|---|---|
| Uji kasus tepi (tanpa estimasi, izin ditolak, sprint kosong, >20 anggota) | TM2 + Devin | Daftar bug ditutup |
| Pemeriksaan kinerja (<5 dtk muat, paginasi terverifikasi) | Devin | Performa terverifikasi |
| Tinjauan keamanan: scope minimal, tanpa rahasia, tanpa egress | TM1 + Devin | Checklist keamanan |
| Deploy produksi + tautan instalasi untuk juri | TM1 | **Tautan instalasi juri** |
| Finalisasi README/dokumentasi bahasa Inggris | Semua | Dokumen pengumpulan |
| Rekam video demo <5 menit (skenario dilatih) | TM1 + TM2 | Video YouTube |
| Repo GitHub publik, lisensi, riwayat bersih | Devin | Repo publik |
| Draf pengumpulan Devpost | TM1 | Pengumpulan siap |

**Kriteria keluar**: semuanya siap disubmit dengan buffer 5 hari.

## Fase 4 — Buffer & Pengumpulan (Hari 19–21, 17–22 Des)

- Perbaikan bug hari-demo, polesan akhir.
- Spike P2 opsional: kelayakan Teamwork Graph (hanya jika P0/P1 sepenuhnya hijau).
- **Submit di Devpost sebelum 22 Des, 12:00 siang PST** — TM1 bertanggung jawab atas pengumpulan.

---

## Tingkat Prioritas

**P0 (wajib rilis)**: scaffold, autentikasi, data Jira nyata, perhitungan beban kerja, dasbor, deteksi overload + belum ditugaskan, deploy yang berfungsi.

**P1 (sebaiknya rilis)**: analisis sprint, pengaturan kapasitas, rekomendasi, laporan tim, polesan.

**P2 (hanya jika sempat)**: integrasi Teamwork Graph, tren historis, grafik tambahan, persiapan listing Marketplace.

**Urutan pemotongan eksplisit jika tertinggal**: Rekomendasi → Laporan Tim → Analisis Sprint → polesan grafik. Jangan pernah memotong: data nyata, bukti overload, daftar belum ditugaskan, tautan deploy.

## Dependensi & Risiko Utama

| Risiko | Mitigasi |
|---|---|
| Keterlambatan `forge login` / akses situs | TM1 bertindak Hari 1; cadangan: `forge` di situs Atlassian lain |
| Field Story Points bervariasi per situs | Auto-deteksi + override manual sudah dirancang |
| Masalah scope API sprint | `forge lint --fix`; verifikasi di situs dev lebih awal (Fase 0) |
| Inkonsistensi Node 25 | Jika Forge CLI gagal → instal Node 22 LTS |
| Situs demo kekurangan data sprint | TM1 membuat sprint uji + isu di Minggu 1 |
