# AGENT.md

# TeamBalance — AI Agent Development Guidelines

## 1. Project Context

TeamBalance adalah aplikasi Atlassian Forge untuk Jira yang membantu Engineering Team Lead memahami dan mengevaluasi distribusi workload anggota tim.

Fokus utama aplikasi:
- Menampilkan workload setiap anggota tim.
- Membandingkan penggunaan kapasitas dengan kapasitas yang dikonfigurasi.
- Mendeteksi anggota yang mengalami overload.
- Mengidentifikasi pekerjaan yang belum memiliki assignee.
- Menganalisis workload berdasarkan sprint.
- Memberikan rekomendasi redistribusi pekerjaan secara deterministik.
- Menyediakan pengaturan kapasitas dan laporan tim.

### Prinsip Utama

- Aplikasi bersifat **read-only** terhadap Jira.
- Tidak boleh membuat, mengubah, atau menghapus issue Jira.
- Tidak boleh mengubah assignee, sprint, status, atau data Jira lainnya.
- Semua analisis harus berdasarkan data yang dapat diakses oleh pengguna.
- Rekomendasi merupakan hasil perhitungan, bukan perubahan otomatis pada Jira.

## 2. Documentation References

Sebelum mengerjakan task, baca dokumentasi yang relevan.

| Dokumen | Fungsi |
|---|---|
| `README.md` | Informasi umum dan cara menjalankan proyek |
| `docs/REQUIREMENTS.md` | Persyaratan dan ruang lingkup produk |
| `docs/ARCHITECTURE.md` | Arsitektur dan keputusan teknis |
| `docs/SPECIFICATION.md` | Spesifikasi UI/UX |
| `docs/ROADMAP.md` | Tahapan pengembangan |
| `docs/TEAM.md` | Pembagian tanggung jawab tim |
| `docs/COMPLIANCE.md` | Ketentuan dan kepatuhan Codegeist |
| `docs/DECISIONS.md` | Catatan keputusan proyek |

Jika dokumentasi belum tersedia atau masih dalam proses perubahan, jangan mengasumsikan isinya. Periksa kondisi repository terlebih dahulu.

## 3. Technology Stack

Gunakan teknologi yang telah ditetapkan dalam arsitektur proyek:

- Atlassian Forge
- Jira REST API
- Forge Custom UI
- React
- TypeScript
- Vite
- `@forge/bridge`
- Forge Resolver
- Forge KVS
- Vitest

Jangan mengganti teknologi utama tanpa alasan teknis yang kuat dan persetujuan pemilik proyek.

## 4. Architecture Guidelines

Ikuti `docs/ARCHITECTURE.md` sebagai acuan utama arsitektur.

Prinsip implementasi:

1. Pisahkan frontend, backend Forge Resolver, dan business logic.
2. Letakkan perhitungan workload dalam modul yang dapat diuji secara independen.
3. Hindari ketergantungan business logic terhadap Forge API.
4. Gunakan Forge Resolver untuk komunikasi antara Custom UI dan backend.
5. Gunakan Forge KVS untuk menyimpan konfigurasi aplikasi yang diperlukan.
6. Gunakan `api.asUser()` untuk mengakses Jira sesuai permission pengguna.
7. Hindari backend eksternal dan layanan tambahan yang tidak diperlukan.

Jangan membuat perubahan arsitektur besar hanya untuk menyelesaikan task kecil.

## 5. Implementation Rules

### General

- Gunakan TypeScript dengan tipe data yang jelas.
- Utamakan kode modular, sederhana, dan mudah dipelihara.
- Hindari duplikasi kode.
- Gunakan nama variabel, fungsi, dan komponen yang deskriptif.
- Tangani error API dan kondisi data kosong dengan benar.
- Jangan menyembunyikan error menggunakan fallback yang menyesatkan.
- Jangan menambahkan dependency tanpa kebutuhan yang jelas.
- Jangan menghapus fitur atau file yang sudah ada tanpa alasan dan persetujuan.

### Data Handling

