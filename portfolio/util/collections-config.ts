/**
 * File Name: collections-config.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Categories of the collections (video games, anime, manga, series,
 *              films) and the Directus collections behind them. No secret here:
 *              shared by the server, the pages and the admin.
 * Copyright (c) 2026 Deslock
 *
 */

/** Directus collections of the blog and the gallery. */
export const BLOG_COLLECTION = "deslock_blog_posts";
export const MEDIA_COLLECTION = "deslock_media_posts";

export const CATEGORY_KEYS = ["video_games", "anime", "manga", "series", "films"] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

/** Progress of an item (stored in the `progress` field of each collection). */
export type Progress =
    | "playing"
    | "played"
    | "watching"
    | "reading"
    | "watched"
    | "completed"
    | "backlog"
    | "plan_to_watch"
    | "plan_to_read"
    | "on_hold"
    | "dropped";

/** External list a category can be synchronized from (util/sync). */
export type SyncSource = "steam" | "mal";

/** Optional field shown on the card next to the title (platform, episodes...). */
export type ExtraField = "platform" | "episodes" | "chapters" | "seasons" | "director";

export interface CategoryConfig {
    key: CategoryKey;
    /** URL segment: /[locale]/<slug> */
    slug: string;
    /** Directus collection */
    collection: string;
    icon: string;
    /** Progress values offered for this category, in display order */
    progress: Progress[];
    /** "In progress" values, listed in the About page (Currently) */
    current: Progress[];
    /** "Done" values, counted in the About page statistics */
    done: Progress[];
    /** Category-specific fields */
    extras: ExtraField[];
    /** External list this category is synchronized from, if any */
    sync?: SyncSource;
}

export const CATEGORIES: Record<CategoryKey, CategoryConfig> = {
    video_games: {
        key: "video_games",
        slug: "video-games",
        collection: "deslock_video_games",
        icon: "🎮",
        // "played": played at some point, neither finished nor dropped (Steam cannot tell)
        progress: ["playing", "played", "completed", "backlog", "dropped"],
        current: ["playing"],
        done: ["completed"],
        extras: ["platform"],
        sync: "steam",
    },
    anime: {
        key: "anime",
        slug: "anime",
        collection: "deslock_anime",
        icon: "🎬",
        progress: ["watching", "completed", "on_hold", "plan_to_watch", "dropped"],
        current: ["watching"],
        done: ["completed"],
        extras: ["episodes"],
        sync: "mal",
    },
    manga: {
        key: "manga",
        slug: "manga",
        collection: "deslock_manga",
        icon: "📖",
        progress: ["reading", "completed", "on_hold", "plan_to_read", "dropped"],
        current: ["reading"],
        done: ["completed"],
        extras: ["chapters"],
        sync: "mal",
    },
    series: {
        key: "series",
        slug: "series",
        collection: "deslock_series",
        icon: "📺",
        progress: ["watching", "completed", "plan_to_watch", "dropped"],
        current: ["watching"],
        done: ["completed"],
        extras: ["seasons"],
    },
    films: {
        key: "films",
        slug: "films",
        collection: "deslock_films",
        icon: "🎥",
        progress: ["watched", "plan_to_watch"],
        current: [],
        done: ["watched"],
        extras: ["director"],
    },
};

export function isCategoryKey(value: unknown): value is CategoryKey {
    return typeof value === "string" && (CATEGORY_KEYS as readonly string[]).includes(value);
}

/** Item of a collection, as the pages and the admin use it. */
export interface CollectionItem {
    id: string;
    title: string;
    genre: string[];
    status: Progress;
    rating?: number | null;
    note?: string | null;
    /** Detail shown in "Currently" (e.g. "Chapter 1130") */
    progressNote?: string | null;
    coverUrl?: string | null;
    /** 1 to 5: position in the Top 5 of the category */
    topRank?: number | null;
    year?: number | null;
    platform?: string | null;
    episodes?: number | null;
    chapters?: number | null;
    seasons?: number | null;
    director?: string | null;
    /** Steam play time, in minutes */
    playtimeMinutes?: number | null;
}

/** What the About page shows, computed from the collections. */
export interface CollectionsOverview {
    /** Number of "done" items per category */
    stats: Record<CategoryKey, number>;
    /** Top 5 of each category (items with a rank, in order) */
    topFive: Record<CategoryKey, CollectionItem[]>;
    /** Items in progress, all categories together */
    current: (CollectionItem & { category: CategoryKey })[];
}

/** "video-games" -> "video_games" (null for an unknown slug). */
export function categoryBySlug(slug: string): CategoryKey | null {
    return CATEGORY_KEYS.find((key) => CATEGORIES[key].slug === slug) ?? null;
}
