# Team & Responsibilities

Dokumen ini menjelaskan pembagian tanggung jawab, kepemilikan pekerjaan, proses review, dan koordinasi tim Codegeist-Aura.

## 1. Struktur Tim

| Anggota | Peran | Tanggung Jawab Utama |
|---|---|---|
| TM1 | Product Owner | Keputusan produk, akses Atlassian, verifikasi deployment, pengujian penerimaan, dan pengumpulan |
| TM2 | Technical Reviewer & QA | Review teknis, pengujian, usability, pemeriksaan kualitas, dan bantuan demonstrasi |
| Devin | Primary Implementer | Implementasi kode, pemecahan masalah teknis, pengujian otomatis, dan penyusunan dokumentasi |

Devin bertugas membantu pekerjaan implementasi. Keputusan domain, persetujuan perubahan penting, verifikasi hasil, akses akun, serta operasi Git tetap berada di bawah kendali manusia.

Pembagian ini bertujuan menghindari pekerjaan duplikat dan memastikan setiap perubahan memiliki pihak yang bertanggung jawab untuk memeriksa hasilnya.

## 2. Matriks Kepemilikan

| Area | Implementasi | Review / Verifikasi | Penerimaan |
|---|---|---|---|
| Forge app dan manifest | Devin | TM1 | TM1 |
| Deployment dan instalasi Jira | Devin memberi instruksi teknis | TM1 menjalankan dan memverifikasi | TM1 |
| Integrasi Jira API | Devin | TM1 memeriksa akses dan kesesuaian data | TM1 |
| Shared types dan calculations | Devin | TM2 | TM2 |
| Rekomendasi distribusi workload | Devin | TM2 | TM1 dan TM2 |
| Frontend dan navigasi | Devin | TM2 | TM2 |
| Grafik dan komponen UI | Devin | TM2 | TM2 |
| Storage dan pengaturan kapasitas | Devin | TM1 dan TM2 | TM1 |
| Unit dan integration test | Devin | TM2 | TM2 |
| QA manual dan edge cases | Devin membantu perbaikan | TM2 | TM2 |
| Keamanan dan permission | Devin melakukan pemeriksaan awal | TM1 dan TM2 | Persetujuan bersama |
| Dokumentasi | Devin menyusun draf | TM1 dan TM2 | Persetujuan sesuai area |
| Video demonstrasi | TM1 | TM2 membantu | TM1 dan TM2 |
| Pengumpulan proyek | TM1 | TM2 melakukan pemeriksaan | TM1 |

## 3. Aturan Kolaborasi Teknis

### 3.1 Kontrak Data Bersama

- `src/shared/types.ts` menjadi acuan tipe data bersama antara frontend dan backend.
- Perubahan kontrak harus mempertimbangkan seluruh konsumen yang menggunakan tipe tersebut.
- Perubahan API resolver harus disertai pembaruan tipe dan penyesuaian frontend yang terkait.
- Hindari mendefinisikan ulang kontrak yang sama di beberapa tempat.

### 3.2 Pemisahan Logika

- Fungsi perhitungan pada `src/shared/calculations.ts` harus tetap independen dari Forge dan Jira API.
- Logika bisnis murni harus dapat diuji tanpa menjalankan runtime Forge.
- Integrasi eksternal ditempatkan pada lapisan yang sesuai.
- Jangan mencampurkan komponen React dengan implementasi backend.

### 3.3 Komunikasi Frontend dan Backend

- Frontend menggunakan Forge Bridge untuk berkomunikasi dengan resolver.
- Backend menangani akses Forge API dan penyimpanan.
- Kontrak request dan response harus konsisten dengan shared types.
- Perubahan implementasi internal tidak boleh merusak kontrak komunikasi tanpa persetujuan.

### 3.4 Kepemilikan Repository dan Git

- Operasi Git yang mengubah repository dilakukan oleh pemilik repository.
- Devin tidak boleh menjalankan `git add`, `git commit`, `git push`, `git pull`, `git fetch`, `git merge`, `git rebase`, `git reset`, `git clean`, atau operasi branch tanpa instruksi eksplisit.
- Devin tidak boleh membuat commit atau push secara otomatis.
- Devin boleh memberikan ringkasan file yang berubah dan instruksi Git agar pemilik repository dapat memeriksa serta menjalankannya sendiri.
- Jangan menghapus atau menimpa pekerjaan lokal yang belum diverifikasi.

### 3.5 Perubahan Scope dan Arsitektur

- Perubahan scope produk harus mendapat persetujuan TM1.
- Perubahan arsitektur atau teknologi utama harus dibahas sebelum diterapkan.
- Implementasi mengikuti prioritas dan tahapan dalam `docs/TASK.md`.
- Jangan menganggap tugas berikutnya otomatis disetujui setelah tugas sebelumnya selesai.
- Jika terdapat konflik antara dokumentasi, implementasi, dan instruksi terbaru, hentikan perubahan yang berisiko dan minta klarifikasi.

