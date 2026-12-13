/**
 * File Name: collections-admin.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin side of the collections (server only): read every item,
 *              validate a submitted form, create / update / delete with the
 *              session token of the signed-in admin.
 * Copyright (c) 2026 Deslock
 *
 */

import "server-only";

import {
    createDirectus,
    createItem,
    deleteItem,
    readItems,
    rest,
    staticToken,
    updateItem,
    updateItems,
    uploadFiles,
} from "@directus/sdk";
import { getDirectusUrl } from "@/util/config";
import { isDirectusId } from "@/util/directus-asset";
import { uncachedFilter } from "@/util/directus-fresh";
import { CATEGORIES, type CategoryKey, type ExtraField } from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";

/** Item as the admin edits it (raw Directus fields, both languages). */
export type AdminCollectionItem = ICollectionItem;

const PUBLICATION = ["published", "draft", "archived"] as const;
const NUMBER_EXTRAS: ExtraField[] = ["episodes", "chapters", "seasons"];

function client(token: string) {
    return createDirectus(getDirectusUrl()).with(rest()).with(staticToken(token));
}

function collectionOf(category: CategoryKey): never {
    // Names come from CATEGORIES only, never from the request
    return CATEGORIES[category].collection as never;
}

/** Every item of a category (drafts included), for the admin list. */
export async function adminListItems(category: CategoryKey, token: string): Promise<AdminCollectionItem[]> {
    const rows = await client(token).request(
        readItems(collectionOf(category), {
            fields: ["*"],
            sort: ["sort", "title"],
            limit: -1,
            // Fresh after an edit or a synchronization (Directus cache)
            filter: uncachedFilter() as never,
        }),
    );
    return rows as unknown as AdminCollectionItem[];
}

export async function adminReadItem(
    category: CategoryKey,
    id: string,
    token: string,
): Promise<AdminCollectionItem | null> {
    try {
        // A list filtered on the id rather than /items/:id, whose cache key cannot vary
        const [row] = await client(token).request(
            readItems(collectionOf(category), {
                fields: ["*"],
                filter: uncachedFilter({ id: { _eq: id } }) as never,
                limit: 1,
            }),
        );
        return (row as unknown as AdminCollectionItem) ?? null;
    } catch {
        return null;
    }
}

export class ValidationError extends Error {}

function text(form: FormData, name: string, max = 5000): string | null {
    const value = form.get(name);
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (trimmed.length > max) throw new ValidationError(`${name} is too long (${max} characters max)`);
    return trimmed || null;
}

function integer(form: FormData, name: string, min: number, max: number): number | null {
    const value = text(form, name, 12);
    if (value === null) return null;
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) {
        throw new ValidationError(`${name} must be a whole number between ${min} and ${max}`);
    }
    return n;
}

