# Setup & Development Guide

Panduan untuk menyiapkan environment, menjalankan aplikasi, melakukan pengujian, dan mengelola deployment Codegeist-Aura.

## 1. Prasyarat

| Tool | Versi | Keterangan |
|---|---|---|
| Node.js | 22.x atau 24.x | Versi yang didukung Forge CLI 16 |
| npm | 10 atau lebih baru | Terpasang bersama Node.js |
| Git | 2.x atau lebih baru | Version control |
| Atlassian Forge CLI | 16.x | Tool pengembangan dan deployment Forge |
| Akun Atlassian | Aktif | Dibutuhkan untuk autentikasi dan akses Jira |

### Catatan kompatibilitas Node.js

Forge CLI 16 memberikan peringatan bahwa versi Node.js yang didukung adalah 22.x dan 24.x.

Environment proyek sebelumnya menggunakan Node.js 26.14.0. Forge CLI masih dapat dijalankan pada environment tersebut, tetapi versi itu tidak termasuk versi yang secara resmi direkomendasikan oleh peringatan CLI.

Untuk mengurangi risiko masalah kompatibilitas, gunakan Node.js 22.x atau 24.x ketika memungkinkan.

Periksa versi yang aktif:

    node --version
    npm --version
    forge --version

## 2. Instalasi Forge CLI

Instal Forge CLI secara global:

    npm install -g @forge/cli

Periksa instalasi:

    forge --version

Autentikasi ke akun Atlassian jika belum dilakukan:

    forge login

Autentikasi hanya perlu dilakukan ketika sesi Forge belum tersedia atau sudah kedaluwarsa.

## 3. Struktur Proyek

Struktur utama repository:

    CodeGeist-Aura/
    ├── manifest.yml
    ├── package.json
    ├── tsconfig.json
    ├── eslint.config.mjs
    ├── src/
    │   ├── index.ts
    │   ├── shared/
    │   │   ├── types.ts
    │   │   └── calculations.ts
    │   └── storage/
    │       └── settingsStore.ts
    ├── static/
    │   └── codegeist-aura/
    │       ├── package.json
    │       ├── vite.config.ts
    │       ├── tsconfig.json
    │       ├── index.html
    │       └── src/
    │           ├── main.tsx
    │           ├── App.tsx
    │           ├── styles.css
    │           └── services/
    │               └── bridge.ts
    ├── tests/
    │   └── calculations.test.ts
    └── docs/

Keterangan:

- `manifest.yml`: konfigurasi modul, permission, resource, dan identitas aplikasi Forge.
- `src/index.ts`: entry point backend Forge Resolver.
- `src/shared/`: tipe data dan fungsi perhitungan yang digunakan bersama.
- `src/storage/`: lapisan penyimpanan konfigurasi menggunakan Forge KVS.
- `static/codegeist-aura/`: frontend React, TypeScript, dan Vite.
- `tests/`: unit test.
- `docs/`: dokumentasi kebutuhan, arsitektur, spesifikasi, dan implementasi.

## 4. Instalasi Dependency

Jalankan dari direktori root repository:

    npm install

Kemudian instal dependency frontend:

    Set-Location static/codegeist-aura
    npm install
    Set-Location ../..

Pastikan kedua proses instalasi selesai tanpa error.

## 5. Menjalankan Validasi

Jalankan dari root repository.

### TypeScript

    npm run typecheck

Memeriksa kesalahan tipe pada backend dan shared code.

### Unit test

    npm test

Menjalankan unit test menggunakan Vitest.

### Lint

    npm run lint

Menjalankan pemeriksaan kualitas kode menggunakan ESLint.

### Build frontend

    npm run build

Menghasilkan frontend production build pada:

    static/codegeist-aura/build/

### Forge lint

    forge lint

Memvalidasi konfigurasi aplikasi Forge, termasuk manifest dan permission.

Sebelum melakukan deployment, jalankan validasi yang relevan dan pastikan tidak ada error yang belum diselesaikan.

