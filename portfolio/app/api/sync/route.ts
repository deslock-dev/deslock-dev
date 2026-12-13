/**
 * File Name: route.ts
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: POST /api/sync: Steam and MyAnimeList synchronization. Called
 *              by the nightly CronJob (Bearer SYNC_CRON_SECRET) or from /admin
 *              (admin session). ?source=steam|mal limits it to one source,
 *              ?dryRun=1 only reports what would change.
 * Copyright (c) 2026 Deslock
 *
 */

import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAuthenticated } from "@/app/[locale]/(application)/admin/auth";
import { getSyncConfig } from "@/util/config";
import { runSync } from "@/util/sync/run";
import { SyncError } from "@/util/sync/types";
import type { SyncSource } from "@/util/collections-config";

export const dynamic = "force-dynamic";

/** Constant-time comparison of the Bearer token with SYNC_CRON_SECRET. */
function isCron(request: NextRequest): boolean {
    const secret = getSyncConfig().cronSecret;
    const header = request.headers.get("authorization") || "";
    if (!secret || !header.startsWith("Bearer ")) return false;
    const given = Buffer.from(header.slice(7));
    const expected = Buffer.from(secret);
    return given.length === expected.length && timingSafeEqual(given, expected);
}

/** A session call must come from the site itself (the cookie is SameSite=Lax, this is belt and braces). */
function isSameOrigin(request: NextRequest): boolean {
    const origin = request.headers.get("origin");
    if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
    const host =
        request.headers.get("x-forwarded-host") || request.headers.get("host");
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

export async function POST(request: NextRequest) {
    if (
        !isCron(request) &&
        !(isSameOrigin(request) && (await isAuthenticated()))
    ) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = request.nextUrl.searchParams;
    const source = params.get("source");
    if (source && source !== "steam" && source !== "mal") {
        return NextResponse.json(
            { error: "source must be steam or mal" },
            { status: 400 },
        );
    }
    const dryRun = params.get("dryRun") === "1";

    try {
        const report = await runSync({
            sources: source ? [source as SyncSource] : undefined,
            dryRun,
        });
        const changed = report.categories.some((c) => c.created || c.updated);
        if (!dryRun && changed) revalidatePath("/", "layout");
        console.log(
            `[sync] ${dryRun ? "dry run" : "applied"} in ${report.durationMs} ms: ` +
                report.categories
                    .map(
                        (c) =>
                            `${c.category} +${c.created} ~${c.updated} =${c.unchanged} covers ${c.covers} errors ${c.errors.length}`,
                    )
                    .join(", ") +
                (report.skipped.length
                    ? ` | skipped: ${report.skipped.join("; ")}`
                    : ""),
        );
        return NextResponse.json(report);
    } catch (error) {
        if (error instanceof SyncError) {
            const status = error.message.includes("already running")
                ? 409
                : 503;
            return NextResponse.json({ error: error.message }, { status });
        }
        console.error(
            "[sync] failed:",
            error instanceof Error ? error.message : error,
        );
        return NextResponse.json(
            { error: "Synchronization failed" },
            { status: 500 },
        );
    }
}