/** "Action RPG, Souls-like" -> ["Action RPG", "Souls-like"] */
function tags(form: FormData, name: string): string[] {
    const value = text(form, name, 1000);
    if (!value) return [];
    return [...new Set(value.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 20);
}

/**
 * Fields of the submitted form -> Directus payload. Only the fields of this
 * category are kept: anything else in the form is ignored.
 */
export function parseItemForm(category: CategoryKey, form: FormData): Partial<ICollectionItem> {
    const config = CATEGORIES[category];

    const title = text(form, "title", 200);
    if (!title) throw new ValidationError("title is required");

    const status = text(form, "status", 20) ?? "draft";
    if (!(PUBLICATION as readonly string[]).includes(status)) throw new ValidationError("invalid status");

    const progress = text(form, "progress", 30);
    if (!progress || !(config.progress as string[]).includes(progress)) {
        throw new ValidationError(`progress must be one of: ${config.progress.join(", ")}`);
    }

    const payload: Partial<ICollectionItem> = {
        title,
        status: status as ICollectionItem["status"],
        progress: progress as ICollectionItem["progress"],
        rating: integer(form, "rating", 0, 10),
        genres: tags(form, "genres"),
        genres_fr: tags(form, "genres_fr"),
        note: text(form, "note"),
        note_fr: text(form, "note_fr"),
        progress_note: text(form, "progress_note", 300),
        progress_note_fr: text(form, "progress_note_fr", 300),
        top_rank: integer(form, "top_rank", 1, 5),
        release_year: integer(form, "release_year", 1900, 2100),
        sort: integer(form, "sort", 0, 1_000_000),
    };

    for (const extra of config.extras) {
        if (NUMBER_EXTRAS.includes(extra)) {
            (payload as Record<string, unknown>)[extra] = integer(form, extra, 0, 100_000);
        } else {
            (payload as Record<string, unknown>)[extra] = text(form, extra, 200);
        }
    }

    // Synchronized categories: link to the Steam / MyAnimeList entry, progress lock
    if (config.sync) {
        const externalId = text(form, "external_id", 20);
        if (externalId && !/^\d+$/.test(externalId)) throw new ValidationError("external_id must be a number");
        payload.external_id = externalId;
        payload.source = externalId ? config.sync : null;
        payload.progress_locked = form.get("progress_locked") === "on";
    }

    if (form.get("remove_cover") === "true") payload.cover = null;
    return payload;
}

const COVER_TYPES = /^image\/(png|jpe?g|webp|avif|gif)$/i;
const COVER_MAX_BYTES = 10 * 1024 * 1024;

/**
 * Upload the cover, if one was sent. The admin policy puts every upload in the
 * Deslock folder (preset + validation in Directus, directus/setup.mjs).
 */
export async function uploadCover(form: FormData, token: string): Promise<string | null> {
    const file = form.get("cover");
    if (!(file instanceof File) || file.size === 0) return null;
    if (!COVER_TYPES.test(file.type)) throw new ValidationError("the cover must be a PNG, JPEG, WebP, AVIF or GIF image");
    if (file.size > COVER_MAX_BYTES) throw new ValidationError("the cover must be 10 MB or less");

    const upload = new FormData();
    upload.append("file", file, file.name);
    const result = (await client(token).request(uploadFiles(upload))) as { id?: string } | { id?: string }[];
    const id = Array.isArray(result) ? result[0]?.id : result?.id;
    if (!id) throw new Error("Directus did not return the uploaded file");
    return id;
}

export async function adminCreateItem(category: CategoryKey, payload: Partial<ICollectionItem>, token: string) {
    return client(token).request(createItem(collectionOf(category), payload as never));
}

export async function adminUpdateItem(
    category: CategoryKey,
    id: string,
    payload: Partial<ICollectionItem>,
    token: string,
) {
    return client(token).request(updateItem(collectionOf(category), id, payload as never));
}

export async function adminDeleteItem(category: CategoryKey, id: string, token: string) {
    return client(token).request(deleteItem(collectionOf(category), id));
}

/** Most items one bulk edit may change (a whole Steam library fits). */
export const BULK_MAX_ITEMS = 2000;

/** Genres to add to and remove from every selected item. */
export interface GenreChange {
    add: string[];
    remove: string[];
}

/** Same change applied to several items of a category. */
export interface BulkEdit {
    ids: string[];
    /** Fields set to the same value on every item */
    set: Partial<ICollectionItem>;
    genres: GenreChange;
    genresFr: GenreChange;
}

function genreList(value: unknown, name: string): string[] {
    if (value == null || value === "") return [];
    const list = typeof value === "string" ? value.split(",") : value;
    if (!Array.isArray(list) || list.some((g) => typeof g !== "string"))
        throw new ValidationError(`${name}: list of genres`);
    const genres = (list as string[]).map((g) => g.trim()).filter(Boolean);
    if (genres.some((g) => g.length > 100))
        throw new ValidationError(`${name}: genre too long`);
    return [...new Set(genres)].slice(0, 20);
}

/**
 * JSON body of a bulk edit -> what to change. Only the fields that make sense
 * for several items at once are accepted, each checked like in the item form.
 */
export function parseBulkEdit(category: CategoryKey, body: unknown): BulkEdit {
    const config = CATEGORIES[category];
    const input = (body ?? {}) as Record<string, unknown>;

    const ids = input.ids;
    if (!Array.isArray(ids) || ids.length === 0)
        throw new ValidationError("select at least one item");
    if (ids.length > BULK_MAX_ITEMS)
        throw new ValidationError(`${BULK_MAX_ITEMS} items at most per change`);
    if (!ids.every(isDirectusId)) throw new ValidationError("invalid item id");

    const set: Partial<ICollectionItem> = {};
    if (input.status != null) {
        if (
            !(PUBLICATION as readonly string[]).includes(input.status as string)
        )
            throw new ValidationError("invalid status");
        set.status = input.status as ICollectionItem["status"];
    }
    if (input.progress != null) {
        if (!(config.progress as unknown[]).includes(input.progress)) {
            throw new ValidationError(
                `progress must be one of: ${config.progress.join(", ")}`,
            );
        }
        set.progress = input.progress as ICollectionItem["progress"];
    }
    if (input.progress_locked != null) {
        if (!config.sync)
            throw new ValidationError("this category is not synchronized");
        if (typeof input.progress_locked !== "boolean")
            throw new ValidationError("progress_locked must be true or false");
        set.progress_locked = input.progress_locked;
    }
    if (input.platform != null) {
        if (!config.extras.includes("platform"))
            throw new ValidationError("this category has no platform");
        if (typeof input.platform !== "string" || input.platform.length > 200)
            throw new ValidationError("invalid platform");
        set.platform = input.platform.trim() || null;
    }
    if (input.rating !== undefined) {
        const rating = input.rating;
        if (
            rating !== null &&
            (!Number.isInteger(rating) ||
                (rating as number) < 0 ||
                (rating as number) > 10)
        ) {
            throw new ValidationError(
                "rating must be a whole number between 0 and 10",
            );
        }
        set.rating = rating as number | null;
    }

    const edit: BulkEdit = {
        ids: [...new Set(ids as string[])],
        set,
        genres: {
            add: genreList(input.add_genres, "add_genres"),
            remove: genreList(input.remove_genres, "remove_genres"),
        },
        genresFr: {
            add: genreList(input.add_genres_fr, "add_genres_fr"),
            remove: genreList(input.remove_genres_fr, "remove_genres_fr"),
        },
    };
    const genreChanges = [edit.genres, edit.genresFr].some(
        (g) => g.add.length || g.remove.length,
    );
    if (Object.keys(set).length === 0 && !genreChanges)
        throw new ValidationError("nothing to change");
    return edit;
}

/** Genres of an item after the change: case-insensitive, no duplicates, 20 at most (a genre both added and removed is added). */
export function applyGenreChange(
    current: string[] | null | undefined,
    change: GenreChange,
): string[] {
    const added = new Set(change.add.map((g) => g.toLowerCase()));
    const removed = new Set(
        change.remove.map((g) => g.toLowerCase()).filter((g) => !added.has(g)),
    );
    const result: string[] = [];
    for (const genre of [...(current ?? []), ...change.add]) {
        const key = genre.toLowerCase();
        if (!removed.has(key) && !result.some((g) => g.toLowerCase() === key))
            result.push(genre);
    }
    return result.slice(0, 20);
}

const BULK_CHUNK = 100;

/** Applies a bulk edit: one request per 100 items, or per item when genres change. */
export async function adminBulkUpdate(
    category: CategoryKey,
    edit: BulkEdit,
    token: string,
): Promise<number> {
    const api = client(token);
    const collection = collectionOf(category);
    const genreChanges = [edit.genres, edit.genresFr].some(
        (g) => g.add.length || g.remove.length,
    );
    let updated = 0;

    for (let start = 0; start < edit.ids.length; start += BULK_CHUNK) {
        const chunk = edit.ids.slice(start, start + BULK_CHUNK);
        if (!genreChanges) {
            await api.request(
                updateItems(collection, chunk, edit.set as never),
            );
            updated += chunk.length;
            continue;
        }
        // Each item keeps its own genres: read them (never from the cache), then update one by one
        const rows = (await api.request(
            readItems(collection, {
                fields: ["id", "genres", "genres_fr"],
                filter: uncachedFilter({ id: { _in: chunk } }) as never,
                limit: chunk.length,
            }),
        )) as unknown as Pick<ICollectionItem, "id" | "genres" | "genres_fr">[];
        for (let i = 0; i < rows.length; i += 6) {
            await Promise.all(
                rows.slice(i, i + 6).map((row) => {
                    const data: Partial<ICollectionItem> = { ...edit.set };
                    if (edit.genres.add.length || edit.genres.remove.length) {
                        data.genres = applyGenreChange(row.genres, edit.genres);
                    }
                    if (
                        edit.genresFr.add.length ||
                        edit.genresFr.remove.length
                    ) {
                        data.genres_fr = applyGenreChange(
                            row.genres_fr,
                            edit.genresFr,
                        );
                    }
                    return api.request(
                        updateItem(collection, row.id, data as never),
                    );
                }),
            );
        }
        updated += rows.length;
    }
    return updated;
}

/** Status code and message of a Directus error, without its full body. */
export function directusError(error: unknown): { status: number; message: string } {
    const response = (error as { response?: Response })?.response;
    const first = (error as { errors?: { message?: string }[] })?.errors?.[0];
    return {
        status: response?.status && response.status >= 400 ? response.status : 500,
        message: first?.message || (error instanceof Error ? error.message : "Directus request failed"),
    };
}
