# Codegeist-Aura

**Balance the work. Empower the team.**

### Local demo (no Jira login required)

Use Node.js 22 or 24. From the repository root:

```sh
npm ci
npm --prefix static/codegeist-aura ci
npm run demo
```

Open the local URL printed by Vite. The demo uses synthetic issues and the shared workload and recommendation algorithms. Settings are kept in memory until reload. Only the demo server replaces Forge Bridge; a regular build still requires Jira. See the [demo walkthrough](docs/DEMO.md).

Codegeist-Aura adalah aplikasi Atlassian Forge untuk Jira Cloud yang dirancang untuk membantu engineering team lead memahami distribusi beban kerja anggota tim melalui analisis workload, kapasitas, dan rekomendasi redistribusi pekerjaan.

Aplikasi ini dikembangkan untuk Atlassian Codegeist 2026, kategori **Apps for Software Teams**.

## 1. Project Status

**Current stage:** Application Foundation & Forge Integration

Fondasi aplikasi telah berhasil dibuat, di-deploy, dan di-install pada Jira Cloud development environment.

Implementasi yang telah diverifikasi:

- Forge Custom UI menggunakan React, TypeScript, dan Vite.
- Forge Resolver sebagai backend aplikasi.
- Komunikasi frontend dengan backend melalui Forge Bridge.
- Struktur penyimpanan konfigurasi menggunakan Forge KVS.
- Aplikasi berhasil di-deploy dan di-install pada Jira Cloud development site.
- Halaman aplikasi berhasil dibuka melalui Jira.
- Pemanggilan backend resolver dari frontend telah berhasil diverifikasi.
- Validasi typecheck, unit test, lint, build, dan Forge lint sebelumnya berhasil dijalankan.

**Status fitur:** Dashboard analitik, analisis sprint, identifikasi tugas belum ditugaskan, deteksi overload, rekomendasi redistribusi, pengaturan kapasitas/estimasi/ambang, dan laporan tim telah diimplementasikan dan tersedia pada deployment development v3.12.0. Tahap 3–5 dan Stage 6a memiliki bukti VERIFIED LIVE di Jira Cloud development site; Stage 6b–6d telah diimplementasikan dan dideploy, tetapi verifikasi live per layar belum dicatat secara eksplisit. Tahap 7 (validasi server-side settings, error mapping, edge/scale tests, audit keamanan) telah diimplementasikan dan diverifikasi secara lokal — 299/299 test PASS — tanpa deploy. Deployment production masih merupakan Tahap 8.

## 2. Problem Definition

Jira menyediakan informasi mengenai issue, sprint, assignee, dan estimasi pekerjaan. Namun, informasi tersebut belum secara langsung memberikan gambaran agregat mengenai distribusi beban kerja anggota engineering team.

Tech lead masih perlu mengumpulkan dan membandingkan informasi dari berbagai issue untuk mengetahui:

- Anggota tim yang memiliki beban kerja melebihi kapasitas.
- Anggota tim yang masih memiliki kapasitas tersedia.
- Pekerjaan yang belum memiliki assignee.
- Distribusi pekerjaan yang tidak seimbang dalam suatu sprint.

Codegeist-Aura dikembangkan untuk mengolah informasi tersebut menjadi metrik dan rekomendasi yang dapat digunakan dalam pengambilan keputusan tim.

## 3. MVP Scope

Target implementasi MVP mencakup komponen berikut.

| Component | Responsibility |
|---|---|
| Workload Dashboard | Menampilkan ringkasan beban kerja dan utilisasi anggota tim. |
| Sprint Analysis | Menganalisis distribusi pekerjaan pada sprint terpilih. |
| Unassigned Work | Mengidentifikasi issue yang belum memiliki assignee. |
| Overload Detection | Membandingkan beban kerja dengan kapasitas anggota tim. |
| Redistribution Recommendation | Menghasilkan rekomendasi redistribusi pekerjaan secara deterministik. |
| Capacity Settings | Mengelola konfigurasi kapasitas anggota tim. |
| Team Report | Menyediakan ringkasan hasil analisis untuk evaluasi tim. |

Seluruh rekomendasi bersifat advisory. Aplikasi tidak melakukan perubahan assignee, status issue, sprint, atau data pekerjaan Jira secara otomatis.

Daftar di atas merupakan target MVP, bukan pernyataan bahwa seluruh fitur telah selesai diimplementasikan.

## 4. Technical Stack

| Layer | Technology |
|---|---|
| Platform | Atlassian Forge |
| Application Module | Jira Global Page |
| Frontend | React, TypeScript |
| Frontend Build | Vite |
| Backend | Forge Resolver |
| Jira Integration | @forge/api |
| Frontend Bridge | @forge/bridge |
| Configuration Storage | Forge KVS |
| Unit Testing | Vitest |
| Static Analysis | ESLint |
| Package Management | npm |

Aplikasi menggunakan model eksekusi serverless yang disediakan Atlassian Forge. Arsitektur saat ini tidak menggunakan backend server eksternal.

## 5. Architecture Overview

Alur arsitektur aplikasi:

Jira Cloud
    |
    v
Forge Custom UI
    |
    v
