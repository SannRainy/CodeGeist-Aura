# TeamBalance — Keputusan & ADR

Format: **Keputusan · Konteks · Alternatif · Pilihan · Konsekuensi · Status**

---

## ADR-001: Custom UI (React+TS) daripada UI Kit

**Konteks**: Memerlukan grafik, tabel padat, tata letak dasbor kustom.
**Alternatif**: Forge UI Kit (`@forge/react`), Custom UI.
**Pilihan**: **Custom UI** — Vite + React + TypeScript di dalam iframe.
**Mengapa**: Grafik (Chart.js), tata letak kompleks, dan desain responsif tidak praktis di UI Kit. Custom UI didukung resmi, type-safe melalui tipe resolver bersama, dan memberikan kendali desain penuh untuk tampilan "ekosistem Atlassian" yang halus.
**Konsekuensi**: Langkah build tambahan (`npm run build` di `static/`); setup sedikit lebih banyak daripada UI Kit. Diterima.
**Status**: Diputuskan.

## ADR-002: Modul `jira:globalPage` daripada issue panel / project page

**Konteks**: Dasbor beban kerja mencakup banyak proyek dan sprint.
**Alternatif**: `jira:issuePanel` (per-isu — granularitas salah), `jira:projectPage` (hanya satu proyek), `jira:adminPage`.
**Pilihan**: **`jira:globalPage`** — muncul di nav atas Jira untuk semua proyek.
**Mengapa**: Sesuai konsep dasbor lintas-proyek; juri dapat membukanya dari mana saja di Jira.
**Status**: Diputuskan.

## ADR-003: Resolver backend (`api.asUser()`) sebagai jalur data utama

**Konteks**: Memerlukan isu sprint yang dipaginasi, metadata field, penyimpanan KVS.
**Alternatif**: `requestJira()` frontend langsung dari bridge; backend `api.asApp()`.
**Pilihan**: **Fungsi resolver menggunakan `api.asUser().requestJira()`** untuk semua pembacaan.
**Mengapa**: Agregasi + paginasi lebih bersih di sisi server; `asUser` menjaga izin Jira penonton secara otomatis; KVS hanya dapat diakses di fungsi; menjaga logika sensitif tetap di luar klien.
**Konsekuensi**: Setiap tampilan data memerlukan satu round-trip resolver (~100–300 ms) — dapat diterima. `requestJira()` frontend dipertahankan sebagai cadangan untuk pembacaan ad-hoc.
**Status**: Diputuskan.

## ADR-004: Set scope baca-saja — tanpa penulisan Jira

**Konteks**: MVP adalah analitik; rekomendasi bersifat advisory.
**Pilihan**: Manifest hanya mendeklarasikan scope `read:*` (`read:jira-work`, `read:jira-user`, `read:jql:jira`, `read:issue-details:jira`, `read:sprint:jira-software`, `read:board-scope:jira-software`, `read:project:jira`).
**Mengapa**: Permukaan serangan terkecil; tanpa gesekan layar persetujuan untuk akses tulis; selaras dengan persyaratan "tidak pernah mengubah assignee otomatis". Daftar final dikonfirmasi via `forge lint --fix`.
**Status**: Diputuskan — verifikasi dengan lint di Fase 0.

## ADR-005: Strategi estimasi: Story Points → Waktu → Jumlah isu

**Konteks**: ID field Story Points bervariasi per situs Jira; `customfield_10016` tidak dapat diasumsikan.
**Alternatif**: Mengasumsikan field standar; hanya waktu; hanya jumlah.
**Pilihan**: **Dapat dikonfigurasi per proyek** dengan auto-deteksi (pemindaian metadata field untuk "story points") + override manual `customfield_*`; cadangan ke `timeoriginalestimate`, lalu jumlah isu. Mode selalu ditampilkan di UI.
**Mengapa**: Jujur, berbasis bukti; bekerja di situs Jira mana pun; tidak ada nilai karangan.
**Status**: Diputuskan.

