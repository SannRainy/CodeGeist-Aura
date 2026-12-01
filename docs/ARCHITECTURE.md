# TeamBalance — Arsitektur Teknis

## 1. Gambaran Arsitektur

TeamBalance adalah **satu aplikasi Forge** dengan dua tingkat:

- **Frontend Custom UI** — aplikasi single-page React + TypeScript yang dibangun dengan Vite, di-hosting oleh Forge di dalam iframe, ditampilkan sebagai **halaman global Jira** (modul `jira:globalPage`) sehingga muncul di navigasi atas Jira untuk semua proyek.
- **Backend Forge** — fungsi resolver (`@forge/resolver`) yang memanggil Jira REST dan Agile API di sisi server serta menyimpan pengaturan di **Forge Storage (KVS)**.

```
┌─────────────────────────────────────────────────────────────┐
│  Jira Cloud                                                  │
│                                                              │
│  ┌───────────────────────┐      ┌────────────────────────┐  │
│  │  TeamBalance Custom UI│      │  Forge Functions       │  │
│  │  (React + TS, iframe) │      │  (Node.js resolvers)   │  │
│  │                       │      │                        │  │
│  │  invoke() ────────────┼─────►│  jiraService           │  │
│  │  requestJira() ───────┼─────►│  capacityStore         │  │
│  │  (langsung, sebagai   │      │  analyticsEngine       │  │
│  │   pengguna)           │      │                        │  │
│  └───────────┬───────────┘      └───────────┬────────────┘  │
│              │   @forge/bridge                │ @forge/api   │
│              ▼                                ▼              │
│        Jira REST API v3              Jira REST/Agile API     │
│        (sebagai pengguna yang      (asApp / asUser)          │
│         sedang melihat)                                   │
│                                                              │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  Forge Storage (KVS) — kapasitas & pengaturan aplikasi │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## 2. Tanggung Jawab Komponen

### Frontend (`static/` — aplikasi Custom UI, Vite + React + TS)

| Modul | Tanggung jawab |
|---|---|
| `App.tsx` | Kerangka router/tab, error boundary global |
| `views/Dashboard.tsx` | Ringkasan beban kerja, grafik, kartu anggota |
| `views/SprintAnalysis.tsx` | Distribusi sprint + sorotan ketidakseimbangan |
| `views/CapacitySettings.tsx` | Edit kapasitas per anggota, mode estimasi |
| `views/Unassigned.tsx` | Tabel isu belum ditugaskan dengan tautan Jira |
| `views/Recommendations.tsx` | Kartu rekomendasi dengan alasan |
| `views/TeamReport.tsx` | Ringkasan yang dapat dicetak/dibagikan |
| `components/` | `MemberCard`, `IssueTable`, `UtilizationBar`, `StateViews` (loading/empty/error), `FilterBar` |
| `services/bridge.ts` | Pembungkus tipis: `invoke()` untuk resolver, `requestJira()` untuk pembacaan langsung |
| `hooks/` | `useWorkload`, `useSprints`, `useCapacity` data hooks |

### Backend (`src/` — fungsi Forge)

| Modul | Tanggung jawab |
|---|---|
| `resolver.ts` | Mengekspos fungsi resolver bertipe ke frontend |
| `services/jiraService.ts` | Pemanggilan Jira REST + Agile API via `api.asUser()/asApp()` |
| `services/estimation.ts` | Penemuan field + ekstraksi unit beban kerja |
| `services/analytics.ts` | Agregasi beban kerja, utilisasi, klasifikasi overload |
| `services/recommendations.ts` | Mesin redistribusi deterministik |
| `storage/capacityStore.ts` | Baca/tulis KVS untuk kapasitas + pengaturan |
| `shared/types.ts` | Tipe yang dibagikan antara frontend dan backend (type-safety resolver) |
| `shared/calculations.ts` | **Fungsi murni** (beban kerja, utilisasi, rekomendasi) — dapat diuji unit, dipakai kedua tingkat |

> **Keputusan kunci**: semua logika perhitungan berada di `shared/` sebagai fungsi murni tanpa impor Forge, sehingga Vitest dapat mengujinya secara langsung dan kedua tingkat menggunakan logika yang identik.

## 3. Alur Data

### Jalur baca (memuat dasbor)

1. Pengguna membuka halaman TeamBalance → Custom UI dimuat.
2. Frontend memanggil `invoke('getBootstrap')` → resolver mengembalikan proyek + board yang dapat dilihat pengguna.
3. Pengguna memilih proyek + sprint → frontend memanggil `invoke('getSprintWorkload', {projectId, sprintId})`.
4. Resolver (`api.asUser()`) mengambil:
   - Metadata sprint: `GET /rest/agile/1.0/sprint/{id}` dan isu: `GET /rest/agile/1.0/sprint/{id}/issue` (dipaginasi) — *atau* pencarian JQL `GET /rest/api/3/search/jql` untuk cakupan proyek.
   - Metadata field sekali (di-cache di KVS): `GET /rest/api/3/field` untuk menemukan field story points.
   - Detail anggota: `GET /rest/api/3/user?accountId=...` untuk nama tampilan/timezone.
5. Resolver menjalankan `shared/calculations.ts` → mengembalikan `WorkloadReport` bertipe (anggota, isu, utilisasi, overload, belum ditugaskan, rekomendasi).
6. Frontend merender dasbor + grafik. Pengaturan kapasitas diambil via `invoke('getCapacity')` / disimpan via `invoke('setCapacity')` → KVS.

### Mengapa resolver (bukan `requestJira` frontend) untuk jalur utama

- Agregasi atas isu sprint yang dipaginasi lebih bersih di sisi server.
- `api.asUser()` menjaga izin Jira pengguna yang melihat — pengguna tanpa akses proyek mendapat hasil terfilter/kosong, bukan kebocoran error.
- Akses KVS hanya mungkin di dalam fungsi.
- `requestJira()` frontend tetap tersedia untuk panggilan ad-hoc ringan (misalnya pencarian isu) jika diperlukan.

## 4. Strategi Integrasi Jira API

| Kebutuhan | Endpoint | Scope (granular) | Auth |
|---|---|---|---|
| Isu dalam sprint | `GET /rest/agile/1.0/sprint/{id}/issue` (dipaginasi) | `read:sprint:jira-software`, `read:issue-details:jira`, `read:jql:jira` | asUser |
| Metadata sprint | `GET /rest/agile/1.0/sprint/{id}` | `read:sprint:jira-software` | asUser |
| Daftar board/sprint | `GET /rest/agile/1.0/board/{id}/sprint` | `read:board-scope:jira-software`, `read:sprint:jira-software` | asUser |
| Isu proyek (non-sprint) | `GET /rest/api/3/search/jql` (JQL, dipaginasi) | `read:jql:jira`, `read:jira-work` | asUser |
| Metadata field (deteksi SP) | `GET /rest/api/3/field` | `read:jira-work` | asUser |
| Detail pengguna | `GET /rest/api/3/user?accountId=` | `read:jira-user` | asUser |
| Daftar proyek | `GET /rest/api/3/project/search` | `read:project:jira` | asUser |

**Strategi scope**: deklarasikan scope granular di atas pada `manifest.yml`; jalankan `forge lint --fix` sebelum deploy untuk menangkap scope yang hilang. **Semua panggilan menggunakan `asUser`** — aplikasi tidak meminta scope tulis dan tidak melakukan mutasi Jira. Ini model izin paling sederhana dan secara inheren menghormati akses setiap penonton.

**Paginasi**: Jira Cloud search API menggunakan paginasi berbasis token (`nextPageToken`); endpoint isu sprint mengembalikan paginasi gaya `maxResults`/`startAt` — tangani keduanya.

## 5. Strategi Estimasi (kendala terverifikasi)

ID field Story Points berbeda di setiap situs Jira (`customfield_10016` umum di Jira Software tetapi **tidak pernah diasumsikan**). Urutan resolusi per proyek:

1. **Override manual** — pengguna memasukkan ID `customfield_*` di Pengaturan Kapasitas.
2. **Auto-deteksi** — pindai `/rest/api/3/field` untuk field yang `name`-nya cocok dengan `/story points/i` (atau tipe schema `number` + heuristik nama); simpan hasil di KVS per situs.
3. **Estimasi waktu** — `timeoriginalestimate` (detik → jam) jika mode dikonfigurasi.
4. **Jumlah isu** — setiap isu belum selesai bernilai 1; UI memberi label mode sebagai "Jumlah isu".

Mode estimasi disimpan per proyek di KVS dan ditampilkan di footer/badge UI — provenance selalu terlihat.

## 6. Skema Penyimpanan (Forge KVS)

KVS menyimpan nilai JSON di bawah kunci string, ter-scope per instalasi Forge.

| Kunci | Nilai | Ditulis oleh |
|---|---|---|
| `capacity:{sprintId}` | Peta `{ memberAccountId: { capacity, unit } }` | resolver `setCapacity` |
| `settings:estimation` | `{ [projectId]: { mode: 'points'\|'time'\|'count', fieldId?: string } }` | resolver `setEstimationConfig` |
| `settings:thresholds` | `{ overloadThreshold: number, watchThreshold: number }` | UI pengaturan |
| `cache:fields` | Metadata field terdeteksi (TTL pendek, opsional) | jiraService |

Default kapasitas: jika anggota belum memiliki kapasitas terkonfigurasi, aplikasi menyarankan `totalWorkload / memberCount` (pembagian merata) dan memberi label "disarankan — belum dikonfigurasi".

## 7. Model Perhitungan Beban Kerja

```
workload(member)     = Σ unit(issue) untuk isu belum selesai yang ditugaskan ke member dalam cakupan
unit(issue)          = storyPoints | hours(timeoriginalestimate) | 1   (sesuai mode)
utilization(member)  = workload / capacity × 100
klasifikasi          = utilization ≥ overloadThreshold → OVERLOADED
                       ≥ watchThreshold → WATCH
                       else → ON_TRACK