React Application
    |
    | @forge/bridge
    v
Forge Resolver
    |
    +---- Jira REST API
    |
    +---- Forge KVS

Frontend menangani antarmuka dan interaksi pengguna. Resolver menangani operasi backend, termasuk akses data Jira dan penyimpanan konfigurasi.

Integrasi pengambilan data Jira dan pemrosesan workload merupakan bagian dari implementasi berikutnya.

Rincian komponen, batas sistem, dan aliran data dijelaskan dalam [Architecture](docs/ARCHITECTURE.md).

## 6. Repository Structure

Struktur utama repository:

CodeGeist-Aura/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── COMPLIANCE.md
│   ├── CONTEXT.md
│   ├── DECISIONS.md
│   ├── REQUIREMENTS.md
│   ├── SETUP.md
│   ├── SPECIFICATION.md
│   ├── TASK.md
│   └── TEAM.md
├── src/
│   ├── index.ts
│   ├── shared/
│   └── storage/
├── static/
│   └── codegeist-aura/
├── tests/
├── manifest.yml
├── package.json
├── tsconfig.json
└── AGENT.md

Struktur di atas menunjukkan direktori dan file utama. Detail implementasi dapat berkembang selama pengembangan.

## 7. Development

### Prerequisites

- Node.js versi yang direkomendasikan Forge CLI.
- npm.
- Akun Atlassian.
- Jira Cloud site.
- Atlassian Forge CLI.

Forge CLI yang digunakan memberikan peringatan bahwa Node.js 22.x atau 24.x merupakan versi yang didukung. Versi lain mungkin tetap berjalan, tetapi tidak dijamin kompatibel.

### Install Dependencies

Jalankan dari root repository:

    npm install
    npm --prefix static/codegeist-aura install

### Validation

Jalankan validasi berikut dari root repository:

    npm run typecheck
    npm test
    npm run lint
    npm run build
    forge lint
    forge deploy -e development
    forge tunnel

### Forge Development

Autentikasi, registrasi aplikasi, deployment, instalasi, dan tunnel menggunakan Forge CLI.

Panduan lengkap tersedia di [Setup Guide](docs/SETUP.md).

Catatan: Vite dapat digunakan untuk pengembangan frontend secara lokal, tetapi fitur Forge Bridge perlu diuji melalui aplikasi yang berjalan di lingkungan Jira.

## 8. Documentation

| Document | Description |
|---|---|
| [Requirements](docs/REQUIREMENTS.md) | Kebutuhan fungsional dan nonfungsional. |
| [Architecture](docs/ARCHITECTURE.md) | Struktur sistem, batas komponen, dan aliran data. |
| [Specification](docs/SPECIFICATION.md) | Spesifikasi antarmuka dan perilaku aplikasi. |
| [Task](docs/TASK.md) | Tahapan implementasi, prioritas, dan kriteria penyelesaian. |
| [Context](docs/CONTEXT.md) | Status proyek, bukti verifikasi, dan pekerjaan yang belum selesai. |
| [Team](docs/TEAM.md) | Pembagian tanggung jawab dan koordinasi tim. |
| [Compliance](docs/COMPLIANCE.md) | Permission, keamanan, dan kepatuhan platform serta kompetisi. |
| [Decisions](docs/DECISIONS.md) | Catatan keputusan teknis dan arsitektur. |
| [Setup](docs/SETUP.md) | Prosedur instalasi dan pengembangan. |
| [Agent](AGENT.md) | Pedoman kerja agen pengembangan. |

## 9. Engineering Constraints

Beberapa batasan menjadi dasar implementasi:

1. Aplikasi hanya membaca data pekerjaan Jira untuk kebutuhan analisis.
2. Aplikasi tidak mengubah issue, assignee, status, atau sprint.
3. Perhitungan workload harus dapat ditelusuri kembali ke issue sumber.
4. Rekomendasi redistribusi harus deterministik dan memiliki alasan yang dapat dijelaskan.
5. Kapasitas anggota tim harus dapat dikonfigurasi.
6. Data yang tidak tersedia tidak boleh digantikan dengan asumsi tanpa penanda yang jelas.
7. Akses Jira harus mengikuti permission dan scope yang dideklarasikan dalam Forge manifest.
8. Implementasi harus mengikuti kebutuhan MVP dan menghindari kompleksitas yang tidak diperlukan.
9. Setiap fitur harus memiliki pengujian dan bukti verifikasi yang dapat diperiksa.

## 10. Project Objective

Tujuan proyek adalah membangun alat bantu analisis distribusi beban kerja yang terintegrasi langsung dengan Jira Cloud.

Keberhasilan implementasi MVP diukur berdasarkan:

- Ketepatan pengambilan data Jira.
- Konsistensi dan keterlacakan perhitungan workload.
- Ketepatan identifikasi overload dan unassigned work.
- Transparansi alasan di balik rekomendasi redistribusi.
- Kegunaan hasil analisis bagi engineering team lead.
- Stabilitas aplikasi dalam lingkungan Atlassian Forge.

Pengembangan dilakukan secara bertahap dengan mengutamakan implementasi yang dapat diuji, diverifikasi, dan dipertanggungjawabkan.
