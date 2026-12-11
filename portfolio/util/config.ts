/**
 * File Name: config.ts
 * Author: Deslock
 * Creation Date: 9/11/2026
 * Description: Server-side runtime configuration (read when the server starts,
 *              not inlined at build time, so one image works in every environment)
 * Copyright (c) 2026 Deslock
 *
 */

import "server-only";

const DEFAULT_SITE_URL = "https://deslock.fr";
/**
 * In the cluster, "directus" is a Service of the site namespace that points at
 * the Directus Service (k8s/cluster/directus-service.example.yaml): the API is
 * never exposed publicly and its real address stays out of this repository.
 */
const DEFAULT_DIRECTUS_URL = "http://directus";

function withoutTrailingSlash(url: string): string {
    return url.replace(/\/+$/, "");
}

/** Public URL of this site, e.g. https://deslock.fr (no trailing slash). */
export function getSiteUrl(): string {
    return withoutTrailingSlash(
        process.env.SITE_URL ||
            process.env.NEXT_PUBLIC_SITE_URL ||
            DEFAULT_SITE_URL,
    );
}

/** Base URL of the Directus API, e.g. http://directus (no trailing slash). */
export function getDirectusUrl(): string {
    return withoutTrailingSlash(
        process.env.DIRECTUS_URL ||
            // Legacy name, kept while the deployments are migrated
            process.env.NEXT_PUBLIC_DIRECTUS_URL ||
            DEFAULT_DIRECTUS_URL,
    );
}

/** Static token of the read-only "website" Directus user. */
export function getDirectusToken(): string | undefined {
    return process.env.DIRECTUS_WEBSITE_TOKEN || undefined;
}

/** true on staging/preview deployments: pages are served with noindex. */
export function isNoIndex(): boolean {
    return process.env.SITE_NOINDEX === "true";
}

/**
 * Steam and MyAnimeList synchronization (util/sync). Each source is enabled
 * only when all its settings are present.
 */
export function getSyncConfig(): {
    token?: string;
    cronSecret?: string;
    steam?: { apiKey: string; steamId: string };
    mal?: { clientId: string; username: string };
} {
    const env = process.env;
    return {
        token: env.DIRECTUS_SYNC_TOKEN || undefined,
        cronSecret: env.SYNC_CRON_SECRET || undefined,
        steam: env.STEAM_API_KEY && env.STEAM_ID ? { apiKey: env.STEAM_API_KEY, steamId: env.STEAM_ID } : undefined,
        mal: env.MAL_CLIENT_ID && env.MAL_USERNAME ? { clientId: env.MAL_CLIENT_ID, username: env.MAL_USERNAME } : undefined,
    };
}
