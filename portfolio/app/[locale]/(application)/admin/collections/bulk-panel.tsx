/**
 * File Name: bulk-panel.tsx
 * Author: Deslock
 * Creation Date: 13/12/2026
 * Description: Same change on the selected items of a collection: publication,
 *              progress, sync lock, platform, rating, genres
 * Copyright (c) 2026 Deslock
 *
 */

"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { CATEGORIES, type CategoryKey } from "@/util/collections-config";

const INPUT =
    "border-default-200 bg-default-100 focus:border-primary focus:ring-primary/20 w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none";

/** "" in a select: the field is left as it is on each item. */
const KEEP = "";

function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block space-y-1">
            <span className="text-sm font-medium">{label}</span>
            {children}
            {hint && <span className="text-muted block text-xs">{hint}</span>}
        </label>
    );
}

export default function BulkPanel({
    category,
    ids,
    onClear,
    onDone,
}: {
    category: CategoryKey;
    ids: string[];
    onClear: () => void;
    onDone: (message: string) => void;
}) {
    const config = CATEGORIES[category];
    const [status, setStatus] = useState(KEEP);
    const [progress, setProgress] = useState(KEEP);
    const [locked, setLocked] = useState(KEEP);
    const [platform, setPlatform] = useState(KEEP);
    const [rating, setRating] = useState(KEEP);
    const [addGenres, setAddGenres] = useState("");
    const [removeGenres, setRemoveGenres] = useState("");
    const [addGenresFr, setAddGenresFr] = useState("");
    const [removeGenresFr, setRemoveGenresFr] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const body: Record<string, unknown> = { ids };
    if (status) body.status = status;
    if (progress) body.progress = progress;
    if (locked) body.progress_locked = locked === "lock";
    if (platform === "__clear") body.platform = "";
    else if (platform) body.platform = platform;
    if (rating === "__clear") body.rating = null;
    else if (rating) body.rating = Number(rating);
    if (addGenres.trim()) body.add_genres = addGenres;
    if (removeGenres.trim()) body.remove_genres = removeGenres;
    if (addGenresFr.trim()) body.add_genres_fr = addGenresFr;
    if (removeGenresFr.trim()) body.remove_genres_fr = removeGenresFr;
    const changes = Object.keys(body).length - 1;

    function reset() {
        setStatus(KEEP);
        setProgress(KEEP);
        setLocked(KEEP);
        setPlatform(KEEP);
        setRating(KEEP);
        setAddGenres("");
        setRemoveGenres("");
        setAddGenresFr("");
        setRemoveGenresFr("");
    }

    async function apply() {
        const count = ids.length;
        if (
            !confirm(
                `Apply ${changes} change${changes === 1 ? "" : "s"} to ${count} item${count === 1 ? "" : "s"}?`,
            )
        )
            return;
        setBusy(true);
        setError(null);
        try {
            const response = await fetch(`/api/collections/${category}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok)
                throw new Error(
                    data.error || `Update failed (${response.status})`,
                );
            reset();
            onDone(
                `${data.updated} item${data.updated === 1 ? "" : "s"} updated.`,
            );
        } catch (e) {
            setError(e instanceof Error ? e.message : "Update failed");
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="border-primary/40 bg-background/95 sticky top-2 z-20 space-y-4 rounded-xl border p-4 shadow-lg backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">
                    Edit {ids.length} selected item{ids.length === 1 ? "" : "s"}
                </h2>
                <button
                    type="button"
                    onClick={onClear}
                    className="text-muted hover:text-foreground flex items-center gap-1 text-sm"
                >
                    <X className="h-4 w-4" /> Clear selection
                </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field
                    label="Publication"
                    hint="Archived: hidden, and kept hidden by the sync"
                >
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className={INPUT}
                    >
                        <option value={KEEP}>Unchanged</option>
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                        <option value="archived">Archived</option>
                    </select>
                </Field>
                <Field label="Progress">
                    <select
                        value={progress}
                        onChange={(e) => setProgress(e.target.value)}
                        className={INPUT}
                    >
                        <option value={KEEP}>Unchanged</option>
                        {config.progress.map((p) => (
                            <option key={p} value={p}>
                                {p.replaceAll("_", " ")}
                            </option>
                        ))}
                    </select>
                </Field>
                {config.sync && (
                    <Field
                        label="Progress lock"
                        hint="Locked: the sync never changes the progress"
                    >
                        <select
                            value={locked}
                            onChange={(e) => setLocked(e.target.value)}
                            className={INPUT}
                        >
                            <option value={KEEP}>Unchanged</option>
                            <option value="lock">Lock</option>
                            <option value="unlock">Unlock</option>
                        </select>
                    </Field>
                )}
                <Field label="Rating">
                    <select
                        value={rating}
                        onChange={(e) => setRating(e.target.value)}
                        className={INPUT}
                    >
                        <option value={KEEP}>Unchanged</option>
                        {Array.from({ length: 11 }, (_, i) => 10 - i).map(
                            (r) => (
                                <option key={r} value={String(r)}>
                                    {r}/10
                                </option>
                            ),
                        )}
                        <option value="__clear">No rating</option>
                    </select>
                </Field>
                {config.extras.includes("platform") && (
                    <Field label="Platform" hint="Empty: unchanged">
                        <div className="flex gap-2">
                            <input
                                value={platform === "__clear" ? "" : platform}
                                onChange={(e) => setPlatform(e.target.value)}
                                placeholder={
                                    platform === "__clear" ? "(cleared)" : "PC"
                                }
                                className={INPUT}
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    setPlatform(
                                        platform === "__clear"
                                            ? KEEP
                                            : "__clear",
                                    )
                                }
                                className="border-default-200 shrink-0 rounded-lg border px-2 text-xs"
                                title="Remove the platform of the selected items"
                            >
                                {platform === "__clear" ? "Keep" : "Clear"}
                            </button>
                        </div>
                    </Field>
                )}
                <Field label="Add genres" hint="Comma-separated">
                    <input
                        value={addGenres}
                        onChange={(e) => setAddGenres(e.target.value)}
                        placeholder="Roguelike, Indie"
                        className={INPUT}
                    />
                </Field>
                <Field label="Remove genres">
                    <input
                        value={removeGenres}
                        onChange={(e) => setRemoveGenres(e.target.value)}
                        className={INPUT}
                    />
                </Field>
                <Field label="Add genres (FR)">
                    <input
                        value={addGenresFr}
                        onChange={(e) => setAddGenresFr(e.target.value)}
                        placeholder="Roguelike, Indé"
                        className={INPUT}
                    />
                </Field>
                <Field label="Remove genres (FR)">
                    <input
                        value={removeGenresFr}
                        onChange={(e) => setRemoveGenresFr(e.target.value)}
                        className={INPUT}
                    />
                </Field>
            </div>

            {error && (
                <div className="rounded-lg bg-red-500/10 px-4 py-2 text-sm text-red-500">
                    {error}
                </div>
            )}

            <div className="flex justify-end">
                <button
                    type="button"
                    disabled={busy || changes === 0}
                    onClick={apply}
                    className="bg-primary hover:bg-primary/90 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                    {busy
                        ? "Applying..."
                        : `Apply to ${ids.length} item${ids.length === 1 ? "" : "s"}`}
                </button>
            </div>
        </div>
    );
}