unassigned           = isu belum selesai dengan assignee == null dalam cakupan
```

Semua perhitungan berada di `shared/calculations.ts` — murni, deterministik, diuji unit dengan Vitest.

## 8. Desain Mesin Rekomendasi

Algoritma greedy deterministik di `shared/recommendations.ts`:

1. Identifikasi anggota yang overload (utilisasi ≥ ambang).
2. Bangun kandidat pemindahan, urut prioritas:
   a. Isu belum ditugaskan (prioritas tertinggi dulu) → tugaskan ke anggota dengan utilisasi terendah & headroom.
   b. Isu dari anggota overload → pindahkan ke anggota dengan utilisasi terendah, dengan syarat beban yang dipindahkan ≤ headroom penerima.
3. Untuk setiap saran hasilkan: `{ issueKey, fromMember, toMember, reason }` di mana reason adalah string bahasa sederhana ("Pindahkan PROJ-123 (5 pts) dari Alice (120%) ke Bob (60%) — Alice menjadi 95%, Bob menjadi 75%").
4. Batasi maksimal N saran (default 5); tidak pernah mengubah Jira — output berupa teks advisory + tautan "Buka di Jira".

Determinisme: sort stabil berdasarkan (prioritas, issue key) sehingga input identik selalu menghasilkan output identik — penting untuk pengujian dan reprodusibilitas demo.

## 9. Penanganan Kesalahan & Izin

| Situasi | Perilaku |
|---|---|
| Pengguna tidak memiliki izin proyek | Jira mengembalikan data terfilter/kosong via asUser; UI menampilkan status kosong "Tidak ada akses atau tidak ada data" |
| Sprint tanpa isu | Status kosong khusus dengan penjelasan |
| Tidak ada field estimasi | Cadangan jumlah otomatis + badge terlihat |
| Jira API 403/404/429 | Resolver menangkap, mengembalikan error bertipe; UI menampilkan pesan actionable ("periksa izin", "coba lagi") |
| Timeout fungsi Forge | Jaga resolver tetap cepat; batasi halaman isu (mis. 10 halaman × 100); tampilkan peringatan data parsial jika terpotong |
| Kapasitas belum diatur | Kapasitas pembagian merata yang disarankan, diberi label sebagai saran |

## 10. Keamanan & Privasi

- **Tanpa rahasia**: aplikasi tidak menyimpan token API; Forge mengelola autentikasi. Tidak diperlukan env-var rahasia.
- **Tanpa scope tulis**: manifest hanya mendeklarasikan scope baca-saja.
- **asUser di mana-mana**: akses data selalu dibatasi oleh izin Jira penonton.
- **Tanpa panggilan eksternal**: tidak ada `fetch` ke layanan eksternal, tidak ada web trigger, tidak ada egress — seluruh data tetap di dalam Atlassian.
- **Data KVS** bersifat per-instalasi; data kapasitas adalah metadata tim yang tidak sensitif.
- Custom UI berjalan di iframe tersandbox; bridge adalah satu-satunya saluran ke backend.

## 11. Teamwork Graph (evaluasi P2)

Terverifikasi: Atlassian mendokumentasikan "Call the Teamwork Graph API" untuk aplikasi Forge. Kelayakan untuk peningkatan terkait MVP (misalnya "siapa lagi yang mengerjakan epic ini") tampak masuk akal tetapi **belum diverifikasi end-to-end** — diperlakukan hanya sebagai kandidat bonus prize P2, bergantung pada spike di Minggu 3. Bukan dependensi.

## 12. Deployment

- `forge create` → `forge deploy` → instalasi via tautan `forge install` pada situs dev Jira tim.
- `manifest.yml` info aplikasi: nama "TeamBalance", modul: `jira:globalPage` + `resource` (Custom UI) + `function` (resolver).
- Environment: promosi `development` → `production` tunggal untuk tautan instalasi juri.
