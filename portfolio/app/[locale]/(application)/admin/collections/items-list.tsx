/**
 * File Name: items-list.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin list of a collection: search, filters, selection for a
 *              bulk edit; cover, title, progress, rating, publication; edit
 *              and delete
 * Copyright (c) 2026 Deslock
 *
 */

"use client";

import { memo, useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit, Lock, RefreshCw, Search, Star, Trash2 } from "lucide-react";
import { Card } from "@/components/card";
import { CATEGORIES, type CategoryKey } from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";
import BulkPanel from "./bulk-panel";

const PUBLICATION_STYLE: Record<ICollectionItem["status"], string> = {
    published: "bg-green-500/15 text-green-800 dark:text-green-300",
    draft: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    archived: "bg-gray-500/15 text-gray-800 dark:text-gray-300",
};

const INPUT =
    "border-default-200 bg-default-100 focus:border-primary focus:ring-primary/20 rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:outline-none";

/** Items rendered at first: a synced library has hundreds. */
const PAGE = 100;

type SourceFilter = "" | "synced" | "manual" | "locked" | "no_cover";

/** Lowercase, no accents: "Pokémon" is found with "pokemon". */
const fold = (value: string) =>
    value
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

const ItemRow = memo(function ItemRow({
    item,
    href,
    selected,
    deleting,
    onToggle,
    onDelete,
}: {
    item: ICollectionItem;
    href: string;
    selected: boolean;
    deleting: boolean;
    onToggle: (id: string) => void;
    onDelete: (item: ICollectionItem) => void;
}) {
    return (
        <Card>
            <div className="flex items-center gap-4 p-4">
                <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggle(item.id)}
                    className="accent-primary h-5 w-5 shrink-0 cursor-pointer"
                    aria-label={`Select ${item.title}`}
                />
                <div className="bg-default-100 relative h-20 w-14 shrink-0 overflow-hidden rounded-md">
                    {item.cover && (
                        // eslint-disable-next-line @next/next/no-img-element -- proxied, already resized
                        <img
                            src={`/api/collections/image/${item.cover}`}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                        />
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-lg font-semibold">
                            {item.title}
                        </h3>
                        {item.top_rank && (
                            <span className="flex items-center gap-1 rounded-full bg-yellow-500/15 px-2 py-0.5 text-xs text-yellow-800 dark:text-yellow-300">
                                <Star className="h-3 w-3" /> Top {item.top_rank}
                            </span>
                        )}
                        <span
                            className={`rounded-full px-2 py-0.5 text-xs ${PUBLICATION_STYLE[item.status]}`}
                        >
                            {item.status}
                        </span>
                        {item.source && (
                            <span className="flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-xs text-sky-800 dark:text-sky-300">
                                <RefreshCw className="h-3 w-3" />{" "}
                                {item.source === "mal" ? "MAL" : "Steam"}
                            </span>
                        )}
                        {item.progress_locked && (
                            <span
                                className="flex items-center gap-1 rounded-full bg-gray-500/15 px-2 py-0.5 text-xs"
                                title="Progress is not changed by the sync"
                            >
                                <Lock className="h-3 w-3" /> locked
                            </span>
                        )}
                    </div>
                    <p className="text-muted mt-1 text-sm">
                        {item.progress.replaceAll("_", " ")}
                        {item.rating != null && ` · ${item.rating}/10`}
                        {item.genres?.length
                            ? ` · ${item.genres.join(", ")}`
                            : ""}
                    </p>
                </div>

                <div className="flex gap-2">
                    <Link
                        href={href}
                        className="text-foreground/80 hover:bg-default-100 hover:text-default-900 rounded-lg p-2 transition-colors"
                        title="Edit"
                    >
                        <Edit className="h-4 w-4" />
                    </Link>
                    <button
                        onClick={() => onDelete(item)}
                        disabled={deleting}
                        className="rounded-lg p-2 text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                        title="Delete"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </Card>
    );
});

export default function ItemsList({
    locale,
    category,
    items,
}: {
    locale: string;
    category: CategoryKey;
    items: ICollectionItem[];
}) {
    const router = useRouter();
    const config = CATEGORIES[category];
    const [deleting, setDeleting] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState("");
    const [progress, setProgress] = useState("");
    const [source, setSource] = useState<SourceFilter>("");
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [limit, setLimit] = useState(PAGE);

    const visible = useMemo(() => {
        const q = fold(query.trim());
        return items.filter(
            (item) =>
                (!q ||
                    fold(item.title).includes(q) ||
                    item.genres?.some((g) => fold(g).includes(q))) &&
                (!status || item.status === status) &&
                (!progress || item.progress === progress) &&
                (source !== "synced" || item.source) &&
                (source !== "manual" || !item.source) &&
                (source !== "locked" || item.progress_locked) &&
                (source !== "no_cover" || !item.cover),
        );
    }, [items, query, status, progress, source]);

    // Ids of items deleted or gone after a refresh are dropped from the selection
    const selectedIds = useMemo(
        () => items.filter((i) => selected.has(i.id)).map((i) => i.id),
        [items, selected],
    );
    const allVisibleSelected =
        visible.length > 0 && visible.every((i) => selected.has(i.id));

    const toggle = useCallback((id: string) => {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    function toggleVisible() {
        setSelected((current) => {
            const next = new Set(current);
            for (const item of visible) {
                if (allVisibleSelected) next.delete(item.id);
                else next.add(item.id);
            }
            return next;
        });
    }

    const handleDelete = useCallback(
        async (item: ICollectionItem) => {
            const synced = item.source
                ? "\n\nIt comes from the sync and will be imported again: archive it to hide it for good."
                : "";
            if (
                !confirm(
                    `Delete "${item.title}"? This cannot be undone.${synced}`,
                )
            )
                return;
            setDeleting(item.id);
            setError(null);
            try {
                const response = await fetch(
                    `/api/collections/${category}/${item.id}`,
                    { method: "DELETE" },
                );
                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));
                    throw new Error(
                        data.error || `Delete failed (${response.status})`,
                    );
                }
                router.refresh();
            } catch (e) {
                setError(e instanceof Error ? e.message : "Delete failed");
            } finally {
                setDeleting(null);
            }
        },
        [category, router],
    );

    if (items.length === 0) {
        return (
            <Card>
                <div className="p-12 text-center">
                    <p className="text-muted">
                        Nothing here yet. Add the first item!
                    </p>
                </div>
            </Card>
        );
    }

    const shown = visible.slice(0, limit);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-48 flex-1">
                    <Search className="text-muted absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setLimit(PAGE);
                        }}
                        placeholder="Search a title or a genre"
                        className={`${INPUT} w-full pl-9`}
                    />
                </div>
                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className={INPUT}
                    aria-label="Publication"
                >
                    <option value="">All publications</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                </select>
                <select
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    className={INPUT}
                    aria-label="Progress"
                >
                    <option value="">All progress</option>
                    {config.progress.map((p) => (
                        <option key={p} value={p}>
                            {p.replaceAll("_", " ")}
                        </option>
                    ))}
                </select>
                <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as SourceFilter)}
                    className={INPUT}
                    aria-label="Other filters"
                >
                    <option value="">Everything</option>
                    {config.sync && (
                        <option value="synced">
                            From{" "}
                            {config.sync === "mal" ? "MyAnimeList" : "Steam"}
                        </option>
                    )}
                    {config.sync && (
                        <option value="manual">Added by hand</option>
                    )}
                    {config.sync && (
                        <option value="locked">Progress locked</option>
                    )}
                    <option value="no_cover">Without a cover</option>
                </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                    <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleVisible}
                        className="accent-primary h-4 w-4"
                    />
                    {allVisibleSelected ? "Unselect" : "Select"} the{" "}
                    {visible.length} item{visible.length === 1 ? "" : "s"} shown
                </label>
                <span className="text-muted">
                    {visible.length} of {items.length}
                    {selectedIds.length > 0 &&
                        ` · ${selectedIds.length} selected`}
                </span>
            </div>

            {selectedIds.length > 0 && (
                <BulkPanel
                    category={category}
                    ids={selectedIds}
                    onClear={() => setSelected(new Set())}
                    onDone={(message) => {
                        setNotice(message);
                        router.refresh();
                    }}
                />
            )}

            {notice && (
                <div className="flex items-center justify-between rounded-lg bg-green-500/10 px-4 py-3 text-green-700 dark:text-green-300">
                    {notice}
                    <button
                        type="button"
                        onClick={() => setNotice(null)}
                        className="text-sm underline"
                    >
                        OK
                    </button>
                </div>
            )}
            {error && (
                <div className="rounded-lg bg-red-500/10 px-4 py-3 text-red-500">
                    {error}
                </div>
            )}

            {shown.map((item) => (
                <ItemRow
                    key={item.id}
                    item={item}
                    href={`/${locale}/admin/collections/${config.slug}/edit/${item.id}`}
                    selected={selected.has(item.id)}
                    deleting={deleting === item.id}
                    onToggle={toggle}
                    onDelete={handleDelete}
                />
            ))}

            {visible.length > shown.length && (
                <button
                    type="button"
                    onClick={() => setLimit((l) => l + PAGE)}
                    className="border-default-200 hover:bg-default-100 w-full rounded-lg border py-3 text-sm"
                >
                    Show {Math.min(PAGE, visible.length - shown.length)} more (
                    {visible.length - shown.length} hidden)
                </button>
            )}
            {visible.length === 0 && (
                <p className="text-muted py-8 text-center">
                    No item matches these filters.
                </p>
            )}
        </div>
    );
}
