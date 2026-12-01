# AGENT.md

# Codegeist-Aura — AI Agent Development Guidelines

Dokumen ini menetapkan aturan kerja bagi AI coding agent yang membantu pengembangan Codegeist-Aura. Seluruh implementasi harus mengikuti ruang lingkup produk, arsitektur, keputusan teknis, dan tahapan yang telah disetujui pemilik proyek.

---

## 1. Project Context

Codegeist-Aura adalah aplikasi Atlassian Forge untuk Jira yang membantu Engineering Team Lead memahami distribusi workload anggota tim.

Tujuan produk:
- Menampilkan workload setiap anggota tim.
- Membandingkan workload dengan kapasitas yang dikonfigurasi.
- Mendeteksi anggota yang mengalami overload.
- Mengidentifikasi pekerjaan yang belum memiliki assignee.
- Menganalisis distribusi workload berdasarkan sprint.
- Memberikan rekomendasi redistribusi pekerjaan secara deterministik.
- Menyediakan pengaturan kapasitas dan laporan tim.

### Product Constraints

Codegeist-Aura menggunakan prinsip read-only terhadap data Jira.

Ketentuan:
- Tidak membuat, mengubah, atau menghapus issue Jira.
- Tidak mengubah assignee, sprint, status, atau atribut issue.
- Tidak melakukan mutasi data Jira sebagai akibat dari rekomendasi.
- Seluruh analisis harus berdasarkan data yang dapat diakses pengguna.
- Rekomendasi merupakan informasi advisory, bukan tindakan otomatis.
- Data yang tidak tersedia harus dibedakan dari nilai nol.
- Hasil analisis harus dapat ditelusuri ke sumber datanya.

Jangan memperluas tujuan produk tanpa persetujuan pemilik proyek.

---

## 2. Documentation References

Sebelum mengerjakan task, baca dokumen yang relevan.

| Dokumen | Tanggung Jawab |
|---|---|
| `README.md` | Ringkasan produk, status, dan cara menjalankan proyek |
| `docs/REQUIREMENTS.md` | Kebutuhan fungsional, nonfungsional, dan batasan produk |
| `docs/ARCHITECTURE.md` | Arsitektur sistem, komponen, dan alur data |
| `docs/SPECIFICATION.md` | Spesifikasi UI/UX dan perilaku antarmuka |
| `docs/TASK.md` | Tahapan implementasi dan checklist pekerjaan |
| `docs/CONTEXT.md` | Status aktual, lingkungan, hasil verifikasi, dan bukti |
| `docs/TEAM.md` | Pembagian tanggung jawab tim |
| `docs/COMPLIANCE.md` | Ketentuan dan kepatuhan Codegeist |
| `docs/DECISIONS.md` | Keputusan teknis dan alasan pengambilannya |

Jangan mengasumsikan isi dokumen berdasarkan nama file. Baca dokumen yang relevan sebelum membuat keputusan.

Jika terdapat ketidaksesuaian antara dokumentasi dan implementasi aktual:
1. Periksa kode dan konfigurasi yang benar-benar ada.
2. Identifikasi perbedaan dengan dokumentasi.
3. Laporkan konflik yang memengaruhi ruang lingkup atau arsitektur.
4. Jangan diam-diam mengubah keputusan yang telah disepakati.

### TASK.md and CONTEXT.md

Kedua dokumen ini wajib digunakan selama implementasi.

Aturan `docs/TASK.md`:
- Menjadi acuan urutan tahapan implementasi.
- Jangan memulai tahap berikutnya tanpa persetujuan pemilik proyek.
- Kerjakan hanya task yang telah diberikan atau disetujui.
- Checklist `[x]` hanya boleh digunakan jika pekerjaan selesai dan memiliki bukti.
- Keberadaan file, interface, komponen, atau scaffold bukan bukti bahwa fitur telah berfungsi.
- Jangan mengubah prioritas atau ruang lingkup task secara sepihak.

Aturan `docs/CONTEXT.md`:
- Catat hasil verifikasi yang benar-benar dilakukan.
- Catat perintah, lingkungan, hasil aktual, dan referensi bukti.
- Bedakan hasil pengujian lokal dengan verifikasi runtime di Jira.
- Gunakan status PASS, FAIL, PARTIAL, BLOCKED, NOT VERIFIED, atau NOT IMPLEMENTED sesuai kondisi sebenarnya.
- Jangan mengarang hasil, output, screenshot, atau bukti.
- Jangan mencatat pengujian yang hanya direncanakan sebagai pengujian yang sudah selesai.

