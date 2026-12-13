import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchMalList } from "@/util/sync/mal";
import {
    matchEntries,
    normalizeTitle,
    planEntry,
    steamProgress,
} from "@/util/sync/plan";
import { fetchSteamLibrary } from "@/util/sync/steam";
import { SyncError, type SourceEntry } from "@/util/sync/types";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";

const NOW = "2026-12-11T04:17:00.000Z";
const STEAM_ID = "76561190000000001";

afterEach(() => vi.unstubAllEnvs());

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function steamEntry(over: Partial<SourceEntry> = {}): SourceEntry {
    return {
        source: "steam",
        category: "video_games",
        externalId: "620",
        title: "Portal 2",
        progress: null,
        playtimeMinutes: 600,
        recentMinutes: 0,
        coverUrls: ["https://cdn.example/620/library_600x900.jpg"],
        ...over,
    };
}

function animeEntry(over: Partial<SourceEntry> = {}): SourceEntry {
    return {
        source: "mal",
        category: "anime",
        externalId: "5114",
        title: "Fullmetal Alchemist: Brotherhood",
        progress: "watching",
        rating: 9,
        year: 2009,
        genres: ["Action"],
        episodes: 64,
        progressCount: 12,
        coverUrls: ["https://cdn.myanimelist.net/images/anime/1/1.jpg"],
        ...over,
    };
}

function item(over: Partial<ICollectionItem> = {}): ICollectionItem {
    return {
        id: "1",
        status: "published",
        title: "Portal 2",
        progress: "played",
        ...over,
    } as ICollectionItem;
}

describe("steamProgress", () => {
    it("deduces the progress from play time", () => {
        expect(steamProgress(null, steamEntry({ recentMinutes: 30 }))).toBe(
            "playing",
        );
        expect(steamProgress(null, steamEntry({ playtimeMinutes: 0 }))).toBe(
            "backlog",
        );
        expect(steamProgress(null, steamEntry())).toBe("played");
        expect(steamProgress("playing", steamEntry())).toBe("played");
    });

    it("keeps what Steam cannot know", () => {
        expect(
            steamProgress("completed", steamEntry({ recentMinutes: 30 })),
        ).toBe("completed");
        expect(steamProgress("dropped", steamEntry())).toBe("dropped");
        expect(
            steamProgress("played", steamEntry({ playtimeMinutes: 0 })),
        ).toBe("played");
    });
});

describe("planEntry", () => {
    it("creates new entries as drafts", () => {
        const change = planEntry(animeEntry(), undefined, NOW);
        expect(change.action).toBe("create");
        expect(change.data).toMatchObject({
            status: "draft",
            source: "mal",
            external_id: "5114",
            progress: "watching",
            rating: 9,
            episodes: 64,
            release_year: 2009,
            progress_note: "Episode 12/64",
            progress_note_fr: "Épisode 12/64",
            synced_at: NOW,
        });
        expect(change.coverUrls).toHaveLength(1);
    });

    it("leaves an item that is up to date alone", () => {
        const existing = item({
            source: "steam",
            external_id: "620",
            playtime_minutes: 600,
            cover: "file-id",
        });
        const change = planEntry(steamEntry(), existing, NOW);
        expect(change.action).toBe("unchanged");
        expect(change.data).toEqual({});
    });

    it("never changes a locked progress, but still updates play time", () => {
        const existing = item({
            source: "steam",
            external_id: "620",
            progress: "backlog",
            progress_locked: true,
            cover: "f",
        });
        const change = planEntry(
            steamEntry({ playtimeMinutes: 700 }),
            existing,
            NOW,
        );
        expect(change.data.progress).toBeUndefined();
        expect(change.data.playtime_minutes).toBe(700);
        expect(change.data.synced_at).toBe(NOW);
    });

    it("keeps what was written by hand", () => {
        const existing = item({
            title: "FMA Brotherhood",
            progress: "watching",
            status: "published",
            release_year: 2010,
            genres: ["Aventure"],
            progress_note: "Rewatching with friends",
            progress_note_fr: "Épisode 11/64",
            cover: "file-id",
        });
        const change = planEntry(animeEntry(), existing, NOW);
        expect(change.action).toBe("update");
        expect(change.data.status).toBeUndefined();
        expect(change.data.title).toBeUndefined();
        expect(change.data.release_year).toBeUndefined();
        expect(change.data.genres).toBeUndefined();
        expect(change.data.progress_note).toBeUndefined();
        // Text of the sync: updated
        expect(change.data.progress_note_fr).toBe("Épisode 12/64");
        expect(change.coverUrls).toEqual([]);
    });

    it("clears its own progress note once completed", () => {
        const existing = item({
            source: "mal",
            external_id: "5114",
            progress: "watching",
            progress_note: "Episode 63/64",
            progress_note_fr: "Épisode 63/64",
        });
        const change = planEntry(
            animeEntry({ progress: "completed", progressCount: 64 }),
            existing,
            NOW,
        );
        expect(change.data.progress).toBe("completed");
        expect(change.data.progress_note).toBeNull();
        expect(change.data.progress_note_fr).toBeNull();
    });
});

