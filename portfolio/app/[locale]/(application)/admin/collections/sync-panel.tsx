/**
 * File Name: sync-panel.tsx
 * Author: Deslock
 * Creation Date: 11/12/2026
 * Description: Admin panel to preview or run the Steam / MyAnimeList sync
 * Copyright (c) 2026 Deslock
 *
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, RefreshCw } from "lucide-react";
import { Card } from "@/components/card";
import type { SyncSource } from "@/util/collections-config";
import type { SyncReport } from "@/util/sync/run";

const SOURCE_LABEL: Record<SyncSource, string> = { steam: "Steam", mal: "MyAnimeList" };

export default function SyncPanel({ source }: { source: SyncSource }) {
    const router = useRouter();
    const [busy, setBusy] = useState<"preview" | "apply" | null>(null);
    const [report, setReport] = useState<SyncReport | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function run(dryRun: boolean) {
        setBusy(dryRun ? "preview" : "apply");
        setError(null);
        try {
            const query = new URLSearchParams({ source });
            if (dryRun) query.set("dryRun", "1");
            const response = await fetch(`/api/sync?${query}`, { method: "POST" });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(body.error || `HTTP ${response.status}`);
                setReport(null);
                return;
            }
            setReport(body as SyncReport);
            if (!dryRun) router.refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy(null);
        }
    }

    return (
        <Card>
            <div className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="font-semibold">Synchronization with {SOURCE_LABEL[source]}</h2>
                    <p className="text-muted text-sm">
                        New entries are created as drafts. Runs every night; locked progress is left alone.
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => run(true)}
                        className="flex items-center gap-2 rounded-lg border border-gray-500/30 px-3 py-2 text-sm disabled:opacity-50"
                    >
                        <Eye className="h-4 w-4" />
                        {busy === "preview" ? "Checking..." : "Preview"}
                    </button>
                    <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => run(false)}
                        className="bg-primary hover:bg-primary/90 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${busy === "apply" ? "animate-spin" : ""}`} />
                        {busy === "apply" ? "Synchronizing..." : "Synchronize"}
                    </button>
                </div>
            </div>

            {error && <div className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-500">{error}</div>}

            {report && (
                <div className="space-y-3 text-sm">
                    {report.skipped.map((s) => (
                        <div key={s} className="rounded-lg bg-yellow-500/10 px-4 py-2 text-yellow-800 dark:text-yellow-300">
                            {s}
                        </div>
                    ))}
                    {report.categories.map((c) => (
                        <div key={c.category} className="space-y-2">
                            <p>
                                <strong>{c.category.replaceAll("_", " ")}</strong> ({c.entries} in the list
                                {report.dryRun ? ", preview" : ""}): {c.created} new, {c.updated} updated,{" "}
                                {c.unchanged} unchanged, {c.covers} cover{c.covers === 1 ? "" : "s"}
                                {c.errors.length ? `, ${c.errors.length} error${c.errors.length === 1 ? "" : "s"}` : ""}
                            </p>
                            {c.errors.length > 0 && (
                                <ul className="list-disc pl-5 text-red-500">
                                    {c.errors.slice(0, 20).map((e, i) => (
                                        <li key={i}>{e}</li>
                                    ))}
                                </ul>
                            )}
                            {c.changes.length > 0 && (
                                <ul className="text-muted max-h-64 list-disc overflow-y-auto pl-5">
                                    {c.changes.map((change, i) => (
                                        <li key={i}>
                                            {change.action === "create" ? "New" : "Update"}: {change.title}
                                            {change.fields.length ? ` (${change.fields.join(", ")})` : ""}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    ))}
                    <p className="text-muted">Done in {(report.durationMs / 1000).toFixed(1)} s.</p>
                </div>
            )}
            </div>
        </Card>
    );
}
