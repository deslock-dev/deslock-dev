/**
 * File Name: mal.ts
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: Read a public MyAnimeList anime or manga list with the official
 *              API v2. Only a Client ID is needed (no user token): the list
 *              must be public.
 * Copyright (c) 2026 Deslock
 *
 */

import type { Progress } from "@/util/collections-config";
import { SyncError, type SourceEntry } from "./types";

/** Overridable for tests (a local fake server). */
const API = () =>
    (process.env.MAL_API_BASE || "https://api.myanimelist.net/v2").replace(
        /\/+$/,
        "",
    );

type Kind = "anime" | "manga";

interface MalNode {
    id: number;
    title?: string;
    main_picture?: { medium?: string; large?: string };
    start_date?: string;
    genres?: { name: string }[];
    num_episodes?: number;
}

interface MalListStatus {
    status?: string;
    score?: number;
    num_episodes_watched?: number;
    num_chapters_read?: number;
}

interface MalPage {
    data?: { node: MalNode; list_status?: MalListStatus }[];
    paging?: { next?: string };
}

/** MAL statuses are the progress values of the site (on_hold included). */
const STATUSES: Record<Kind, Progress[]> = {
    anime: ["watching", "completed", "on_hold", "dropped", "plan_to_watch"],
    manga: ["reading", "completed", "on_hold", "dropped", "plan_to_read"],
};

/**
 * Cover URLs come from the response and Directus downloads them: only the MAL
 * image server (or, in tests, the fake API server) is accepted.
 */
function isMalImage(url: string | undefined): url is string {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        if (process.env.MAL_API_BASE)
            return parsed.origin === new URL(API()).origin;
        return (
            parsed.protocol === "https:" &&
            parsed.hostname === "cdn.myanimelist.net"
        );
    } catch {
        return false;
    }
}

/** Every entry of a public list (all pages). */
export async function fetchMalList({
    clientId,
    username,
    kind,
    fetchImpl = fetch,
}: {
    clientId: string;
    username: string;
    kind: Kind;
    fetchImpl?: typeof fetch;
}): Promise<SourceEntry[]> {
    if (!/^[\w-]{2,32}$/.test(username))
        throw new SyncError(
            "MAL_USERNAME is not a valid MyAnimeList user name",
        );

    const fields =
        kind === "anime"
            ? "list_status,num_episodes,start_date,genres,main_picture"
            : "list_status,num_chapters,start_date,genres,main_picture";
    let url: string | undefined =
        `${API()}/users/${encodeURIComponent(username)}/${kind}list?fields=${fields}&limit=1000&nsfw=true`;
    const origin = new URL(API()).origin;
    const entries: SourceEntry[] = [];

    for (let page = 0; url && page < 50; page++) {
        const response = await fetchImpl(url, {
            headers: {
                "X-MAL-CLIENT-ID": clientId,
                Accept: "application/json",
            },
            cache: "no-store",
        });
        if (response.status === 401)
            throw new SyncError(
                "MyAnimeList refused the Client ID (401): check MAL_CLIENT_ID",
            );
        if (response.status === 403 || response.status === 404) {
            throw new SyncError(
                `MyAnimeList ${kind} list not readable (${response.status}): is the list public?`,
            );
        }
        if (!response.ok)
            throw new SyncError(`MyAnimeList answered ${response.status}`);
        const body = (await response.json()) as MalPage;

        for (const { node, list_status: status } of body.data ?? []) {
            const progress = status?.status as Progress | undefined;
            if (
                !node?.id ||
                !node.title ||
                !progress ||
                !STATUSES[kind].includes(progress)
            )
                continue;
            const year = Number(node.start_date?.slice(0, 4));
            entries.push({
                source: "mal",
                category: kind,
                externalId: String(node.id),
                title: node.title.trim().slice(0, 200),
                progress,
                rating:
                    status?.score && status.score > 0
                        ? Math.min(10, Math.round(status.score))
                        : null,
                year: Number.isInteger(year) && year >= 1900 ? year : null,
                genres: (node.genres ?? []).map((g) => g.name).slice(0, 20),
                episodes:
                    kind === "anime" && node.num_episodes
                        ? node.num_episodes
                        : null,
                progressCount:
                    kind === "anime"
                        ? (status?.num_episodes_watched ?? null)
                        : (status?.num_chapters_read ?? null),
                coverUrls: [
                    node.main_picture?.large,
                    node.main_picture?.medium,
                ].filter(isMalImage),
            });
        }

        // Next page: only on the same API (the URL comes from the response)
        const next = body.paging?.next;
        url =
            next && URL.canParse(next) && new URL(next).origin === origin
                ? next
                : undefined;
    }
    return entries;
}
