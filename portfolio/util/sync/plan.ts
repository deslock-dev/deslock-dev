/**
 * File Name: plan.ts
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: What the synchronization changes for one entry: pure functions,
 *              no network. The site stays the reference for what is written by
 *              hand (reviews, Top 5, publication, French texts...).
 * Copyright (c) 2026 Deslock
 *
 * Who owns which field
 * - set at creation only: title, genres, release year
 * - kept up to date: progress (unless progress_locked), MyAnimeList score,
 *   episodes / chapters, Steam play time, cover (only when there is none)
 * - "progress detail" (Episode 12/24): only while it is empty or still the
 *   text the synchronization wrote, never a text written by hand
 * - never touched: publication status (new items are drafts), reviews, Top 5,
 *   sort, French genres, platform, cover chosen by hand
 */

import { CATEGORIES, type Progress } from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";
import type { SourceEntry } from "./types";

export interface PlannedChange {
    action: "create" | "update" | "unchanged";
    /** Directus id of the item to update */
    id?: string;
    title: string;
    /** Fields to write */
    data: Partial<ICollectionItem>;
    /** Cover candidates to import, when the item has no cover */
    coverUrls: string[];
}

/** Text written by the synchronization in progress_note / progress_note_fr. */
const AUTO_NOTE = /^(Episode|Chapter|Épisode|Chapitre) \d+(\/\d+)?$/;

/** A manual choice that Steam cannot know, kept by the synchronization. */
const STEAM_MANUAL: Progress[] = ["completed", "dropped"];

/**
 * Progress of a Steam game. Steam only knows play time: "playing" when played
 * in the last two weeks, "backlog" when never launched, "played" otherwise.
 * "completed" and "dropped" are set by hand and kept.
 */
export function steamProgress(
    current: Progress | null | undefined,
    entry: SourceEntry,
): Progress {
    if (current && STEAM_MANUAL.includes(current)) return current;
    if ((entry.recentMinutes ?? 0) > 0) return "playing";
    if ((entry.playtimeMinutes ?? 0) === 0)
        return current === "played" || current === "playing"
            ? current
            : "backlog";
    return "played";
}

/** "Episode 12/24" / "Épisode 12/24" while watching or reading; nothing otherwise. */
export function autoProgressNote(
    entry: SourceEntry,
    progress: Progress,
): { en: string | null; fr: string | null } {
    const current = CATEGORIES[entry.category].current.includes(progress);
    if (!current || entry.progressCount == null || entry.progressCount <= 0)
        return { en: null, fr: null };
    if (entry.category === "anime") {
        const total = entry.episodes ? `/${entry.episodes}` : "";
        return {
            en: `Episode ${entry.progressCount}${total}`,
            fr: `Épisode ${entry.progressCount}${total}`,
        };
    }
    if (entry.category === "manga") {
        return {
            en: `Chapter ${entry.progressCount}`,
            fr: `Chapitre ${entry.progressCount}`,
        };
    }
    return { en: null, fr: null };
}

/** Fields kept up to date from the source, for a given progress. */
function tracked(entry: SourceEntry): Partial<ICollectionItem> {
    const data: Partial<ICollectionItem> = {};
    if (entry.source === "mal" && entry.rating != null)
        data.rating = entry.rating;
    if (entry.category === "anime") {
        const episodes = entry.episodes ?? entry.progressCount ?? null;
        if (episodes) data.episodes = episodes;
    }
    if (entry.category === "manga" && entry.progressCount)
        data.chapters = entry.progressCount;
    if (entry.source === "steam")
        data.playtime_minutes = entry.playtimeMinutes ?? 0;
    return data;
}

const same = (a: unknown, b: unknown) =>
    JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Change for one entry, given the matching item (if any). */
export function planEntry(
    entry: SourceEntry,
    existing: ICollectionItem | undefined,
    now: string,
): PlannedChange {
    if (!existing) {
        const progress = entry.progress ?? steamProgress(null, entry);
        const note = autoProgressNote(entry, progress);
        return {
            action: "create",
            title: entry.title,
            data: {
                // Hidden until published by hand in /admin
                status: "draft",
                title: entry.title,
                source: entry.source,
                external_id: entry.externalId,
                progress,
                progress_locked: false,
                genres: entry.genres?.length ? entry.genres : [],
                release_year: entry.year ?? null,
                progress_note: note.en,
                progress_note_fr: note.fr,
                synced_at: now,
                ...tracked(entry),
            },
            coverUrls: entry.coverUrls,
        };
    }

    const data: Partial<ICollectionItem> = {};
    // Linked by title: remember the source for the next runs
    if (existing.source !== entry.source) data.source = entry.source;
    if (existing.external_id !== entry.externalId)
        data.external_id = entry.externalId;

    let progress = existing.progress;
    if (!existing.progress_locked) {
        progress =
            entry.source === "steam"
                ? steamProgress(existing.progress, entry)
                : (entry.progress ?? existing.progress);
        if (progress !== existing.progress) data.progress = progress;
    }

    for (const [field, value] of Object.entries(tracked(entry))) {
        if (
            !same(
                (existing as unknown as Record<string, unknown>)[field],
                value,
            )
        ) {
            (data as Record<string, unknown>)[field] = value;
        }
    }

    // Filled in when empty only
    if (!existing.release_year && entry.year) data.release_year = entry.year;
    if (!existing.genres?.length && entry.genres?.length)
        data.genres = entry.genres;

    const note = autoProgressNote(entry, progress);
    if (
        (!existing.progress_note || AUTO_NOTE.test(existing.progress_note)) &&
        !same(existing.progress_note, note.en)
    ) {
        data.progress_note = note.en;
    }
    if (
        (!existing.progress_note_fr ||
            AUTO_NOTE.test(existing.progress_note_fr)) &&
        !same(existing.progress_note_fr, note.fr)
    ) {
        data.progress_note_fr = note.fr;
    }

    const coverUrls = existing.cover ? [] : entry.coverUrls;
    const changed = Object.keys(data).length > 0;
    if (changed) data.synced_at = now;
    return {
        action: changed || coverUrls.length ? "update" : "unchanged",
        id: existing.id,
        title: existing.title,
        data,
        coverUrls,
    };
}

/** Lowercase, no accents nor punctuation: to link an item added by hand to its entry. */
export function normalizeTitle(title: string): string {
    return (
        title
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            // "Half-Life²" (NFKD: "half-life2") is "Half-Life 2"
            .replace(/([a-z])(\d)/g, "$1 $2")
            .replace(/[^a-z0-9]+/g, " ")
            .trim()
    );
}

/**
 * Item of each entry: same external id, else same title among the items not
 * linked to anything yet (each item is used once).
 */
export function matchEntries(
    entries: SourceEntry[],
    items: ICollectionItem[],
): Map<SourceEntry, ICollectionItem> {
    const byId = new Map(
        items
            .filter((i) => i.external_id)
            .map((i) => [`${i.source}:${i.external_id}`, i]),
    );
    const free = new Map<string, ICollectionItem>();
    for (const item of items) {
        if (!item.external_id) {
            const key = normalizeTitle(item.title);
            if (key && !free.has(key)) free.set(key, item);
        }
    }
    const matches = new Map<SourceEntry, ICollectionItem>();
    for (const entry of entries) {
        const linked = byId.get(`${entry.source}:${entry.externalId}`);
        if (linked) {
            matches.set(entry, linked);
            continue;
        }
        const key = normalizeTitle(entry.title);
        const byTitle = free.get(key);
        if (byTitle) {
            matches.set(entry, byTitle);
            free.delete(key);
        }
    }
    return matches;
}
