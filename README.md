# TeamBalance

> **Balance the work. Empower the team.**
> *(Seimbangkan pekerjaan. Berdayakan tim.)*

TeamBalance adalah aplikasi **Atlassian Forge** untuk **Jira Cloud** yang mengubah data sprint dan proyek menjadi wawasan beban kerja (workload) yang dapat ditindaklanjuti bagi tech lead engineering.

Dibangun untuk **Atlassian Codegeist 2026** — kategori: **Apps for Software Teams** (Aplikasi untuk Tim Software).

---

## Pernyataan Masalah

Jira melacak *pekerjaan apa* yang ada, tetapi tech lead masih menjawab pertanyaan beban kerja secara manual:

- Siapa yang kelebihan beban pada sprint ini?
- Siapa yang masih memiliki kapasitas cadangan?
- Isu mana yang belum ditugaskan?
- Apakah pekerjaan terdistribusi secara adil di seluruh tim?

Menjawab pertanyaan ini saat ini berarti membuka papan satu per satu, memeriksa assignee satu per satu, dan menjumlahkan story points atau estimasi dalam pikiran. Prosesnya lambat, tidak konsisten, dan mudah keliru — terutama di tengah sprint ketika keputusan paling penting.

## Solusi

TeamBalance menambahkan **dasbor Kecerdasan Beban Kerja** di dalam Jira. Aplikasi membaca data proyek dan sprint Jira secara langsung, menormalkan data tersebut menjadi metrik beban kerja yang dapat dibandingkan, dan menampilkan:

- Beban kerja dan utilisasi kapasitas per anggota tim
- Deteksi beban berlebih dengan bukti (isu-isu aktual yang membentuk angka tersebut)
- Deteksi pekerjaan belum ditugaskan
- Rekomendasi redistribusi yang deterministik dan dapat dijelaskan
- Laporan tim yang ringkas untuk diskusi sprint

Semua dihitung dari data Jira nyata. Tidak ada yang dikarang; ketika Jira tidak menyediakan kolom estimasi, aplikasi beralih ke mode cadangan secara transparan dan memberi label yang jelas.

## Fitur Utama (MVP)

| Fitur | Deskripsi |
|---|---|
| Ringkasan Beban Kerja | Dasbor anggota tim, beban kerja, kapasitas, utilisasi; filter berdasarkan proyek/sprint |
| Deteksi Beban Berlebih | Menandai anggota yang melebihi kapasitas beserta bukti per isu |
| Pekerjaan Belum Ditugaskan | Daftar isu belum selesai tanpa assignee, dengan prioritas dan estimasi |
| Analisis Sprint | Tampilan distribusi dan ketidakseimbangan untuk sprint terpilih |
| Rekomendasi Cerdas | Saran redistribusi deterministik dengan alasan (hanya advisory — tidak pernah mengubah assignee secara otomatis) |
| Pengaturan Kapasitas | Kapasitas per anggota yang dapat dikonfigurasi (points atau jam per sprint) |
| Laporan Tim | Tampilan ringkasan untuk diskusi tim |

## Teknologi yang Direncanakan

- **Atlassian Forge** (modul Custom UI, aplikasi full-page `jira:globalPage`)
- **React + TypeScript** (mode strict), build Vite, `@forge/bridge`
- **Fungsi resolver Forge** untuk pemanggilan Jira API dan penyimpanan
- **Jira Cloud REST API v3** + **Agile API** (`/rest/agile/1.0/`)
- **Forge Storage (KVS)** untuk pengaturan kapasitas dan preferensi aplikasi
- **Chart.js** (`react-chartjs-2`) untuk grafik distribusi
- **Vitest** untuk unit test logika perhitungan/rekomendasi
- Design token Atlassian / theming bergaya Primer jika memungkinkan

## Dokumentasi

- [Kebutuhan Produk](docs/REQUIREMENTS.md)
- [Arsitektur Teknis](docs/ARCHITECTURE.md)
- [Spesifikasi UI/UX](docs/SPECIFICATION.md)
- [Peta Jalan Pengembangan](docs/ROADMAP.md)
- [Pembagian Tugas Tim](docs/TEAM.md)
- [Kepatuhan Codegeist](docs/COMPLIANCE.md)
- [Keputusan & ADR](docs/DECISIONS.md)
- [Panduan Setup & Cara Menjalankan](docs/SETUP.md)