## 6. Menjalankan Frontend Secara Lokal

Untuk menjalankan Vite development server:

    Set-Location static/codegeist-aura
    npm run dev

Server lokal biasanya tersedia pada:

    http://localhost:5173

Catatan:

- Development server Vite digunakan untuk pengembangan tampilan frontend.
- Aplikasi yang dijalankan langsung melalui Vite tidak memiliki seluruh runtime Forge.
- Pemanggilan Forge Bridge dapat gagal di luar lingkungan Jira.
- Gunakan instalasi development Jira untuk menguji integrasi Forge secara menyeluruh.

Hentikan server dengan `Ctrl+C`.

## 7. Menjalankan Forge Tunnel

Forge Tunnel digunakan untuk menguji perubahan backend dan aplikasi Forge tanpa melakukan deployment berulang kali.

Pastikan sudah berada di root repository dan sudah login:

    forge tunnel

Tunnel akan menjalankan aplikasi pada environment development dan meneruskan permintaan dari instalasi Jira ke environment lokal.

Untuk mengakhiri tunnel, tekan `Ctrl+C`.

Catatan:

- Pastikan aplikasi sudah ter-install pada situs Jira development.
- Jalankan tunnel dari root proyek.
- Biarkan terminal tunnel tetap aktif selama pengujian.
- Tunnel bukan pengganti deployment.
- Jika terjadi error bundling, periksa konfigurasi TypeScript dan proses build sebelum mencoba kembali.

## 8. Deployment ke Development

Aplikasi Codegeist-Aura sudah terdaftar pada Atlassian Forge dan memiliki identitas aplikasi:

    ari:cloud:ecosystem::app/cc5b2678-e6b4-4031-b6b3-87cd709baa3c

Situs Jira development yang digunakan:

    codegeist-aura.atlassian.net

Untuk memperbarui deployment development:

    npm run build
    forge lint
    forge deploy -e development

Jika aplikasi belum ter-install pada situs tujuan, jalankan:

    forge install

Ikuti prompt Forge CLI untuk memilih situs dan produk Jira yang sesuai.

Jika aplikasi sudah ter-install, deployment berikutnya umumnya tidak memerlukan instalasi ulang. Periksa status instalasi sebelum menjalankan proses instalasi kembali.

## 9. Deployment ke Production

Deployment production hanya dilakukan setelah seluruh acceptance criteria, pengujian, pemeriksaan permission, dan persyaratan rilis terpenuhi.

Urutan dasar:

    npm run typecheck
    npm test
    npm run lint
    npm run build
    forge lint
    forge deploy -e production

Deployment ke production tidak otomatis berarti aplikasi sudah siap dipublikasikan atau disetujui oleh Atlassian. Ikuti persyaratan rilis dan proses distribusi yang berlaku.

Jangan melakukan deployment production tanpa persetujuan tim.

## 10. Konfigurasi dan Permission

Konfigurasi aplikasi berada pada `manifest.yml`.

Aplikasi menggunakan modul Jira Global Page dan Forge Resolver.

Permission yang saat ini dideklarasikan:

- `read:jira-work`
- `read:jira-user`
- `read:jql:jira`
- `read:issue-details:jira`
- `read:sprint:jira-software`
- `read:board-scope:jira-software`
- `read:project:jira`

Prinsip konfigurasi:

- Gunakan permission minimum yang diperlukan.
- Pertahankan karakteristik aplikasi yang read-only.
- Jangan menambahkan permission write tanpa keputusan arsitektur dan persetujuan tim.
- Jangan mengganti `app.id` dengan placeholder.
- Perubahan manifest yang memengaruhi permission harus ditinjau sebelum deployment.

## 11. Penyimpanan dan Data

Forge KVS digunakan sebagai lapisan penyimpanan konfigurasi aplikasi melalui:

    src/storage/settingsStore.ts

Perlu dibedakan antara implementasi kode penyimpanan dan verifikasi runtime. Pengujian baca-tulis KVS pada instalasi Jira harus dilakukan sebelum menyatakan integrasi penyimpanan telah terverifikasi sepenuhnya.

