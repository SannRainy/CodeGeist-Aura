import { kvs } from '@forge/kvs';
import type { FieldCacheEntry, StoryPointsFieldDetection } from '../shared/jiraTypes';

/**
 * Cache metadata field Jira (deteksi Story Points) di Forge KVS.
 * Field ID Story Points jarang berubah; TTL 24 jam untuk menghindari
 * panggilan /rest/api/3/field yang besar setiap kali dashboard dibuka.
 */

const CACHE_KEY = 'cache:fields:story-points';
const TTL_MS = 24 * 60 * 60 * 1000;

export interface FieldCache {
  get(): Promise<StoryPointsFieldDetection | null>;
  set(detection: StoryPointsFieldDetection): Promise<void>;
}

export function createKvsFieldCache(): FieldCache {
  return {
    async get(): Promise<StoryPointsFieldDetection | null> {
      const entry = await kvs.get<FieldCacheEntry>(CACHE_KEY);
      if (!entry?.detection) return null;
      const age = Date.now() - new Date(entry.fetchedAt).getTime();
      if (!Number.isFinite(age) || age > TTL_MS) return null;
      return entry.detection;
    },
    async set(detection: StoryPointsFieldDetection): Promise<void> {
      const entry: FieldCacheEntry = {
        detection,
        fetchedAt: new Date().toISOString(),
      };
      await kvs.set(CACHE_KEY, entry);
    },
  };
}