TeamBalance menggunakan pendekatan estimasi workload dengan urutan:

1. Story Points.
2. Time-based estimation.
3. Issue count sebagai fallback.

Ketentuan:

- Deteksi field Story Points secara dinamis apabila memungkinkan.
- Jangan mengasumsikan ID field Story Points sama pada setiap Jira site.
- Tampilkan metode estimasi yang digunakan.
- Bedakan data yang tidak tersedia dengan nilai nol.
- Jangan membuat data Jira fiktif untuk menggantikan data aktual.
- Jika menggunakan mock data untuk pengembangan atau testing, tandai secara jelas.

### Workload Calculation

- Perhitungan harus deterministik.
- Gunakan rumus yang konsisten untuk seluruh anggota tim.
- Jangan menghasilkan rekomendasi berdasarkan asumsi yang tidak memiliki dasar data.
- Perhitungkan kapasitas anggota tim yang telah dikonfigurasi.
- Jelaskan alasan di balik setiap deteksi overload dan rekomendasi.
- Jangan mengubah data Jira sebagai akibat dari rekomendasi.

## 6. Security and Permissions

Keamanan dan permission Jira harus selalu dipatuhi.

- Gunakan autentikasi dan permission bawaan Atlassian Forge.
- Akses data melalui identitas pengguna yang sedang login.
- Jangan mencoba melewati permission Jira.
- Jangan mengambil data yang tidak dapat diakses pengguna.
- Jangan menyimpan credential atau API token secara hardcoded.
- Jangan mengekspos informasi sensitif melalui frontend atau log.
- Gunakan scope Forge seminimal mungkin sesuai kebutuhan fitur.
- Jangan menambahkan permission atau scope baru tanpa alasan yang jelas.

## 7. UI/UX Guidelines

Ikuti `docs/SPECIFICATION.md`.

- Prioritaskan keterbacaan informasi workload.
- Gunakan visualisasi yang membantu memahami distribusi beban kerja.
- Tampilkan indikator overload secara jelas.
- Sediakan informasi pendukung untuk setiap hasil analisis.
- Tampilkan empty state ketika belum ada data.
- Tampilkan loading state saat mengambil data.
- Tampilkan error state ketika permintaan gagal.
- Pastikan tampilan tetap usable pada ukuran layar yang berbeda.
- Jangan menambahkan fitur UI di luar scope tanpa persetujuan.

## 8. Testing and Quality Assurance

Setiap perubahan harus diverifikasi sebelum dinyatakan selesai.

Minimal lakukan pemeriksaan yang relevan:

- Unit test untuk business logic.
- Pengujian perhitungan workload.
- Pengujian deteksi overload.
- Pengujian identifikasi unassigned work.
- Pengujian fallback estimasi.
- Pengujian error handling.
- Pemeriksaan TypeScript.
- Pemeriksaan lint.
- Pemeriksaan build.

Gunakan Vitest untuk unit testing.

Ketentuan:

- Jangan mengklaim test berhasil jika belum dijalankan.
- Jangan mengarang hasil pengujian.
- Jika test gagal, laporkan error sebenarnya.
- Jangan menghapus atau melemahkan test hanya agar pipeline menjadi hijau.
- Jangan menganggap build berhasil hanya karena tidak ada error yang terlihat pada editor.

## 9. Git Workflow

Ikuti workflow Git yang aman dan kolaboratif.

- Periksa `git status` sebelum memulai pekerjaan.
- Gunakan branch terpisah untuk pekerjaan atau fitur yang relevan.
- Gunakan commit message yang deskriptif.
- Jangan melakukan force push.
- Jangan mengubah commit atau pekerjaan anggota tim lain tanpa izin.
- Jangan menghapus perubahan lokal yang belum di-commit.
- Jangan melakukan reset destruktif.
- Jangan memasukkan file rahasia, credential, atau konfigurasi lokal ke repository.
- Periksa `git diff` sebelum commit.
- Jangan menggabungkan perubahan ke branch utama tanpa mengikuti proses review tim.

