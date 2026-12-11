/**
 * File Name: collections.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Read the collections from Directus (server side only), for the
 *              category pages and the About page.
 * Copyright (c) 2026 Deslock
 *
 */

import "server-only";

import { readItems } from "@directus/sdk";
import { directus } from "@/util/directus";
import {
    CATEGORIES,
    CATEGORY_KEYS,
    type CategoryKey,
    type CollectionItem,
    type CollectionsOverview,
} from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";
import type { Locale } from "@/util/i18n";

/** Fields read for the site (category-specific ones are added per collection). */
const BASE_FIELDS = [
    "id",
    "title",
    "progress",
    "rating",
    "genres",
    "genres_fr",
    "note",
    "note_fr",
    "progress_note",
    "progress_note_fr",
    "cover",
    "top_rank",
    "release_year",
] as const;

/** Directus item -> item of the site, in the requested language. */
export function toCollectionItem(raw: ICollectionItem, locale: Locale): CollectionItem {
    const fr = locale === "fr";
    return {
        id: raw.id,
        title: raw.title,
        genre: (fr && raw.genres_fr?.length ? raw.genres_fr : raw.genres) || [],
        status: raw.progress,
        rating: raw.rating ?? null,
        note: (fr && raw.note_fr) || raw.note || null,
        progressNote: (fr && raw.progress_note_fr) || raw.progress_note || null,
        coverUrl: raw.cover ? `/api/collections/image/${raw.cover}` : null,
        topRank: raw.top_rank ?? null,
        year: raw.release_year ?? null,
        platform: raw.platform ?? null,
        episodes: raw.episodes ?? null,
        chapters: raw.chapters ?? null,
        seasons: raw.seasons ?? null,
        director: raw.director ?? null,
        playtimeMinutes: raw.playtime_minutes ?? null,
    };
}

/** Published items of a category, in the order set in Directus. Empty on error. */
export async function getCollection(category: CategoryKey, locale: Locale): Promise<CollectionItem[]> {
    const config = CATEGORIES[category];
    try {
        const rows = (await directus.request(
            // The collection name comes from CATEGORIES, never from the request
            readItems(config.collection as never, {
                fields: [...BASE_FIELDS, ...config.extras, ...(config.sync === "steam" ? ["playtime_minutes"] : [])],
                filter: { status: { _eq: "published" } },
                // Typed as never: the collection is only known at runtime
                sort: ["sort", "title"] as never,
                limit: -1,
            }),
        )) as unknown as ICollectionItem[];
        return rows.map((row) => toCollectionItem(row, locale));
    } catch (error) {
        console.error(`[collections] ${config.collection}: ${describeError(error)}`);
        return [];
    }
}

/** Statistics, Top 5 and items in progress, for the About page. */
export async function getCollectionsOverview(locale: Locale): Promise<CollectionsOverview> {
    const all = await Promise.all(
        CATEGORY_KEYS.map(async (key) => [key, await getCollection(key, locale)] as const),
    );

    const stats = {} as CollectionsOverview["stats"];
    const topFive = {} as CollectionsOverview["topFive"];
    const current: CollectionsOverview["current"] = [];

    for (const [key, items] of all) {
        const config = CATEGORIES[key];
        stats[key] = items.filter((item) => config.done.includes(item.status)).length;
        topFive[key] = items
            .filter((item) => item.topRank && item.topRank >= 1 && item.topRank <= 5)
            .sort((a, b) => (a.topRank ?? 0) - (b.topRank ?? 0))
            .slice(0, 5);
        for (const item of items) {
            if (config.current.includes(item.status)) current.push({ ...item, category: key });
        }
    }

    return { stats, topFive, current };
}

/** Short reason for the logs (no response body: it may be long). */
function describeError(error: unknown): string {
    if (error && typeof error === "object" && "errors" in error) {
        const first = (error as { errors?: { message?: string }[] }).errors?.[0];
        if (first?.message) return first.message;
    }
    return error instanceof Error ? error.message : String(error);
}