## 4. Irama Koordinasi

Ritme berikut merupakan rekomendasi koordinasi, bukan kewajiban menggunakan layanan atau alat tertentu.

- **Koordinasi harian:** sampaikan progres, blocker, dan pekerjaan yang membutuhkan akses manusia.
- **Sinkronisasi pertengahan minggu:** periksa hasil implementasi dan kesesuaian dengan prioritas.
- **Review mingguan:** evaluasi hasil pengujian, dokumentasi, dan risiko deadline.
- **Menjelang demonstrasi:** lakukan pengujian ulang pada instalasi Jira development.

Setiap blocker yang memerlukan autentikasi, akses admin, atau keputusan produk harus segera disampaikan kepada anggota yang bertanggung jawab.

## 5. Tanggung Jawab Pengujian

| Lapisan Pengujian | Penanggung Jawab | Alat / Lingkungan |
|---|---|---|
| Unit test perhitungan | Devin | Vitest |
| Unit test rekomendasi | Devin | Vitest |
| Integration test resolver | Devin | Vitest dan mock yang sesuai |
| Type checking | Devin | TypeScript |
| Lint | Devin | ESLint dan Forge lint |
| Build frontend | Devin | Vite |
| QA manual | TM2 | Jira development |
| Pemeriksaan permission | TM1 dan TM2 | Forge CLI dan Jira |
| Uji penerimaan produk | TM1 | Acceptance criteria |
| Rehearsal demonstrasi | TM1 dan TM2 | Instalasi Jira development |

Pengujian yang belum dijalankan tidak boleh dilaporkan sebagai berhasil.

Hasil pengujian yang penting harus dicatat pada `docs/CONTEXT.md` beserta lingkungan dan bukti yang relevan.

## 6. Alur Implementasi dan Review

1. TM1 menentukan prioritas dan memberikan persetujuan pekerjaan.
2. Devin memeriksa dokumentasi dan implementasi yang sudah ada.
3. Devin menyampaikan rencana perubahan jika pekerjaan memiliki dampak terhadap arsitektur atau scope.
4. Setelah disetujui, Devin mengimplementasikan perubahan.
5. Devin menjalankan pemeriksaan dan pengujian yang relevan.
6. TM2 memeriksa kualitas teknis, cakupan pengujian, dan usability jika berkaitan dengan UI.
7. TM1 memverifikasi perilaku produk dan integrasi yang memerlukan akses Atlassian.
8. Temuan review diperbaiki sebelum pekerjaan dinyatakan selesai.
9. Pemilik repository memeriksa perubahan dan menentukan tindakan Git berikutnya.
10. Dokumentasi diperbarui sesuai kondisi implementasi yang benar-benar telah diverifikasi.

Deployment dilakukan oleh pihak yang memiliki akses Atlassian setelah mendapatkan persetujuan yang diperlukan.

## 7. Eskalasi

| Permasalahan | Penanggung Jawab |
|---|---|
| Akses akun Atlassian dan administrasi Jira | TM1 |
| Keputusan scope dan prioritas produk | TM1 |
| Review kualitas kode | TM2 |
| Review usability dan QA manual | TM2 |
| Masalah implementasi teknis | Devin mengusulkan solusi, TM2 mereview |
| Konflik keputusan teknis dan produk | TM1 sebagai pengambil keputusan akhir |
| Risiko keterlambatan | TM1 mengatur prioritas berdasarkan TASK.md |
| Operasi Git dan perubahan repository | Pemilik repository |

Jika ditemukan masalah yang berpotensi mengubah data Jira, membocorkan informasi, menambah permission, atau merusak pekerjaan yang sudah ada, implementasi harus dihentikan sampai masalah tersebut ditinjau.

## 8. Prinsip Penyelesaian Pekerjaan

Sebuah pekerjaan dapat dinyatakan selesai apabila:

- Implementasi sesuai kebutuhan dan scope yang disetujui.
- Tidak merusak fungsi yang sudah ada.
- Pemeriksaan dan pengujian relevan berhasil.
- Tidak ada perubahan permission atau perilaku sensitif tanpa persetujuan.
- Dokumentasi mencerminkan kondisi aktual.
- Hasil dapat diperiksa oleh anggota tim lain.
- Status penyelesaian memiliki bukti yang dapat diverifikasi.

## 9. Dokumen Terkait

- [README](../README.md)
- [Requirements](REQUIREMENTS.md)
- [Architecture](ARCHITECTURE.md)
- [Specification](SPECIFICATION.md)
- [Task](TASK.md)
- [Context](CONTEXT.md)
- [Setup](SETUP.md)
- [Compliance](COMPLIANCE.md)
- [Decisions](DECISIONS.md)
- [Agent Instructions](../AGENT.md)