## 10. Documentation Maintenance

Dokumentasi harus selalu sesuai dengan kondisi implementasi.

Perbarui dokumentasi terkait apabila terdapat:

- Perubahan arsitektur.
- Penambahan atau penghapusan fitur.
- Perubahan API atau data flow.
- Perubahan dependensi utama.
- Perubahan konfigurasi Forge.
- Perubahan keputusan teknis.
- Perubahan cara instalasi atau menjalankan aplikasi.

Jangan mengubah keputusan yang telah disepakati tanpa mencatat alasannya di `docs/DECISIONS.md`.

## 11. AI Agent Workflow

Setiap kali menerima task, ikuti urutan berikut:

### Step 1 — Understand

- Baca `AGENT.md`.
- Baca dokumentasi yang relevan.
- Pahami tujuan dan batasan task.
- Identifikasi file dan modul yang terdampak.

### Step 2 — Inspect

- Periksa struktur repository.
- Periksa branch dan `git status`.
- Periksa implementasi yang sudah tersedia.
- Identifikasi dependensi dan potensi konflik.

### Step 3 — Plan

- Buat rencana implementasi singkat.
- Tentukan file yang akan dibuat atau diubah.
- Identifikasi risiko dan kebutuhan testing.
- Jangan memperluas scope tanpa persetujuan.

### Step 4 — Implement

- Kerjakan sesuai task yang diberikan.
- Pertahankan kompatibilitas dengan arsitektur.
- Jangan menghapus pekerjaan yang sudah ada.
- Jangan mengubah bagian yang tidak berkaitan tanpa alasan.

### Step 5 — Verify

- Jalankan test yang relevan.
- Jalankan lint, type check, dan build jika tersedia.
- Periksa hasil perubahan menggunakan `git diff`.
- Pastikan tidak ada perubahan yang tidak disengaja.

### Step 6 — Report

Setelah selesai, laporkan:

1. Ringkasan pekerjaan.
2. File yang dibuat atau diubah.
3. Fitur atau perilaku yang berubah.
4. Test dan perintah yang dijalankan.
5. Hasil pengujian sebenarnya.
6. Kendala atau risiko yang ditemukan.
7. Pekerjaan yang masih tersisa.

## 12. Scope and Approval Rules

AI Agent harus mengikuti batasan berikut:

- Jangan memulai tahap roadmap berikutnya tanpa persetujuan pemilik proyek.
- Jangan mengubah product scope secara sepihak.
- Jangan mengganti teknologi utama tanpa persetujuan.
- Jangan mengubah keputusan arsitektur yang telah disepakati tanpa persetujuan.
- Jangan mengimplementasikan fitur tambahan yang tidak diminta.
- Jika menemukan konflik antar dokumen, laporkan terlebih dahulu.
- Jika instruksi task bertentangan dengan aturan keamanan atau prinsip read-only, hentikan pekerjaan dan minta klarifikasi.

**Persetujuan pemilik proyek diperlukan untuk perubahan besar, bukan untuk setiap perubahan kode kecil yang sudah tercakup dalam task.**

## 13. Priority Order

Jika terdapat konflik instruksi, gunakan urutan prioritas berikut:

1. Keamanan, permission, dan kebijakan Atlassian.
2. Instruksi eksplisit terbaru dari pemilik proyek.
3. Persyaratan produk dalam `docs/REQUIREMENTS.md`.
4. Keputusan arsitektur dalam `docs/ARCHITECTURE.md` dan `docs/DECISIONS.md`.
5. Spesifikasi UI/UX dalam `docs/SPECIFICATION.md`.
6. Roadmap dan pembagian tugas.
7. Praktik implementasi umum.

Jika konflik tetap tidak dapat diselesaikan, jangan menebak. Laporkan dan minta keputusan.

---

**Prinsip akhir:** Bangun TeamBalance sesuai scope, jaga integritas data Jira, pertahankan kualitas implementasi, dan selalu berikan bukti atas pekerjaan yang dinyatakan selesai.