# Panduan Setup & Menjalankan TeamBalance

Dokumen ini menjelaskan cara menyiapkan environment, menjalankan pengujian, dan build proyek TeamBalance.

## Prasyarat

| Tool | Versi | Keterangan |
|---|---|---|
| Node.js | 22.x / 24.x / ≥26.12 | **Node 25 TIDAK didukung Forge CLI 16** — gunakan Node 26 LTS atau 22 LTS |
| npm | ≥ 10 | Ikut terinstal bersama Node |
| Git | ≥ 2.x | Untuk version control |
| Atlassian Forge CLI | 16.x | `npm install -g @forge/cli` |
| Akun Atlassian | — | Untuk `forge login` (hanya diperlukan saat deploy/instalasi) |

> **Catatan Node.js**: Forge CLI 16 memerlukan `^22.23.4 || ^24.22.1 || >=26.12.1`.
> Jika `node --version` menunjukkan v25.x, Forge akan menolak berjalan.
> Solusi tanpa mengubah Node global: gunakan binary Node 26 dari nvm
> dengan menambahkan ke PATH sesi tersebut, atau instal Node 22/24/26 LTS
> dan jadikan versi aktif (`nvm use <versi>`).

## Instalasi Forge CLI

```bash
npm install -g @forge/cli
forge --version   # harus 16.x
```

Nonaktifkan prompt analytics (opsional, sekali saja):

```bash
forge settings set usage-analytics false
```

## Struktur Proyek

```
CodeGeist-SS/
├── manifest.yml                  # Manifest Forge (modul, scope, resource)
├── package.json                  # Dependensi backend + script root
├── tsconfig.json                 # TypeScript backend + shared
├── eslint.config.mjs             # ESLint flat config
├── src/
│   ├── index.ts                  # Entry resolver Forge (handler)
│   ├── shared/
│   │   ├── types.ts              # Tipe bersama frontend↔backend
│   │   └── calculations.ts       # Logika perhitungan murni (tanpa Forge)
│   └── storage/
│       └── settingsStore.ts      # Baca/tulis Forge KVS
├── static/teambalance/           # Custom UI (Vite + React + TS)
│   ├── package.json
│   ├── vite.config.ts            # Output → build/
│   ├── tsconfig.json
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx               # Shell aplikasi + navigasi
│       ├── styles.css
│       └── services/bridge.ts    # Pembungkus invoke() @forge/bridge
├── tests/
│   └── calculations.test.ts      # Unit test Vitest
└── docs/                         # Dokumentasi proyek
```

## Perintah Umum

Jalankan dari root proyek:

```bash
npm install                 # install dependensi backend
cd static/teambalance && npm install && cd ../..   # dependensi frontend

npm run typecheck           # tsc --noEmit (backend + shared)
npm test                    # Vitest — unit test logika bisnis
npm run lint                # ESLint seluruh proyek
npm run build               # build frontend → static/teambalance/build/
```

Build frontend saja:

```bash
cd static/teambalance
npm run dev                 # dev server Vite (preview lokal, bukan di dalam Jira)
npm run build               # produksi → build/
```

## Menjalankan Forge (butuh login Atlassian)

Langkah-langkah ini memerlukan autentikasi interaktif — **hanya Team Member 1** yang menjalankannya:

```bash
forge login                 # buka browser, login akun Atlassian
forge register              # daftarkan aplikasi → menghasilkan app.id asli
```

Setelah `forge register`, salin ARI aplikasi yang dihasilkan dan ganti placeholder
di `manifest.yml` bagian `app.id`:

```yaml
app:
  id: ari:cloud:ecosystem::app/<uuid-asli>
```

Validasi manifest:

```bash
forge lint                  # memerlukan login
forge lint --fix            # auto-tambah scope yang kurang
```

Deploy ke environment development (uji coba):

```bash
forge deploy -e development
forge install               # hasilkan tautan instalasi untuk situs Jira
```

Deploy produksi untuk juri:

```bash
forge deploy -e production
```

## Catatan Penting

- **`app.id` di manifest.yml saat ini masih placeholder** — wajib diganti setelah `forge register`.
- **Build frontend wajib dijalankan sebelum deploy** (`npm run build`) karena Forge menyajikan `static/teambalance/build/` (hasil build, tidak di-commit).
- **Aplikasi read-only**: manifest hanya mendeklarasikan scope `read:*`. Jangan menambah scope tulis tanpa keputusan arsitektur baru.
- Jangan commit `.env`, token, atau file rahasia — sudah tercakup `.gitignore`.
