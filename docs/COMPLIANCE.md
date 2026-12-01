# Codegeist 2026 Compliance

Dokumen ini mencatat persyaratan Codegeist 2026, kesesuaian Codegeist-Aura, status pemenuhan, dan bukti yang harus disiapkan sebelum submission.

Referensi utama:
- https://codegeist2026.devpost.com/
- https://codegeist2026.devpost.com/rules
- https://developer.atlassian.com/platform/forge/

Tanggal pemeriksaan: 1 Desember 2026.

Aturan resmi Codegeist dapat berubah. Periksa kembali halaman rules sebelum submission. Jika terdapat perbedaan antara dokumen internal ini dan aturan resmi, aturan resmi yang berlaku.

## 1. Persyaratan Kompetisi

| Persyaratan | Ketentuan | Status Codegeist-Aura |
|---|---|---|
| Platform | Aplikasi harus dibangun menggunakan Atlassian Forge | Terpenuhi pada level scaffold dan deployment development |
| Integrasi Atlassian | Mengintegrasikan minimal satu produk atau kapabilitas Atlassian | Jira Global Page sudah dibuat; integrasi data workload belum selesai |
| Kategori | Memilih satu kategori utama | Target: Apps for Software Teams |
| Fungsionalitas | Dapat di-install dan diuji pada environment juri | Belum terpenuhi sepenuhnya; installation link untuk juri belum disiapkan |
| Video demonstrasi | Video YouTube publik dengan durasi kurang dari 5 menit | Belum dibuat |
| Materi submission | Seluruh materi berbahasa Inggris atau disertai terjemahan Inggris | Belum diverifikasi |
| Instruksi pengujian | Menyediakan instruksi konfigurasi dan penggunaan untuk juri | Dokumentasi internal tersedia; instruksi final submission belum disiapkan |
| Deskripsi proyek | Menjelaskan fitur, fungsi, dan teknologi yang digunakan | Belum final |
| Orisinalitas | Karya harus memenuhi ketentuan kepemilikan dan hak kekayaan intelektual | Perlu pemeriksaan akhir |
| Kesiapan aplikasi | Aplikasi harus berjalan konsisten sesuai demonstrasi dan deskripsi | Belum terpenuhi; fitur workload masih dalam pengembangan |

Status di atas membedakan keberhasilan teknis awal dari pemenuhan persyaratan submission. Deployment development tidak otomatis berarti aplikasi siap diuji oleh juri.

## 2. Jadwal Kompetisi

| Peristiwa | Jadwal |
|---|---|
| Periode registrasi | 27 Oktober – 22 Desember 2026 |
| Deadline submission | 22 Desember 2026, 12:00 PM PST |
| Periode penjurian | 5 Januari – 3 Februari 2027 |
| Pengumuman pemenang | Sekitar 15 Februari 2027 |

Sumber jadwal: https://codegeist2026.devpost.com/rules

Deadline harus diperlakukan sebagai batas akhir. Tim perlu menyelesaikan implementasi, pengujian, video, dan materi submission sebelum tanggal tersebut.

## 3. Kategori yang Dipilih

**Target kategori: Apps for Software Teams**

Kategori ini ditujukan untuk aplikasi yang membantu tim pengembangan perangkat lunak memperoleh konteks yang lebih baik dalam proses pengembangan dan pengiriman software.

Codegeist-Aura ditujukan untuk engineering team lead yang menggunakan Jira Software.

Kesesuaian konsep:

- Membantu memahami distribusi workload anggota tim.
- Mengidentifikasi anggota yang berpotensi mengalami overload.
- Menampilkan pekerjaan yang belum ditugaskan.
- Memberikan rekomendasi redistribusi pekerjaan berdasarkan kapasitas.
- Menyediakan informasi pendukung keputusan perencanaan sprint.

Kesesuaian konsep tidak otomatis membuktikan kelayakan aplikasi. Fitur tersebut harus benar-benar diimplementasikan, diuji, dan diperlihatkan dalam demonstrasi.

## 4. Bukti Penggunaan Atlassian Forge

Komponen teknis yang menjadi dasar integrasi:

| Komponen | Lokasi | Status |
|---|---|---|
| Forge manifest | `manifest.yml` | Terimplementasi |
| Jira Global Page | `manifest.yml` | Terimplementasi |
| Forge Resolver | `src/index.ts` | Entry dan handler dasar tersedia |
| Custom UI | `static/codegeist-aura/` | Scaffold frontend tersedia |
| Forge Bridge | `static/codegeist-aura/src/services/bridge.ts` | Implementasi tersedia |
| Forge API | Backend `src/` | Perlu verifikasi pemanggilan Jira API untuk fitur workload |
| Forge KVS | `src/storage/settingsStore.ts` | Lapisan storage tersedia; runtime read/write belum diverifikasi sepenuhnya |
| Jira workload retrieval | Backend | Belum diimplementasikan |
| Deployment development | Forge CLI | Berhasil |
| Instalasi development | Jira | Berhasil |