Setiap checklist `[x]` dalam TASK.md harus memiliki bukti yang dapat diperiksa.

---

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

Ketentuan:
- Jangan mengganti teknologi utama tanpa alasan teknis dan persetujuan pemilik proyek.
- Jangan menambahkan framework atau layanan eksternal hanya karena lebih praktis.
- Periksa versi dependency dan kompatibilitas sebelum melakukan perubahan.
- Jangan memperbarui dependency utama secara massal tanpa memeriksa dampaknya.
- Pertahankan kompatibilitas dengan runtime dan batasan platform Forge.

---

## 4. Architecture Guidelines

Gunakan `docs/ARCHITECTURE.md` sebagai acuan utama.

Prinsip implementasi:

1. Pisahkan frontend, backend Forge Resolver, dan business logic.
2. Letakkan perhitungan workload pada modul yang dapat diuji secara independen.
3. Hindari ketergantungan business logic terhadap Forge API.
4. Gunakan Forge Resolver sebagai jalur komunikasi frontend dan backend.
5. Gunakan Forge KVS untuk konfigurasi aplikasi yang memerlukan persistence.
6. Gunakan `api.asUser()` untuk mengakses Jira sesuai identitas dan permission pengguna.
7. Hindari backend eksternal yang tidak diperlukan.
8. Gunakan shared types untuk kontrak data yang digunakan lintas modul.
9. Hindari duplikasi perhitungan atau business rules pada frontend dan backend.
10. Pertahankan batas tanggung jawab setiap modul.

Jangan membuat perubahan arsitektur besar untuk menyelesaikan task kecil.

Jika perubahan arsitektur memang diperlukan:
- Jelaskan masalah yang ingin diselesaikan.
- Jelaskan alternatif yang dipertimbangkan.
- Jelaskan dampak terhadap modul yang sudah ada.
- Minta persetujuan sebelum mengubah keputusan arsitektur.

---

## 5. Implementation Rules

### 5.1 General Code Quality

- Gunakan TypeScript dengan tipe data yang jelas.
- Utamakan kode modular dan mudah dipelihara.
- Hindari penggunaan `any` tanpa alasan yang kuat.
- Hindari duplikasi kode.
- Gunakan nama variabel, fungsi, tipe, dan komponen yang deskriptif.
- Tangani error API dan kondisi data kosong secara eksplisit.
- Jangan menyembunyikan error menggunakan fallback yang menyesatkan.
- Jangan menambahkan dependency tanpa kebutuhan yang jelas.
- Jangan menghapus file atau fitur yang sudah ada tanpa alasan dan persetujuan.
- Jangan mengganti implementasi yang sudah berfungsi tanpa memahami dampaknya.
- Pertahankan pola kode yang konsisten dengan repository.

### 5.2 Existing Code Preservation

Sebelum mengubah file:

1. Baca implementasi yang sudah ada.
2. Identifikasi fungsi dan dependensi yang digunakan.
3. Periksa apakah perubahan dapat memengaruhi modul lain.
4. Pertahankan perilaku yang tidak termasuk dalam task.
5. Hindari rewrite seluruh file jika perubahan lokal sudah cukup.

Jangan menghapus konfigurasi, test, dependency, atau fitur yang tidak berkaitan dengan task.

Jika menemukan kode yang tampak tidak digunakan, jangan langsung menghapusnya. Periksa referensi dan laporkan jika penghapusannya berada di luar scope.

### 5.3 Data Handling

Codegeist-Aura menggunakan urutan estimasi workload:

1. Story Points.
2. Time-based estimation.
3. Issue count sebagai fallback.

Ketentuan:

- Deteksi field Story Points secara dinamis apabila memungkinkan.
- Jangan mengasumsikan ID field Story Points sama pada setiap Jira site.
- Sediakan mekanisme override jika diperlukan dan disetujui.
- Tampilkan metode estimasi yang digunakan.
- Jangan mencampur satuan estimasi yang berbeda dalam satu perhitungan.
- Bedakan data tidak tersedia, tidak valid, dan bernilai nol.
- Jangan membuat data Jira fiktif untuk menggantikan data aktual.
- Jika mock data digunakan untuk development atau testing, tandai dengan jelas.
- Jangan mengubah data sumber saat melakukan normalisasi.
- Perhatikan paginasi, batas API, dan kemungkinan respons parsial.