describe("matchEntries", () => {
    it("matches by external id, then by title among unlinked items", () => {
        const linked = item({
            id: "a",
            title: "Something else",
            source: "steam",
            external_id: "620",
        });
        const byTitle = item({ id: "b", title: "Half-Life²" });
        const taken = item({
            id: "c",
            title: "Half Life",
            source: "steam",
            external_id: "70",
        });
        const portal = steamEntry();
        const halfLife = steamEntry({
            externalId: "220",
            title: "Half-Life 2",
        });
        const other = steamEntry({ externalId: "999", title: "Half Life" });
        const matches = matchEntries(
            [portal, halfLife, other],
            [linked, byTitle, taken],
        );
        expect(matches.get(portal)?.id).toBe("a");
        expect(matches.get(halfLife)?.id).toBe("b");
        // "Half Life" is already linked to app 70: not reused
        expect(matches.get(other)).toBeUndefined();
    });

    it("normalizes titles", () => {
        expect(normalizeTitle("Pokémon: Épée!")).toBe("pokemon epee");
        expect(normalizeTitle("Half-Life²")).toBe(
            normalizeTitle("Half-Life 2"),
        );
    });
});

describe("fetchSteamLibrary", () => {
    it("maps the library and recent play time", async () => {
        const fetchImpl = vi.fn(async (url: string | URL | Request) => {
            const path = new URL(String(url)).pathname;
            if (path.includes("GetOwnedGames")) {
                return json({
                    response: {
                        games: [
                            {
                                appid: 620,
                                name: "Portal 2",
                                playtime_forever: 600,
                            },
                            {
                                appid: 70,
                                name: " Half-Life ",
                                playtime_forever: 0,
                            },
                            { appid: 1 },
                        ],
                    },
                });
            }
            return json({
                response: { games: [{ appid: 620, playtime_2weeks: 45 }] },
            });
        }) as unknown as typeof fetch;
        const entries = await fetchSteamLibrary({
            apiKey: "k",
            steamId: STEAM_ID,
            fetchImpl,
        });
        expect(entries).toHaveLength(2);
        expect(entries[0]).toMatchObject({
            externalId: "620",
            playtimeMinutes: 600,
            recentMinutes: 45,
        });
        expect(entries[1]).toMatchObject({
            title: "Half-Life",
            playtimeMinutes: 0,
        });
        expect(entries[0].coverUrls[0]).toMatch(/\/620\/library_600x900\.jpg$/);
    });

    it("explains a private profile, without leaking the key", async () => {
        const fetchImpl = (async () =>
            json({ response: {} })) as unknown as typeof fetch;
        const error = await fetchSteamLibrary({
            apiKey: "SECRETKEY",
            steamId: STEAM_ID,
            fetchImpl,
        }).catch((e) => e);
        expect(error).toBeInstanceOf(SyncError);
        expect(error.message).toContain("Game details");
        const refused = (async () =>
            new Response("", { status: 403 })) as unknown as typeof fetch;
        const error2 = await fetchSteamLibrary({
            apiKey: "SECRETKEY",
            steamId: STEAM_ID,
            fetchImpl: refused,
        }).catch((e) => e);
        expect(error2.message).not.toContain("SECRETKEY");
    });

    it("rejects an invalid SteamID64", async () => {
        await expect(
            fetchSteamLibrary({ apiKey: "k", steamId: "deslock" }),
        ).rejects.toThrow(SyncError);
    });
});

describe("fetchMalList", () => {
    const page1 = {
        data: [
            {
                node: {
                    id: 5114,
                    title: "Fullmetal Alchemist: Brotherhood",
                    start_date: "2009-04-05",
                    num_episodes: 64,
                    genres: [{ name: "Action" }],
                    main_picture: {
                        large: "https://cdn.myanimelist.net/images/anime/1/l.jpg",
                        medium: "https://evil.example/m.jpg",
                    },
                },
                list_status: {
                    status: "watching",
                    score: 0,
                    num_episodes_watched: 12,
                },
            },
            {
                node: { id: 1, title: "Unknown status" },
                list_status: { status: "rewatching" },
            },
        ],
        paging: {
            next: "https://api.myanimelist.net/v2/users/deslock/animelist?offset=1000",
        },
    };
    const page2 = {
        data: [
            {
                node: { id: 1535, title: "Death Note" },
                list_status: { status: "completed", score: 8 },
            },
        ],
        paging: { next: "https://evil.example/next" },
    };

    it("reads every page and keeps only MAL images", async () => {
        const urls: string[] = [];
        const fetchImpl = vi.fn(
            async (url: string | URL | Request, init?: RequestInit) => {
                urls.push(String(url));
                expect(
                    (init?.headers as Record<string, string>)[
                        "X-MAL-CLIENT-ID"
                    ],
                ).toBe("cid");
                return json(urls.length === 1 ? page1 : page2);
            },
        ) as unknown as typeof fetch;
        const entries = await fetchMalList({
            clientId: "cid",
            username: "deslock",
            kind: "anime",
            fetchImpl,
        });
        // The foreign "next" link of page 2 is not followed
        expect(urls).toHaveLength(2);
        expect(entries.map((e) => e.externalId)).toEqual(["5114", "1535"]);
        expect(entries[0]).toMatchObject({
            rating: null,
            year: 2009,
            episodes: 64,
            progressCount: 12,
        });
        expect(entries[0].coverUrls).toEqual([
            "https://cdn.myanimelist.net/images/anime/1/l.jpg",
        ]);
        expect(entries[1]).toMatchObject({ progress: "completed", rating: 8 });
    });

    it("explains a private list", async () => {
        const fetchImpl = (async () =>
            new Response("", { status: 403 })) as unknown as typeof fetch;
        await expect(
            fetchMalList({
                clientId: "c",
                username: "deslock",
                kind: "manga",
                fetchImpl,
            }),
        ).rejects.toThrow(/public/);
    });

    it("rejects a user name that would change the URL", async () => {
        await expect(
            fetchMalList({ clientId: "c", username: "../me", kind: "anime" }),
        ).rejects.toThrow(SyncError);
    });
});
