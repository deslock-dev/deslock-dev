/**
 * File Name: types.ts
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: Common shape of an entry read from Steam or MyAnimeList, before
 *              it is compared with the Directus collections.
 * Copyright (c) 2026 Deslock
 *
 */

import type {
    CategoryKey,
    Progress,
    SyncSource,
} from "@/util/collections-config";

export interface SourceEntry {
    source: SyncSource;
    category: CategoryKey;
    /** Steam app id or MyAnimeList id, as text */
    externalId: string;
    title: string;
    /** Progress given by the source; null when it must be deduced (Steam) */
    progress: Progress | null;
    /** 1 to 10; null when not rated */
    rating?: number | null;
    year?: number | null;
    genres?: string[];
    /** Anime: number of episodes of the series */
    episodes?: number | null;
    /** Episodes watched (anime) or chapters read (manga) */
    progressCount?: number | null;
    /** Steam: total and last-two-weeks play time, in minutes */
    playtimeMinutes?: number | null;
    recentMinutes?: number | null;
    /** Cover candidates, best first */
    coverUrls: string[];
}

/** Error whose message can be shown and logged as is (no secret, no URL with a key). */
export class SyncError extends Error {}