### 5.4 Workload Calculation

- Perhitungan harus deterministik.
- Gunakan business rules yang konsisten untuk seluruh anggota.
- Perhitungkan kapasitas yang telah dikonfigurasi.
- Bedakan kapasitas aktual dan kapasitas yang hanya disarankan.
- Jangan mengasumsikan anggota memiliki kapasitas penuh tanpa konfigurasi atau aturan yang jelas.
- Jelaskan alasan setiap deteksi overload.
- Pastikan issue yang menjadi dasar analisis dapat ditelusuri.
- Jangan menghasilkan rekomendasi berdasarkan data yang tidak tersedia.
- Jangan mengubah data Jira sebagai akibat dari rekomendasi.
- Letakkan perhitungan utama dalam modul yang dapat diuji tanpa koneksi Jira.

---

## 6. Security and Permissions

Keamanan dan permission Jira wajib dipatuhi.

- Gunakan autentikasi dan permission bawaan Atlassian Forge.
- Akses data melalui identitas pengguna yang sedang login.
- Gunakan `api.asUser()` untuk request Jira yang membutuhkan konteks pengguna.
- Jangan mencoba melewati permission Jira.
- Jangan mengambil data yang tidak dapat diakses pengguna.
- Jangan menyimpan credential atau API token secara hardcoded.
- Jangan mengekspos informasi sensitif melalui frontend atau log.
- Gunakan scope Forge seminimal mungkin sesuai kebutuhan fitur.
- Jangan menambahkan permission atau scope baru tanpa alasan yang jelas.
- Jangan mengirim data Jira ke layanan eksternal tanpa persetujuan dan tinjauan compliance.
- Validasi input sebelum digunakan dalam request atau perhitungan.
- Tangani error permission tanpa mengungkap informasi yang tidak semestinya.

Setiap perubahan pada `manifest.yml` harus diperiksa terhadap kebutuhan fitur dan dampaknya terhadap permission aplikasi.

---

## 7. UI/UX Guidelines

Ikuti `docs/SPECIFICATION.md`.

Prinsip antarmuka:

- Prioritaskan keterbacaan informasi workload.
- Gunakan visualisasi yang membantu memahami distribusi beban kerja.
- Tampilkan indikator overload secara konsisten.
- Sertakan informasi pendukung untuk hasil analisis.
- Tampilkan sumber dan satuan estimasi.
- Sediakan empty state ketika data belum tersedia.
- Sediakan loading state ketika mengambil data.
- Sediakan error state ketika permintaan gagal.
- Bedakan data kosong dari kegagalan pengambilan data.
- Pastikan tampilan tetap dapat digunakan pada ukuran layar berbeda.
- Ikuti tema dan pola visual yang sesuai dengan lingkungan Atlassian.
- Jangan menambahkan fitur UI di luar scope tanpa persetujuan.

Jangan membuat angka, grafik, atau status workload seolah-olah berasal dari Jira apabila data tersebut masih berupa mock data.

---

## 8. Testing and Quality Assurance

Setiap perubahan harus diverifikasi sebelum dinyatakan selesai.

Gunakan Vitest untuk unit testing.

Pemeriksaan yang relevan meliputi:

- Unit test business logic.
- Pengujian perhitungan workload.
- Pengujian kapasitas dan utilisasi.
- Pengujian deteksi overload.
- Pengujian identifikasi unassigned work.
- Pengujian fallback estimasi.
- Pengujian determinisme rekomendasi.
- Pengujian error handling.
- Pengujian kondisi data kosong.
- Pengujian paginasi dan respons API.
- Pemeriksaan TypeScript.
- Pemeriksaan lint.
- Pemeriksaan build.
- Pengujian runtime pada Forge apabila perubahan memengaruhi integrasi platform.

Perintah pemeriksaan lokal yang tersedia:

- `npm run typecheck`
- `npm test`
- `npm run lint`
- `npm run build`
- `forge lint`

Ketentuan:

- Jalankan test yang relevan dengan perubahan.
- Jangan mengklaim test berhasil jika belum dijalankan.
- Jangan mengarang hasil pengujian.
- Jika test gagal, laporkan error sebenarnya.
- Jangan menghapus atau melemahkan test hanya agar pipeline menjadi hijau.
- Jangan menganggap build berhasil hanya karena tidak ada error pada editor.
- Jangan menganggap pengujian lokal sebagai bukti runtime Jira.
- Jangan menandai fitur selesai jika skenario penerimaan belum diverifikasi.

