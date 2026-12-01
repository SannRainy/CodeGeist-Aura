# TeamBalance — Pembagian Tugas Dua Orang

Tim: **TM1** (product owner, akses Atlassian, uji penerimaan, pengumpulan) · **TM2** (technical reviewer, QA, usability, bantuan demo) · **Devin** (implementer utama — arsitektur, kode, pengujian, dokumentasi).

Devin mengimplementasikan; manusia memiliki keputusan domain, verifikasi, dan apa pun yang memerlukan akses akun. Pekerjaan dibagi agar setiap manusia memiliki domain review/kepemilikan yang jelas — tanpa layanan terpisah atau modul duplikat.

---

## Matriks Kepemilikan

| Area | Implementasi | Review / Verifikasi | Penerimaan |
|---|---|---|---|
| Scaffold Forge, manifest, deploy | Devin | TM1 | TM1 menginstal di situs Jira |
| Integrasi Jira API (`jiraService`, scope) | Devin | TM1 (lensa admin Jira) | TM1 mengonfirmasi data nyata |
| Logika bersama (`calculations`, `recommendations`, types) | Devin | TM2 | TM2 memvalidasi skenario uji |
| Tampilan frontend (6 layar) | Devin | TM2 (usability) | TM2 tanda tangan UX |
| Grafik / polesan UI | Devin | TM2 | TM2 QA visual |
| Storage / pengaturan kapasitas | Devin | TM1 | TM1 mengonfigurasi kapasitas nyata |
| Unit + integration test | Devin menulis; TM2 mereview cakupan | TM2 | TM2 menjalankan skenario uji |
| Uji kasus tepi / izin | Devin memperbaiki | TM2 mengeksekusi | TM2 melaporkan bug |
| Tinjauan keamanan (scope, tanpa rahasia) | Devin cek mandiri | TM1 + TM2 | Checklist bersama |
| Video demo | TM1 bercerita | TM2 membantu | Keduanya latihan |
| Pengumpulan Devpost | TM1 | TM2 membaca ulang | TM1 submit |
| Akurasi dokumentasi | Devin membuat draf | TM1 produk, TM2 teknis | Semua menyetujui |

## Aturan Integrasi

1. **Kontrak bersama didahulukan**: `src/shared/types.ts` (dan tipe frontend yang cermin) adalah satu-satunya kontrak. Setiap perubahan bentuk API memerlukan pembaruan tipe + kedua konsumen dalam commit yang sama.
2. **Batas logika murni**: `shared/calculations.ts` dan `shared/recommendations.ts` tidak mengandung impor Forge/Jira — dapat diuji unit secara terisolasi dan digunakan ulang oleh tampilan mana pun.
3. **Antarmuka resolver stabil**: frontend hanya berbicara dengan backend melalui panggilan `invoke()` bertipe yang didefinisikan di `shared/types.ts`. Refactor internal backend tidak memengaruhi kontrak UI.
4. **Tanpa impor silang**: frontend tidak pernah mengimpor modul khusus backend (`@forge/api`); backend tidak pernah mengimpor React.
5. **Strategi branch**: `main` = dapat di-deploy; feature branch per milestone (`p0-core`, `p1-features`, `polish`). PR kecil, TM2 mereview kode, TM1 mereview perubahan terkait produk.
6. **Commit**: conventional commits (`feat:`, `fix:`, `docs:`); Devin membuat draf, manusia mana pun dapat merge setelah review.

## Irama Mingguan (disarankan)

- **Standup async harian**: 15 menit via chat — blocker, terutama apa pun yang memerlukan akses akun Atlassian (segera arahkan ke TM1).
- **Sinkronisasi pertengahan minggu**: demo progres, sesuaikan peta jalan.
- **Jumat**: TM2 menjalankan skenario uji yang terkumpul; triase bug; TM1 memverifikasi status deploy.

## Tanggung Jawab Pengujian

| Lapisan | Penanggung jawab | Alat |
|---|---|---|
| Unit test (calculations, recommendations, estimation) | Devin | Vitest |
| Integration test resolver (Jira dimock) | Devin | Vitest |
| Skenario QA manual (data Jira nyata) | TM2 | Checklist di docs |
| Uji izin/kasus tepi | TM2 + Devin | Situs Jira nyata |
| Uji penerimaan vs PRD | TM1 | Checklist kriteria penerimaan |
| Latihan demo | TM1 + TM2 | Rehearsal terekam |

## Alur Review & Merge

1. Devin membuka PR → cek lokal/CI (`forge lint`, `tsc --noEmit`, `vitest run`, `npm run build` untuk Custom UI).
2. TM2 mereview kualitas kode + menjalankan pengujian relevan.
3. TM1 mereview perubahan terkait produk (copy UI, alur, perilaku Jira-facing).
4. Merge ke `main` → `forge deploy` hanya dari `main` (atau rilis bertag).
5. Dokumentasi diperbarui dalam PR yang sama dengan perubahan yang dideskripsikannya.

## Eskalasi

- Apa pun yang memerlukan login Atlassian, admin situs, atau deploy yang tidak dapat dibatalkan → **TM1** (satu-satunya manusia dengan akses akun).
- Sengketa cakupan produk → TM1 memutuskan (product owner).
- Sengketa trade-off teknis → Devin mengusulkan, TM2 mereview, TM1 menjadi wasit jika perlu.
- Risiko deadline → urutan pemotongan yang didefinisikan di ROADMAP.md berlaku secara otomatis.
