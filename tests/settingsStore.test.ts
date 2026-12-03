import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../src/shared/types';
import { defaultSettings } from '../src/shared/types';

/**
 * Stage 7c — Settings storage compatibility.
 * @forge/kvs di-mock dengan store in-memory agar loadSettings/saveSettings
 * (settingsStore.ts) benar-benar diuji roundtrip tanpa Forge runtime.
 */

const store = new Map<string, unknown>();

vi.mock('@forge/kvs', () => ({
  kvs: {
    get: vi.fn(async (key: string) => store.get(key)),
    set: vi.fn(async (key: string, value: unknown) => {
      store.set(key, value);
    }),
    delete: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
}));

import { loadSettings, saveSettings } from '../src/storage/settingsStore';

const SETTINGS_KEY = 'settings:app';

function richSettings(): AppSettings {
  return {
    estimation: {
      '10000': { mode: 'points', storyPointsFieldId: 'customfield_10016' },
      '20000': { mode: 'count' },
    },
    capacity: {
      '5': {
        'acc-1': { capacity: 12.5, isSuggested: false },
        'acc-2': { capacity: 8, isSuggested: true },
      },
    },
    thresholds: { watchPercent: 70, overloadPercent: 90 },
  };
}

describe('settingsStore — load/save roundtrip', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
  });

  it('storage kosong → defaultSettings()', async () => {
    const settings = await loadSettings();
    expect(settings).toEqual(defaultSettings());
  });

  it('save → load roundtrip mempertahankan seluruh konfigurasi', async () => {
    const original = richSettings();
    await saveSettings(original);
    const loaded = await loadSettings();
    expect(loaded).toEqual(original);
  });

  it('settings lama tanpa thresholds → merge defaults', async () => {
    // Format pra-Stage-6c: tidak ada field thresholds.
    store.set(SETTINGS_KEY, {
      estimation: { '10000': { mode: 'time' } },
      capacity: { '5': { 'acc-1': { capacity: 10, isSuggested: false } } },
    });
    const loaded = await loadSettings();
    expect(loaded.estimation['10000']).toEqual({ mode: 'time' });
    expect(loaded.capacity['5']!['acc-1']).toEqual({
      capacity: 10,
      isSuggested: false,
    });
    expect(loaded.thresholds).toEqual(defaultSettings().thresholds);
  });

  it('kapasitas manual & isSuggested & storyPointsFieldId dipertahankan', async () => {
    const original = richSettings();
    await saveSettings(original);
    const loaded = await loadSettings();
    expect(loaded.capacity['5']!['acc-1']!.isSuggested).toBe(false);
    expect(loaded.capacity['5']!['acc-2']!.isSuggested).toBe(true);
    expect(loaded.estimation['10000']!.storyPointsFieldId).toBe(
      'customfield_10016',
    );
  });

  it('estimasi mode per project tetap terisolasi setelah roundtrip', async () => {
    const original = richSettings();
    await saveSettings(original);
    const loaded = await loadSettings();
    expect(loaded.estimation['10000']!.mode).toBe('points');
    expect(loaded.estimation['20000']!.mode).toBe('count');
    expect('30000' in loaded.estimation).toBe(false);
  });

  it('payload tersanitasi stabil setelah roundtrip (sanitize idempotent)', async () => {
    const original = richSettings();
    await saveSettings(original);
    const once = await loadSettings();
    const twice = await loadSettings();
    expect(twice).toEqual(once);
    // Simulasikan penulisan ulang hasil load — tetap valid & identik.
    await saveSettings(once);
    expect(await loadSettings()).toEqual(once);
  });

  it('data korup di KVS → fallback defaults (bukan data rusak)', async () => {
    store.set(SETTINGS_KEY, {
      estimation: { '10000': { mode: 'bogus-mode' } },
      capacity: {},
      thresholds: { watchPercent: 80, overloadPercent: 100 },
    });
    const loaded = await loadSettings();
    // Mode invalid → sanitize gagal → seluruh settings fallback default.
    expect(loaded).toEqual(defaultSettings());
  });

  it('kegagalan KVS get → error dipropagasikan (bukan defaults palsu)', async () => {
    const { kvs } = await import('@forge/kvs');
    vi.mocked(kvs.get).mockRejectedValueOnce(new Error('kvs down'));
    await expect(loadSettings()).rejects.toThrow('kvs down');
  });
});