Jika suatu pemeriksaan tidak dapat dijalankan, jelaskan penyebabnya dan tandai sebagai NOT VERIFIED atau BLOCKED.

---

## 9. Git and Repository Operations

Pemilik proyek bertanggung jawab atas seluruh operasi Git.

AI coding agent tidak boleh menjalankan operasi Git tanpa instruksi eksplisit dari pemilik proyek.

Operasi yang memerlukan instruksi eksplisit meliputi:

- `git add`
- `git commit`
- `git push`
- `git pull`
- `git fetch`
- `git merge`
- `git rebase`
- `git checkout`
- `git switch`
- `git reset`
- `git clean`
- Pembuatan atau penghapusan branch
- Perubahan remote repository

Ketentuan tambahan:

- Jangan melakukan commit atau push secara otomatis.
- Jangan melakukan force push.
- Jangan melakukan reset atau clean yang dapat menghapus perubahan.
- Jangan menimpa perubahan lokal yang belum disimpan.
- Jangan mengubah pekerjaan anggota tim lain tanpa izin.
- Jangan menghapus file hanya untuk merapikan repository.
- Jangan memasukkan secret, credential, atau konfigurasi lokal ke repository.
- Jika diminta melakukan pemeriksaan Git, tampilkan hasilnya tanpa melakukan mutasi.
- Jika perubahan sudah selesai, berikan ringkasan file yang berubah agar pemilik proyek dapat meninjau dan mengelola Git sendiri.

Jangan menganggap penyelesaian task berarti agent juga harus melakukan commit atau push.

---

## 10. Documentation Maintenance

Dokumentasi harus sesuai dengan kondisi implementasi aktual.

Perbarui dokumen terkait apabila terdapat:

- Perubahan arsitektur.
- Penambahan atau penghapusan fitur.
- Perubahan API atau data flow.
- Perubahan dependency utama.
- Perubahan konfigurasi Forge.
- Perubahan keputusan teknis.
- Perubahan cara instalasi atau menjalankan aplikasi.
- Perubahan hasil pengujian.
- Perubahan status implementasi.

Ketentuan:

- Gunakan istilah yang konsisten dengan dokumentasi proyek.
- Tulis secara teknis, ringkas, dan spesifik.
- Hindari klaim yang tidak memiliki bukti.
- Jangan mendokumentasikan fitur yang belum diimplementasikan sebagai fitur tersedia.
- Jangan menghapus keputusan lama tanpa menjelaskan alasannya.
- Catat keputusan baru di `docs/DECISIONS.md` jika berdampak pada arah teknis proyek.
- Catat status dan bukti verifikasi di `docs/CONTEXT.md`.
- Sinkronkan checklist `docs/TASK.md` dengan kondisi aktual setelah verifikasi.

Dokumentasi bukan pengganti implementasi atau pengujian.

---

## 11. AI Agent Workflow

Setiap task harus mengikuti urutan kerja berikut.

### Step 1 — Understand

- Baca `AGENT.md`.
- Baca dokumentasi yang relevan.
- Pahami tujuan task dan kriteria penerimaan.
- Identifikasi batasan teknis dan produk.
- Pastikan task sesuai tahap aktif dalam `docs/TASK.md`.

### Step 2 — Inspect

- Periksa struktur repository.
- Periksa implementasi yang sudah tersedia.
- Periksa dependency dan konfigurasi yang relevan.
- Identifikasi file yang terdampak.
- Periksa kemungkinan konflik dengan pekerjaan yang sudah ada.
- Jangan mengubah file sebelum memahami fungsinya.

### Step 3 — Plan

- Buat rencana implementasi singkat.
- Tentukan file yang akan dibuat atau diubah.
- Jelaskan perubahan perilaku yang diharapkan.
- Identifikasi risiko dan kebutuhan testing.
- Minta klarifikasi jika requirement ambigu.
- Minta persetujuan jika task mengubah scope atau arsitektur.

### Step 4 — Implement

- Kerjakan hanya task yang disetujui.
- Pertahankan kompatibilitas dengan arsitektur.
- Gunakan pola implementasi yang sudah ada.
- Jangan menghapus pekerjaan yang sudah tersedia.
- Jangan mengubah bagian yang tidak berkaitan tanpa alasan.
- Jangan menambahkan fitur tambahan yang tidak diminta.

