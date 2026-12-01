# TeamBalance — Kepatuhan Codegeist 2026

Diverifikasi terhadap sumber resmi (1 Des 2026):
- https://codegeist2026.devpost.com/
- https://codegeist2026.devpost.com/rules
- https://developer.atlassian.com/platform/forge/

> Catatan: halaman devpost.com mengembalikan 403 ke pengambilan otomatis; persyaratan di bawah diverifikasi melalui konten resmi yang diindeks pencarian dan dicross-check. Disarankan memeriksa ulang halaman rules secara manual sebelum pengumpulan.

## 1. Persyaratan Resmi (terverifikasi)

| Persyaratan | Status |
|---|---|
| Membangun aplikasi menggunakan platform **Atlassian Forge** | ✅ Direncanakan — Forge Custom UI + Functions + Storage |
| Berintegrasi dengan **≥1 produk/kapabilitas Atlassian** (Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo) | ✅ Jira Cloud (REST + Agile API) |
| Memilih **satu kategori resmi** | ✅ **Apps for Software Teams** |
| Aplikasi fungsional yang **dapat diinstal dan diuji juri** | ✅ Tautan deploy + instalasi direncanakan |
| Menyediakan **tautan instalasi** | ⏳ Direncanakan (Fase 3) |
| **Dokumentasi bahasa Inggris** | ✅ Dokumen dalam bahasa Inggris; README + docs/ |
| **Video demo YouTube publik < 5 menit** | ⏳ Direncanakan (Fase 3) |
| Mengikuti persyaratan keamanan/izin/deployment Forge | ✅ Scope baca-saja, asUser, tanpa rahasia |
| Kode sumber publik | ⏳ Repo GitHub publik direncanakan |
| Proyek baru (atau diperbarui selama periode pengumpulan) | ✅ Proyek baru dimulai 1 Des 2026 |

## 2. Tanggal Penting (terverifikasi)

| Peristiwa | Tanggal |
|---|---|
| Deadline pengumpulan | **22 Des 2026 @ 12:00 siang PST** |
| Periode penjurian | 5 Jan – 3 Feb 2027 |
| Pemenang diumumkan | ±15 Feb 2027 |

## 3. Justifikasi Kategori — Apps for Software Teams

Deskripsi kategori Codegeist: *"Memberi tim dev konteks untuk ship dengan percaya diri — code review lebih cerdas, kesadaran deployment, triase isu yang benar-benar memahami apa yang penting."*

TeamBalance sesuai langsung:

- **Tim software** adalah pengguna eksplisit (tech lead engineering yang menjalankan sprint Jira Software).
- Memberikan **konteks untuk ship dengan percaya diri**: distribusi beban kerja yang adil mengurangi bottleneck dan risiko sprint.
- Merupakan aplikasi **Jira Software** (sprint, board, story points) — alat inti tim software.
- Membantu **triase isu** (deteksi pekerjaan belum ditugaskan) dan **kepercayaan perencanaan** (deteksi overload sebelum komitmen sprint).

Bukan Business Teams (tidak ada fokus marketing/sales/HR) dan bukan Specialized Industries (tidak ada alur kerja khusus vertikal).

## 4. Bukti Integrasi Forge (yang menunjukkan penggunaan Forge nyata)

Juri akan melihat:

- `manifest.yml` dengan modul `jira:globalPage` + `resource` Custom UI + `function` resolver.
- Penggunaan `@forge/bridge` `invoke()` + `requestJira()` di `static/`.
- Penggunaan `@forge/api` `api.asUser().requestJira()` di fungsi `src/`.
- Penyimpanan `@forge/kvs` untuk kapasitas/pengaturan.
- Scope granular (`read:jira-work`, `read:sprint:jira-software`, `read:jql:jira`, dll.).
- Deployment via `forge deploy`; instalasi via tautan yang dihasilkan Forge.

## 5. Kelayakan Bonus Prize (opsional)

| Hadiah | Jalur TeamBalance | Status |
|---|---|---|
| Best app with Teamwork Graph | Spike P2 — konsumsi TWG API untuk konteks "pekerjaan terkait" | Opsional, belum terverifikasi |
| Best Agents (Rovo) | Tidak direncanakan | Di luar cakupan |
| Best app with Atlassian MCP | Tidak direncanakan | Di luar cakupan |
| Best Marketplace published | Memerlukan listing Marketplace — proses berat | Kemungkinan dilewati; tautan instalasi sudah cukup |

Kelayakan hadiah inti **tidak** memerlukan bonus apa pun — integrasi Forge + Jira sudah memadai.

## 6. Checklist Hasil Pengumpulan

- [ ] Aplikasi Forge berfungsi yang di-deploy ke produksi
- [ ] Tautan instalasi (tautan `forge install` / shareable Forge)
- [ ] Repo GitHub publik dengan README + docs + source code
- [ ] Dokumentasi bahasa Inggris (README.md + docs/*)
- [ ] Video demo YouTube < 5 menit, tautan publik/unlisted
- [ ] Formulir pengumpulan Devpost terisi (deskripsi proyek, kategori, tautan, video)
- [ ] Tidak ada rahasia/kredensial di repo (verifikasi dengan secret scan sebelum publik)

## 7. Catatan & Kewaspadaan Kepatuhan

- **Khusus Forge**: semua komputasi berjalan di Atlassian Forge; tidak ada backend eksternal — selaras dengan persyaratan platform Forge.
- **Tanpa klaim palsu**: dokumen hanya mendeskripsikan perilaku API terverifikasi; cadangan estimasi jujur tentang keterbatasannya.
- **Aplikasi baca-saja**: tidak ada penulisan Jira — mengurangi risiko izin dan menyederhanakan tinjauan keamanan.
- **Penggunaan LLM**: tidak ada di MVP — Codegeist secara eksplisit menyatakan Forge LLM opsional.
- **Aturan aplikasi existing**: TeamBalance adalah kode baru di workspace ini; tidak ada kode IRIS yang digunakan ulang (sesuai aturan proyek).

## 8. Sumber Resmi Terverifikasi

- Beranda & rules Codegeist 2026 (devpost.com) — via konten resmi terindeks pencarian; disarankan cek manual ulang.
- Dokumentasi platform Forge: developer.atlassian.com/platform/forge/
- Custom UI + bridge: developer.atlassian.com/platform/forge/ (panduan Custom UI)
- Type-safety resolver: developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/
- Scope granular Jira Software: developer.atlassian.com/cloud/jira/software/scopes-for-oauth-2-3LO-and-forge-apps/
- Endpoint Agile REST API sprint: developer.atlassian.com/cloud/jira/software/rest/api-group-sprint/
