/**
 * File Name: directus-fresh.ts
 * Author: Deslock
 * Creation Date: 13/12/2026
 * Description: Reads that must not come from the Directus cache
 * Copyright (c) 2026 Deslock
 *
 * The shared Directus caches GET responses (CACHE_ENABLED) and does not purge
 * them on writes: a list read again right after a change could be the old one.
 * Its cache key includes the query, and unknown parameters are dropped, so the
 * query is made unique with a filter that is always true.
 */

import { randomUUID } from "node:crypto";

/** Filter matching every item, different on each call (no cache hit). */
export function uncachedFilter<T extends object>(filter?: T) {
    const always = {
        _or: [{ id: { _nnull: true } }, { id: { _eq: randomUUID() } }],
    };
    return filter ? { _and: [filter, always] } : always;
}