### Step 5 — Verify

- Jalankan test yang relevan.
- Jalankan typecheck, lint, dan build jika tersedia.
- Jalankan pemeriksaan Forge jika perubahan memengaruhi aplikasi.
- Periksa perubahan file.
- Pastikan tidak ada perubahan yang tidak disengaja.
- Pisahkan hasil lokal dari hasil pengujian runtime.
- Catat hasil sebenarnya.

### Step 6 — Report

Setelah selesai, berikan laporan yang memuat:

1. Ringkasan pekerjaan.
2. File yang dibuat atau diubah.
3. Perubahan fungsi atau perilaku.
4. Test dan perintah yang dijalankan.
5. Hasil pengujian sebenarnya.
6. Bagian yang belum diverifikasi.
7. Kendala atau risiko yang ditemukan.
8. Pekerjaan yang masih tersisa.
9. Status task terhadap checklist TASK.md.

Jangan menyatakan pekerjaan selesai apabila kriteria penerimaan belum terpenuhi.

---

## 12. Scope and Approval Rules

AI Agent wajib mengikuti batasan berikut:

- Jangan memulai tahap TASK berikutnya tanpa persetujuan pemilik proyek.
- Jangan mengubah product scope secara sepihak.
- Jangan mengganti teknologi utama tanpa persetujuan.
- Jangan mengubah keputusan arsitektur yang telah disepakati tanpa persetujuan.
- Jangan mengimplementasikan fitur tambahan yang tidak diminta.
- Jangan mengubah permission Forge tanpa alasan dan persetujuan.
- Jangan melakukan operasi Git tanpa instruksi eksplisit.
- Jangan menghapus atau mengganti pekerjaan anggota tim lain tanpa izin.
- Jika menemukan konflik antar dokumen, laporkan terlebih dahulu.
- Jika requirement tidak jelas, minta klarifikasi sebelum membuat asumsi yang berdampak besar.
- Jika instruksi bertentangan dengan keamanan, permission, atau prinsip read-only, hentikan bagian yang bermasalah dan minta klarifikasi.

Persetujuan diperlukan untuk perubahan scope, arsitektur, teknologi, dan keputusan yang berdampak besar. Perubahan kode kecil yang sudah tercakup dalam task yang disetujui dapat dikerjakan tanpa meminta persetujuan berulang.

---

## 13. Instruction Priority

Jika terdapat konflik instruksi, gunakan urutan prioritas berikut:

1. Keamanan, permission, dan kebijakan platform Atlassian.
2. Instruksi eksplisit terbaru dari pemilik proyek.
3. Persyaratan produk dalam `docs/REQUIREMENTS.md`.
4. Keputusan teknis dalam `docs/DECISIONS.md`.
5. Arsitektur dalam `docs/ARCHITECTURE.md`.
6. Spesifikasi UI/UX dalam `docs/SPECIFICATION.md`.
7. Tahapan implementasi dalam `docs/TASK.md`.
8. Pembagian tanggung jawab dalam `docs/TEAM.md`.
9. Praktik implementasi umum.

Jika konflik tidak dapat diselesaikan berdasarkan urutan tersebut, jangan menebak. Jelaskan konflik dan minta keputusan pemilik proyek.

---

## 14. Definition of Done

Task hanya dapat dinyatakan selesai apabila seluruh kriteria yang relevan terpenuhi:

- Implementasi sesuai requirement yang disetujui.
- Perubahan tidak merusak fungsi yang sudah ada.
- Error dan kondisi tepi yang relevan telah ditangani.
- Test yang relevan telah dijalankan.
- Typecheck, lint, dan build telah diperiksa sesuai kebutuhan.
- Hasil pengujian dilaporkan secara akurat.
- Dokumentasi terkait telah diperbarui.
- Status dan bukti telah dicatat di CONTEXT.md.
- Checklist TASK.md diperbarui hanya jika bukti sudah tersedia.
- Tidak ada operasi Git yang dilakukan tanpa instruksi pemilik proyek.

Task yang belum memenuhi kriteria di atas harus dilaporkan sebagai PARTIAL, BLOCKED, atau NOT VERIFIED sesuai kondisinya.

---

**Prinsip akhir:** Bangun Codegeist-Aura sesuai scope yang disetujui, jaga integritas data Jira, pertahankan pekerjaan yang sudah ada, dan berikan bukti yang dapat diperiksa untuk setiap pekerjaan yang dinyatakan selesai.
