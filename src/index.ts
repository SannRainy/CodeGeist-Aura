import Resolver from '@forge/resolver';
import {
  AppInfo,
  AppSettings,
} from './shared/types';
import { loadSettings, saveSettings } from './storage/settingsStore';

/**
 * Entry point fungsi Forge — diekspos via modul `function` di manifest.yml.
 * Frontend Custom UI memanggil fungsi di sini melalui `invoke()` dari
 * @forge/bridge. Resolver didefinisikan dengan handler `index.handler`.
 */

const resolver = new Resolver();

const APP_INFO: AppInfo = {
  name: 'Codegeist-Aura',
  version: '0.1.0',
  description: 'Balance the work. Empower the team.',
};

resolver.define('getAppInfo', (): AppInfo => APP_INFO);

resolver.define('getSettings', async (): Promise<AppSettings> => {
  return loadSettings();
});

resolver.define('setSettings', async (req: { payload: AppSettings }): Promise<void> => {
  await saveSettings(req.payload);
});

export const handler = resolver.getDefinitions();