Identitas aplikasi:

    ari:cloud:ecosystem::app/cc5b2678-e6b4-4031-b6b3-87cd709baa3c

Situs Jira development:

    codegeist-aura.atlassian.net

Keberadaan manifest, resolver, bridge, dan deployment menunjukkan penggunaan Forge secara nyata. Namun, implementasi integrasi data Jira tetap harus dibuktikan melalui fitur yang berjalan.

Referensi dokumentasi:
- https://developer.atlassian.com/platform/forge/
- https://developer.atlassian.com/platform/forge/build-a-custom-ui-app-in-jira/
- https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/

## 5. Persyaratan Teknis dan Keamanan

Prinsip implementasi yang harus dipertahankan:

- Gunakan Atlassian Forge sebagai platform aplikasi.
- Gunakan permission minimum sesuai kebutuhan.
- Pertahankan karakteristik aplikasi read-only terhadap data Jira.
- Jangan menambahkan operasi yang mengubah issue, assignee, sprint, atau data Jira lainnya.
- Jangan menyimpan token dan kredensial secara hardcoded.
- Gunakan mekanisme autentikasi dan otorisasi Forge sesuai konteks pengguna.
- Jangan mengirim data ke layanan eksternal tanpa peninjauan arsitektur dan kepatuhan.
- Pastikan error dan keterbatasan data ditampilkan secara jelas.
- Jangan menyatakan fitur telah berjalan apabila belum diuji.

Permission yang saat ini tercantum pada manifest:

- `read:jira-work`
- `read:jira-user`
- `read:jql:jira`
- `read:issue-details:jira`
- `read:sprint:jira-software`
- `read:board-scope:jira-software`
- `read:project:jira`

Setiap penambahan permission harus memiliki alasan teknis dan melalui review sebelum diterapkan.

Referensi:
- https://developer.atlassian.com/platform/forge/
- https://developer.atlassian.com/cloud/jira/software/scopes-for-oauth-2-3LO-and-forge-apps/

## 6. Bonus Prize

Bonus prize bersifat opsional dan tidak menggantikan persyaratan kategori utama.

| Bonus Prize | Persyaratan Utama | Keputusan Proyek |
|---|---|---|
| Best Agents | Menggunakan modul Rovo Agent atau kapabilitas agent yang ditentukan aturan | Di luar scope saat ini |
| Best app with Atlassian MCP | Mengekspos tools melalui Atlassian MCP menggunakan modul yang ditentukan | Di luar scope saat ini |
| Best apps with Teamwork Graph integration | Menghubungkan atau menggunakan data melalui Teamwork Graph API | Belum direncanakan |
| Best Marketplace published app | Dipublikasikan atau diajukan untuk listing Marketplace | Opsional; bukan target MVP |

Jangan mengklaim kelayakan bonus prize tanpa implementasi dan bukti yang sesuai aturan resmi.

Referensi lengkap:
https://codegeist2026.devpost.com/rules

## 7. Kriteria Penilaian

Submission yang memenuhi persyaratan awal akan dinilai berdasarkan lima kriteria berikut:

| Kriteria | Fokus Evaluasi | Implikasi untuk Codegeist-Aura |
|---|---|---|
| Technological Implementation | Implementasi nyata, berfungsi, dan tidak sekadar demo hardcoded | Integrasi Jira dan perhitungan workload harus berjalan |
| Design | Pengalaman produk yang lengkap dan koheren | Dashboard harus mudah dipahami dan konsisten |
| Potential Impact | Dampak nyata terhadap pengguna dan masalah yang diselesaikan | Tunjukkan bagaimana informasi workload membantu team lead |
| Innovation / Idea | Kebaruan dan perbedaan solusi | Jelaskan nilai tambah analisis distribusi workload |
| Presentation | Kejelasan demonstrasi dan penyampaian solusi | Video harus memperlihatkan alur aplikasi secara end-to-end |

Kelima kriteria memiliki bobot yang sama menurut aturan kompetisi.

Implikasi penting: aplikasi tidak cukup hanya memiliki tampilan menarik. Juri harus dapat mencoba fungsi utama dan melihat hasil yang sesuai dengan deskripsi serta video.

## 8. Checklist Submission

### A. Aplikasi