## ADR-006: Kapasitas disimpan di Forge KVS, per sprint

**Konteks**: Memerlukan kapasitas per anggota yang persisten dan berbeda dari data Jira.
**Alternatif**: Field kustom Jira pada pengguna (invasif), database eksternal (menambah infrastruktur — dilarang oleh constraint), KVS.
**Pilihan**: **Forge KVS** berkunci `capacity:{sprintId}` + `settings:*`.
**Mengapa**: Penyimpanan Forge native, isolasi per-instalasi, tanpa layanan eksternal, memadai untuk pengaturan tim kecil.
**Status**: Diputuskan.

## ADR-007: Mesin rekomendasi deterministik (tanpa AI)

**Konteks**: "Rekomendasi cerdas" diperlukan, tetapi aturan melarang LLM eksternal sebagai pengganti fungsionalitas.
**Alternatif**: Saran yang dihasilkan LLM (tidak terverifikasi, menambah dependensi), algoritma greedy deterministik.
**Pilihan**: **Algoritma greedy fungsi murni** di `shared/recommendations.ts` dengan string alasan bahasa sederhana.
**Mengapa**: Deterministik = teruji, dapat dijelaskan, reprodusibel untuk demo; memenuhi persyaratan "explainable, evidence-based" secara jujur.
**Status**: Diputuskan.

## ADR-008: Chart.js untuk visualisasi

**Konteks**: Memerlukan grafik distribusi.
**Alternatif**: Grafik Atlaskit (terbatas), Chart.js, SVG kustom.
**Pilihan**: **Chart.js via `react-chartjs-2`** di frontend Custom UI.
**Mengapa**: Matang, fleksibel, cukup kecil; berjalan sepenuhnya di sisi klien.
**Status**: Diputuskan — tambahkan dependensi di Fase 1.

## ADR-009: Teamwork Graph — hanya P2, bukan dependensi MVP

**Konteks**: Ada bonus prize untuk integrasi TWG.
**Pilihan**: Ditunda ke spike Fase 4; hanya diintegrasikan jika P0/P1 selesai penuh dan API terverifikasi.
**Status**: Terbuka — kelayakan belum diverifikasi end-to-end.

## ADR-010: Vitest untuk pengujian, modul bersama murni

**Konteks**: Dibutuhkan "automated tests for important business logic".
**Pilihan**: Semua logika perhitungan/rekomendasi berada di modul `shared/` bebas dependensi yang diuji **Vitest**.
**Mengapa**: Pengujian bernilai tertinggi dengan kompleksitas harness terkecil; berjalan tanpa runtime Forge.
**Status**: Diputuskan.

---

## Pertanyaan Terbuka / Risiko

1. **Kompatibilitas Node.js v25** — Forge CLI secara resmi menargetkan Node 18/20/22. Jika CLI atau bundling gagal → instal Node 22 LTS. *Verifikasi di Fase 0.*
2. **Workspace tersinkronisasi OneDrive** — file watching/bundling Forge dapat mengalami masalah dengan placeholder sinkronisasi. *Cadangan: kecualikan folder dari OneDrive atau pindahkan.*
3. **Daftar scope granular pasti** — akan difinalkan oleh `forge lint --fix`; endpoint isu sprint secara spesifik memerlukan `read:sprint:jira-software` + `read:issue-details:jira` + `read:jql:jira` (terverifikasi via komunitas/dokumentasi).
4. **Data sprint situs dev** — situs uji kita/juri memerlukan data sprint nyata untuk demo; TM1 harus menyiapkan sprint di Minggu 1.
5. **Paginasi "enhanced" Agile API** — endpoint isu sprint memiliki varian legacy dan berbasis token; konfirmasi varian yang dikembalikan situs saat Fase 1.
6. **Akses API Teamwork Graph** — scope/ketersediaan untuk aplikasi Forge belum sepenuhnya terverifikasi; spike P2 akan mengonfirmasi.
