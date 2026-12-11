/**
 * File Name: items-list.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin list of a collection: cover, title, progress, rating,
 *              publication; edit and delete
 * Copyright (c) 2026 Deslock
 *
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit, Lock, RefreshCw, Star, Trash2 } from "lucide-react";
import { Card } from "@/components/card";
import { CATEGORIES, type CategoryKey } from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";

const PUBLICATION_STYLE: Record<ICollectionItem["status"], string> = {
    published: "bg-green-500/15 text-green-800 dark:text-green-300",
    draft: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    archived: "bg-gray-500/15 text-gray-800 dark:text-gray-300",
};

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
    const [deleting, setDeleting] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const slug = CATEGORIES[category].slug;

    const handleDelete = async (item: ICollectionItem) => {
        if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
        setDeleting(item.id);
        setError(null);
        try {
            const response = await fetch(`/api/collections/${category}/${item.id}`, { method: "DELETE" });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || `Delete failed (${response.status})`);
            }
            router.refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Delete failed");
        } finally {
            setDeleting(null);
        }
    };

    if (items.length === 0) {
        return (
            <Card>
                <div className="p-12 text-center">
                    <p className="text-muted">Nothing here yet. Add the first item!</p>
                </div>
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {error && <div className="rounded-lg bg-red-500/10 px-4 py-3 text-red-500">{error}</div>}
            {items.map((item) => (
                <Card key={item.id}>
                    <div className="flex items-center gap-4 p-4">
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
                                <h3 className="truncate text-lg font-semibold">{item.title}</h3>
                                {item.top_rank && (
                                    <span className="flex items-center gap-1 rounded-full bg-yellow-500/15 px-2 py-0.5 text-xs text-yellow-800 dark:text-yellow-300">
                                        <Star className="h-3 w-3" /> Top {item.top_rank}
                                    </span>
                                )}
                                <span className={`rounded-full px-2 py-0.5 text-xs ${PUBLICATION_STYLE[item.status]}`}>
                                    {item.status}
                                </span>
                                {item.source && (
                                    <span className="flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-xs text-sky-800 dark:text-sky-300">
                                        <RefreshCw className="h-3 w-3" /> {item.source === "mal" ? "MAL" : "Steam"}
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
                                {item.genres?.length ? ` · ${item.genres.join(", ")}` : ""}
                            </p>
                        </div>

                        <div className="flex gap-2">
                            <Link
                                href={`/${locale}/admin/collections/${slug}/edit/${item.id}`}
                                className="text-foreground/80 hover:bg-default-100 hover:text-default-900 rounded-lg p-2 transition-colors"
                                title="Edit"
                            >
                                <Edit className="h-4 w-4" />
                            </Link>
                            <button
                                onClick={() => handleDelete(item)}
                                disabled={deleting === item.id}
                                className="rounded-lg p-2 text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                                title="Delete"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                </Card>
            ))}
        </div>
    );
}
