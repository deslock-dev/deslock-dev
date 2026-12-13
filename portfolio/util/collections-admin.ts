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
    uploadFiles,
} from "@directus/sdk";
import { getDirectusUrl } from "@/util/config";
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

/** Status code and message of a Directus error, without its full body. */
export function directusError(error: unknown): { status: number; message: string } {
    const response = (error as { response?: Response })?.response;
    const first = (error as { errors?: { message?: string }[] })?.errors?.[0];
    return {
        status: response?.status && response.status >= 400 ? response.status : 500,
        message: first?.message || (error instanceof Error ? error.message : "Directus request failed"),
    };
}