- [ ] Fitur utama telah diimplementasikan.
- [ ] Integrasi Jira telah diuji dengan data nyata.
- [ ] Perhitungan workload dan kapasitas telah diverifikasi.
- [ ] Deteksi overload telah diverifikasi.
- [ ] Deteksi pekerjaan belum ditugaskan telah diverifikasi.
- [ ] Rekomendasi redistribusi telah diuji.
- [ ] Pengaturan kapasitas telah diuji.
- [ ] Tidak ada operasi yang mengubah data Jira.
- [ ] Aplikasi berhasil di-deploy ke environment yang sesuai.
- [ ] Installation link untuk juri tersedia dan dapat digunakan.
- [ ] Aplikasi dapat diuji sesuai instruksi submission.

### B. Dokumentasi dan Materi

- [ ] Deskripsi proyek final dalam bahasa Inggris.
- [ ] Penjelasan penggunaan Atlassian Forge.
- [ ] Instruksi instalasi dan konfigurasi untuk juri.
- [ ] Instruksi pengujian fitur utama.
- [ ] Video demonstrasi berdurasi kurang dari 5 menit.
- [ ] Video diunggah ke YouTube dan dapat diakses publik.
- [ ] Seluruh materi submission berbahasa Inggris atau memiliki terjemahan Inggris.
- [ ] Tautan repository dan dokumentasi diperiksa jika disertakan.

### C. Pemeriksaan Akhir

- [ ] Pemeriksaan secret dan kredensial.
- [ ] Pemeriksaan permission dan keamanan.
- [ ] Pemeriksaan lisensi dependency dan aset.
- [ ] Pemeriksaan kepemilikan serta orisinalitas proyek.
- [ ] Semua tautan submission diuji.
- [ ] Formulir Devpost lengkap.
- [ ] Kategori dan bonus prize dipilih dengan benar.
- [ ] Submission dikirim sebelum deadline.

## 9. Risiko Kepatuhan

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Integrasi Jira belum selesai | Gagal memenuhi ekspektasi aplikasi fungsional | Prioritaskan alur data Jira end-to-end |
| Installation link belum tersedia | Juri tidak dapat menguji aplikasi | Siapkan proses sharing aplikasi Forge |
| Demo tidak sesuai implementasi | Mengurangi kredibilitas submission | Rekam berdasarkan versi aplikasi yang sudah diuji |
| Materi tidak berbahasa Inggris | Tidak memenuhi persyaratan bahasa | Siapkan versi Inggris atau terjemahan |
| Permission berlebihan | Risiko keamanan dan review | Gunakan scope minimum |
| Secret masuk repository | Risiko keamanan dan pelanggaran | Lakukan pemeriksaan sebelum publikasi |
| Klaim fitur tidak akurat | Ketidaksesuaian deskripsi dan aplikasi | Cocokkan dokumentasi dengan bukti aktual |
| Keterlambatan submission | Kehilangan kesempatan mengikuti kompetisi | Selesaikan pekerjaan berdasarkan prioritas TASK.md |

## 10. Orisinalitas dan Hak Kekayaan Intelektual

Sebelum submission, pastikan:

- Proyek memenuhi ketentuan karya asli dalam aturan kompetisi.
- Seluruh anggota tim memahami dan menyetujui kepemilikan hasil pekerjaan.
- Dependency dan aset pihak ketiga digunakan sesuai lisensinya.
- Aset visual, ikon, font, dan materi demonstrasi tidak melanggar hak pihak lain.
- Musik dan materi berhak cipta dalam video hanya digunakan jika memiliki izin yang diperlukan.
- Tidak ada materi rahasia atau data pribadi yang tidak semestinya dimasukkan ke submission.

Ketentuan kepemilikan dan lisensi harus diperiksa berdasarkan aturan resmi Codegeist.

## 11. Sumber Resmi

1. Codegeist 2026 - Homepage:
   https://codegeist2026.devpost.com/

2. Codegeist 2026 - Official Rules:
   https://codegeist2026.devpost.com/rules

3. Atlassian Forge:
   https://developer.atlassian.com/platform/forge/

4. Build a Custom UI App in Jira:
   https://developer.atlassian.com/platform/forge/build-a-custom-ui-app-in-jira/

5. Forge Resolver:
   https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/

6. Jira Software Scopes:
   https://developer.atlassian.com/cloud/jira/software/scopes-for-oauth-2-3LO-and-forge-apps/

7. Jira Software Agile REST API:
   https://developer.atlassian.com/cloud/jira/software/rest/api-group-sprint/

8. Sharing Forge Apps:
   https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app

## 12. Dokumen Terkait

- [README](../README.md)
- [Requirements](REQUIREMENTS.md)
- [Architecture](ARCHITECTURE.md)
- [Specification](SPECIFICATION.md)
- [Task](TASK.md)
- [Context](CONTEXT.md)
- [Team](TEAM.md)
- [Setup](SETUP.md)
- [Decisions](DECISIONS.md)
- [Agent Instructions](../AGENT.md)
