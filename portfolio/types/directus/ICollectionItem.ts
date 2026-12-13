/**
 * File Name: ICollectionItem.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: An item of a Deslock collection in Directus (deslock_video_games,
 *              deslock_anime, deslock_manga, deslock_series, deslock_films).
 *              Same fields everywhere; the category-specific ones only exist
 *              in their collection (directus/schema.mjs).
 * Copyright (c) 2026 Deslock
 *
 */

import type { Progress } from "@/util/collections-config";

export interface ICollectionItem {
    id: string;
    /** Publication: only "published" items are shown on the site */
    status: "published" | "draft" | "archived";
    sort?: number | null;
    date_created?: string | null;
    date_updated?: string | null;

    title: string;
    progress: Progress;
    rating?: number | null;
    genres?: string[] | null;
    genres_fr?: string[] | null;
    note?: string | null;
    note_fr?: string | null;
    progress_note?: string | null;
    progress_note_fr?: string | null;
    /** File id (image) */
    cover?: string | null;
    top_rank?: number | null;
    release_year?: number | null;

    platform?: string | null;
    episodes?: number | null;
    chapters?: number | null;
    seasons?: number | null;
    director?: string | null;

    /** Synchronization (util/sync): where the item comes from, and its id there */
    source?: "steam" | "mal" | null;
    external_id?: string | null;
    synced_at?: string | null;
    /** true: the synchronization never changes the progress */
    progress_locked?: boolean | null;
    /** Steam play time, in minutes (video games only) */
    playtime_minutes?: number | null;
}
