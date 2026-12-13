/**
 * File Name: steam.ts
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: Read a Steam library (owned games, play time, recent games)
 *              with the Steam Web API. Read only: Steam has no API to write a
 *              game list.
 * Copyright (c) 2026 Deslock
 *
 */

import { SyncError, type SourceEntry } from "./types";

/** Overridable for tests (a local fake server). */
const API = () =>
    (process.env.STEAM_API_BASE || "https://api.steampowered.com").replace(
        /\/+$/,
        "",
    );
const CDN = () =>
    (
        process.env.STEAM_CDN_BASE ||
        "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps"
    ).replace(/\/+$/, "");

interface SteamGame {
    appid: number;
    name?: string;
    playtime_forever?: number;
    playtime_2weeks?: number;
}

/** GET on the Steam API. The URL holds the key: it never goes into an error message. */
async function steamGet<T>(
    path: string,
    params: Record<string, string>,
    fetchImpl: typeof fetch,
): Promise<T> {
    const url = new URL(`${API()}${path}`);
    for (const [name, value] of Object.entries(params))
        url.searchParams.set(name, value);
    const response = await fetchImpl(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
    });
    if (response.status === 401 || response.status === 403) {
        throw new SyncError(
            `Steam refused the request (${response.status}): check STEAM_API_KEY`,
        );
    }
    if (!response.ok)
        throw new SyncError(`Steam answered ${response.status} on ${path}`);
    return (await response.json()) as T;
}

/** Whole Steam library of an account, as entries of the video games collection. */
export async function fetchSteamLibrary({
    apiKey,
    steamId,
    fetchImpl = fetch,
}: {
    apiKey: string;
    steamId: string;
    fetchImpl?: typeof fetch;
}): Promise<SourceEntry[]> {
    if (!/^\d{17}$/.test(steamId))
        throw new SyncError("STEAM_ID must be a SteamID64 (17 digits)");

    const owned = await steamGet<{
        response?: { game_count?: number; games?: SteamGame[] };
    }>(
        "/IPlayerService/GetOwnedGames/v1/",
        {
            key: apiKey,
            steamid: steamId,
            include_appinfo: "1",
            include_played_free_games: "1",
            format: "json",
        },
        fetchImpl,
    );
    const games = owned.response?.games;
    if (!games) {
        // Steam answers an empty object when the game details of the profile are private
        throw new SyncError(
            'Steam returned no library: set "Game details" to Public in the profile privacy settings',
        );
    }

    const recent = await steamGet<{ response?: { games?: SteamGame[] } }>(
        "/IPlayerService/GetRecentlyPlayedGames/v1/",
        { key: apiKey, steamid: steamId, count: "0", format: "json" },
        fetchImpl,
    );
    const recentMinutes = new Map(
        (recent.response?.games ?? []).map((g) => [
            g.appid,
            g.playtime_2weeks ?? 0,
        ]),
    );

    return games
        .filter((game) => Number.isInteger(game.appid) && game.name)
        .map((game) => ({
            source: "steam" as const,
            category: "video_games" as const,
            externalId: String(game.appid),
            title: game.name!.trim().slice(0, 200),
            progress: null,
            playtimeMinutes: game.playtime_forever ?? 0,
            recentMinutes:
                recentMinutes.get(game.appid) ?? game.playtime_2weeks ?? 0,
            // Portrait cover (600x900), else the store header
            coverUrls: [
                `${CDN()}/${game.appid}/library_600x900.jpg`,
                `${CDN()}/${game.appid}/header.jpg`,
            ],
        }));
}