Jangan menyimpan token, kredensial, atau data rahasia di source code maupun repository.

## 12. Troubleshooting

### Forge CLI memberikan peringatan versi Node.js

Periksa versi aktif:

    node --version

Gunakan Node.js 22.x atau 24.x yang didukung Forge CLI 16.

### Forge lint gagal

Jalankan:

    forge lint

Periksa pesan error dan sesuaikan manifest atau konfigurasi yang bermasalah. Jangan langsung menggunakan auto-fix jika perubahan permission belum ditinjau.

### TypeScript gagal saat proses bundling Forge

Periksa:

    npx tsc --noEmit false --outDir .tmp-ts-check

Perintah tersebut dapat membantu memeriksa apakah TypeScript mampu menghasilkan output ketika konfigurasi `noEmit` aktif.

Jangan mengubah konfigurasi TypeScript proyek secara sembarangan hanya untuk melewati error bundling.

### Forge Bridge gagal ketika menggunakan Vite

Pastikan pengujian dilakukan pada konteks yang tepat.

Forge Bridge membutuhkan lingkungan Forge. Kegagalan pemanggilan bridge pada Vite development server lokal tidak otomatis menunjukkan bahwa integrasi pada Jira juga gagal.

### Halaman Jira tidak menampilkan perubahan

Periksa urutan berikut:

1. Pastikan perubahan kode sudah disimpan.
2. Jalankan build frontend.
3. Periksa hasil `forge lint`.
4. Pastikan deployment berhasil.
5. Periksa apakah Forge Tunnel sedang aktif atau tidak.
6. Muat ulang halaman Jira.
7. Periksa log terminal Forge Tunnel jika masih terjadi masalah.

### Build frontend gagal

Jalankan instalasi dependency frontend jika diperlukan:

    Set-Location static/codegeist-aura
    npm install
    npm run build
    Set-Location ../..

Periksa pesan error Vite dan TypeScript sebelum melanjutkan deployment.

## 13. Keamanan dan Version Control

- Jangan memasukkan token, kredensial, atau file rahasia ke repository.
- Jangan mengunggah file `.env` atau konfigurasi lokal yang mengandung rahasia.
- Pastikan file sensitif tercakup dalam `.gitignore`.
- Jangan mengubah permission Jira tanpa persetujuan.
- Jangan melakukan operasi yang mengubah data Jira.
- Seluruh operasi Git yang mengubah repository dilakukan oleh pemilik repository sesuai instruksi dan persetujuan yang diberikan.

## 14. Status Environment

Status konfigurasi yang telah diketahui:

| Komponen | Status |
|---|---|
| Forge CLI | Terpasang |
| Forge app registration | Terdaftar |
| Jira development site | Tersedia |
| Development deployment | Berhasil |
| Development installation | Berhasil |
| Forge Tunnel | Berhasil dijalankan |
| Frontend build | Berhasil pada pengujian sebelumnya |
| TypeScript check | Berhasil pada pengujian sebelumnya |
| Unit test | 8/8 lulus pada pengujian sebelumnya |
| ESLint | Berhasil pada pengujian sebelumnya |
| Forge lint | Berhasil pada pengujian sebelumnya |
| Jira workload integration | Belum diimplementasikan |
| Runtime verification Forge KVS | Belum diverifikasi sepenuhnya |

Status di atas merupakan catatan hasil pengujian sebelumnya, bukan jaminan bahwa setiap pemeriksaan masih lulus setelah perubahan kode berikutnya.

## 15. Dokumen Terkait

- [README](../README.md)
- [Requirements](REQUIREMENTS.md)
- [Architecture](ARCHITECTURE.md)
- [Specification](SPECIFICATION.md)
- [Task](TASK.md)
- [Context](CONTEXT.md)
- [Team](TEAM.md)
- [Compliance](COMPLIANCE.md)
- [Decisions](DECISIONS.md)
- [Agent Instructions](../AGENT.md)
