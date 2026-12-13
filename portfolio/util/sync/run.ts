/**
 * File Name: run.ts
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: Synchronize the video games (Steam) and the anime and manga
 *              (MyAnimeList) into Directus, with the token of the "Deslock
 *              sync" user: it can create and update these collections and
 *              import covers into the Deslock folder, never delete anything.
 * Copyright (c) 2026 Deslock
 *
 */

import "server-only";

import {
    createDirectus,
    createItem,
    importFile,
    readItems,
    rest,
    staticToken,
    updateItem,
} from "@directus/sdk";
import { getDirectusUrl, getSyncConfig } from "@/util/config";
import { uncachedFilter } from "@/util/directus-fresh";
import {
    CATEGORIES,
    type CategoryKey,
    type SyncSource,
} from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";
import { fetchMalList } from "./mal";
import { matchEntries, planEntry, type PlannedChange } from "./plan";
import { fetchSteamLibrary } from "./steam";
import { SyncError, type SourceEntry } from "./types";

export interface CategoryReport {
    category: CategoryKey;
    source: SyncSource;
    entries: number;
    created: number;
    updated: number;
    unchanged: number;
    covers: number;
    errors: string[];
    /** First changes, for the admin page */
    changes: { action: "create" | "update"; title: string; fields: string[] }[];
}

export interface SyncReport {
    dryRun: boolean;
    startedAt: string;
    durationMs: number;
    categories: CategoryReport[];
    /** Sources skipped (not configured) or failed as a whole */
    skipped: string[];
}

const MAX_LISTED_CHANGES = 100;
const PARALLEL = 4;

type Client = ReturnType<typeof makeClient>;

function makeClient(token: string) {
    return createDirectus(getDirectusUrl())
        .with(rest())
        .with(staticToken(token));
}

/** Short reason of a Directus or network error (never a URL with a key). */
function reason(error: unknown): string {
    if (error instanceof SyncError) return error.message;
    const first = (error as { errors?: { message?: string }[] })?.errors?.[0]
        ?.message;
    if (first) return first;
    return error instanceof Error
        ? error.message.replace(/https?:\/\/\S+/g, "<url>")
        : String(error);
}

/** Run tasks with a small parallelism. */
async function pool<T>(items: T[], worker: (item: T) => Promise<void>) {
    let next = 0;
    await Promise.all(
        Array.from({ length: Math.min(PARALLEL, items.length) }, async () => {
            while (next < items.length) await worker(items[next++]);
        }),
    );
}

/** Cover imported by Directus from the first URL that works; null if none. */
async function importCover(
    client: Client,
    urls: string[],
    title: string,
): Promise<string | null> {
    for (const url of urls) {
        try {
            // The folder is set by the preset of the sync policy (Deslock folder)
            const file = (await client.request(importFile(url, { title }))) as {
                id?: string;
            };
            if (file?.id) return file.id;
        } catch {
            // Missing image size (no portrait cover...): try the next one
        }
    }
    return null;
}

async function syncCategory(
    client: Client,
    category: CategoryKey,
    entries: SourceEntry[],
    dryRun: boolean,
): Promise<CategoryReport> {
    const config = CATEGORIES[category];
    const report: CategoryReport = {
        category,
        source: config.sync!,
        entries: entries.length,
        created: 0,
        updated: 0,
        unchanged: 0,
        covers: 0,
        errors: [],
        changes: [],
    };

    const items = (await client.request(
        readItems(config.collection as never, {
            fields: ["*"],
            limit: -1,
            // Never the cached list: it would miss the items created by the last run
            filter: uncachedFilter() as never,
        }),
    )) as unknown as ICollectionItem[];
    const matches = matchEntries(entries, items);
    const now = new Date().toISOString();
    const plans: PlannedChange[] = entries.map((entry) =>
        planEntry(entry, matches.get(entry), now),
    );

    for (const plan of plans) {
        if (plan.action === "unchanged") report.unchanged++;
        else {
            if (plan.action === "create") report.created++;
            else report.updated++;
            if (report.changes.length < MAX_LISTED_CHANGES) {
                const fields = Object.keys(plan.data).filter(
                    (f) => f !== "synced_at",
                );
                report.changes.push({
                    action: plan.action,
                    title: plan.title,
                    fields: plan.coverUrls.length
                        ? [...fields, "cover"]
                        : fields,
                });
            }
        }
    }
    if (dryRun) return report;

    await pool(
        plans.filter((p) => p.action !== "unchanged"),
        async (plan) => {
            try {
                const data = { ...plan.data };
                if (plan.coverUrls.length) {
                    const cover = await importCover(
                        client,
                        plan.coverUrls,
                        plan.title,
                    );
                    if (cover) {
                        data.cover = cover;
                        report.covers++;
                    }
                }
                if (plan.action === "create") {
                    await client.request(
                        createItem(config.collection as never, data as never),
                    );
                } else if (plan.id && Object.keys(data).length) {
                    if (!data.synced_at) data.synced_at = now;
                    await client.request(
                        updateItem(
                            config.collection as never,
                            plan.id,
                            data as never,
                        ),
                    );
                }
            } catch (error) {
                report.errors.push(`${plan.title}: ${reason(error)}`);
            }
        },
    );
    return report;
}

let running = false;

/** true while a synchronization runs (one at a time). */
export function isSyncRunning(): boolean {
    return running;
}

/**
 * Synchronize the requested sources (all configured ones by default). With
 * dryRun, only reads and reports what would change.
 */
export async function runSync({
    sources,
    dryRun,
}: {
    sources?: SyncSource[];
    dryRun: boolean;
}): Promise<SyncReport> {
    const config = getSyncConfig();
    if (!config.token) throw new SyncError("DIRECTUS_SYNC_TOKEN is not set");
    if (running) throw new SyncError("A synchronization is already running");
    running = true;

    const started = Date.now();
    const report: SyncReport = {
        dryRun,
        startedAt: new Date(started).toISOString(),
        durationMs: 0,
        categories: [],
        skipped: [],
    };
    const wanted = new Set<SyncSource>(
        sources?.length ? sources : ["steam", "mal"],
    );
    const client = makeClient(config.token);

    try {
        if (wanted.has("steam")) {
            if (!config.steam)
                report.skipped.push(
                    "steam: STEAM_API_KEY and STEAM_ID are not set",
                );
            else {
                try {
                    const entries = await fetchSteamLibrary(config.steam);
                    report.categories.push(
                        await syncCategory(
                            client,
                            "video_games",
                            entries,
                            dryRun,
                        ),
                    );
                } catch (error) {
                    report.skipped.push(`steam: ${reason(error)}`);
                }
            }
        }
        if (wanted.has("mal")) {
            if (!config.mal)
                report.skipped.push(
                    "mal: MAL_CLIENT_ID and MAL_USERNAME are not set",
                );
            else {
                for (const kind of ["anime", "manga"] as const) {
                    try {
                        const entries = await fetchMalList({
                            ...config.mal,
                            kind,
                        });
                        report.categories.push(
                            await syncCategory(client, kind, entries, dryRun),
                        );
                    } catch (error) {
                        report.skipped.push(`mal ${kind}: ${reason(error)}`);
                    }
                }
            }
        }
    } finally {
        running = false;
        report.durationMs = Date.now() - started;
    }
    return report;
}
