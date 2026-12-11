/**
 * File Name: item-form.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin form of a collection item (create or edit). The fields
 *              follow the category (platform, episodes, chapters...).
 * Copyright (c) 2026 Deslock
 *
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, X } from "lucide-react";
import { Card } from "@/components/card";
import { CATEGORIES, type CategoryKey, type ExtraField } from "@/util/collections-config";
import type { ICollectionItem } from "@/types/directus/ICollectionItem";

const INPUT =
    "border-default-200 bg-default-100 focus:border-primary focus:ring-primary/20 w-full rounded-lg border px-4 py-2 focus:ring-2 focus:outline-none";

const EXTRA_LABELS: Record<ExtraField, { label: string; type: "text" | "number"; placeholder: string }> = {
    platform: { label: "Platform", type: "text", placeholder: "PC, PS5, Switch..." },
    episodes: { label: "Episodes", type: "number", placeholder: "28" },
    chapters: { label: "Chapters", type: "number", placeholder: "1130" },
    seasons: { label: "Seasons", type: "number", placeholder: "4" },
    director: { label: "Director", type: "text", placeholder: "Denis Villeneuve" },
};

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
    return (
        <label className="block">
            <span className="mb-2 block text-sm font-medium">{label}</span>
            {children}
            {hint && <span className="text-muted mt-1 block text-xs">{hint}</span>}
        </label>
    );
}

export default function ItemForm({
    locale,
    category,
    item,
}: {
    locale: string;
    category: CategoryKey;
    item?: ICollectionItem;
}) {
    const router = useRouter();
    const config = CATEGORIES[category];
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [removeCover, setRemoveCover] = useState(false);
    const listUrl = `/${locale}/admin/collections/${config.slug}`;

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        const form = new FormData(event.currentTarget);
        form.set("remove_cover", String(removeCover));
        try {
            const response = await fetch(
                item ? `/api/collections/${category}/${item.id}` : `/api/collections/${category}`,
                { method: item ? "PATCH" : "POST", body: form },
            );
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || `Save failed (${response.status})`);
            }
            router.push(listUrl);
            router.refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Save failed");
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {error && <div className="rounded-lg bg-red-500/10 px-4 py-3 text-red-500">{error}</div>}

            <Card>
                <div className="grid gap-4 p-6 md:grid-cols-2">
                    <div className="md:col-span-2">
                        <Field label="Title *">
                            <input name="title" required maxLength={200} defaultValue={item?.title ?? ""} className={INPUT} />
                        </Field>
                    </div>
                    <Field label="Progress *">
                        <select name="progress" required defaultValue={item?.progress ?? config.progress[0]} className={INPUT}>
                            {config.progress.map((p) => (
                                <option key={p} value={p}>
                                    {p.replaceAll("_", " ")}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Publication" hint="Only published items appear on the site">
                        <select name="status" defaultValue={item?.status ?? "published"} className={INPUT}>
                            <option value="published">published</option>
                            <option value="draft">draft</option>
                            <option value="archived">archived</option>
                        </select>
                    </Field>
                    <Field label="Rating (0 to 10)">
                        <input name="rating" type="number" min={0} max={10} defaultValue={item?.rating ?? ""} className={INPUT} />
                    </Field>
                    <Field label="Top 5 rank" hint="1 to 5: shown in the About page">
                        <select name="top_rank" defaultValue={item?.top_rank ?? ""} className={INPUT}>
                            <option value="">—</option>
                            {[1, 2, 3, 4, 5].map((n) => (
                                <option key={n} value={n}>
                                    {n}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Release year">
                        <input name="release_year" type="number" min={1900} max={2100} defaultValue={item?.release_year ?? ""} className={INPUT} />
                    </Field>
                    {config.extras.map((extra) => (
                        <Field key={extra} label={EXTRA_LABELS[extra].label}>
                            <input
                                name={extra}
                                type={EXTRA_LABELS[extra].type}
                                min={EXTRA_LABELS[extra].type === "number" ? 0 : undefined}
                                placeholder={EXTRA_LABELS[extra].placeholder}
                                defaultValue={(item?.[extra] as string | number | null | undefined) ?? ""}
                                className={INPUT}
                            />
                        </Field>
                    ))}
                    <Field label="Sort" hint="Lower first; then by title">
                        <input name="sort" type="number" min={0} defaultValue={item?.sort ?? ""} className={INPUT} />
                    </Field>
                </div>
            </Card>

            {config.sync && (
                <Card>
                    <div className="grid gap-4 p-6 md:grid-cols-2">
                        <h3 className="text-lg font-semibold md:col-span-2">
                            Synchronization ({config.sync === "steam" ? "Steam" : "MyAnimeList"})
                        </h3>
                        <Field
                            label={config.sync === "steam" ? "Steam app id" : "MyAnimeList id"}
                            hint="Links this item to its entry; filled in by the synchronization"
                        >
                            <input
                                name="external_id"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={20}
                                defaultValue={item?.external_id ?? ""}
                                className={INPUT}
                            />
                        </Field>
                        <div className="space-y-2 text-sm">
                            <label className="flex items-center gap-2">
                                <input type="checkbox" name="progress_locked" defaultChecked={item?.progress_locked ?? false} />
                                Keep my progress (the synchronization never changes it)
                            </label>
                            {config.sync === "steam" && (
                                <p className="text-muted text-xs">
                                    Steam only knows play time: &quot;completed&quot; and &quot;dropped&quot; are always kept.
                                </p>
                            )}
                            {item?.playtime_minutes != null && (
                                <p className="text-muted">Play time: {Math.round(item.playtime_minutes / 60)} h</p>
                            )}
                            {item?.synced_at && (
                                <p className="text-muted">Last change by the synchronization: {item.synced_at.slice(0, 10)}</p>
                            )}
                        </div>
                    </div>
                </Card>
            )}

            <Card>
                <div className="grid gap-4 p-6 md:grid-cols-2">
                    <h3 className="text-lg font-semibold">English</h3>
                    <h3 className="hidden text-lg font-semibold md:block">Français</h3>
                    <Field label="Genres" hint="Comma separated">
                        <input name="genres" defaultValue={item?.genres?.join(", ") ?? ""} className={INPUT} placeholder="Action RPG, Open World" />
                    </Field>
                    <Field label="Genres (FR)" hint="Empty: the English genres are used">
                        <input name="genres_fr" defaultValue={item?.genres_fr?.join(", ") ?? ""} className={INPUT} placeholder="Action RPG, Monde ouvert" />
                    </Field>
                    <Field label="Review">
                        <textarea name="note" rows={4} defaultValue={item?.note ?? ""} className={INPUT} />
                    </Field>
                    <Field label="Review (FR)">
                        <textarea name="note_fr" rows={4} defaultValue={item?.note_fr ?? ""} className={INPUT} />
                    </Field>
                    <Field label="Progress detail" hint="Shown in 'Currently' on the About page">
                        <input name="progress_note" maxLength={300} defaultValue={item?.progress_note ?? ""} className={INPUT} placeholder="Chapter 1130" />
                    </Field>
                    <Field label="Progress detail (FR)">
                        <input name="progress_note_fr" maxLength={300} defaultValue={item?.progress_note_fr ?? ""} className={INPUT} placeholder="Chapitre 1130" />
                    </Field>
                </div>
            </Card>

            <Card>
                <div className="flex flex-wrap items-center gap-6 p-6">
                    {item?.cover && !removeCover && (
                        // eslint-disable-next-line @next/next/no-img-element -- proxied, already resized
                        <img src={`/api/collections/image/${item.cover}`} alt="" className="h-32 w-24 rounded-md object-cover" />
                    )}
                    <div className="flex-1 space-y-2">
                        <Field label="Cover" hint="PNG, JPEG, WebP, AVIF or GIF, 10 MB max">
                            <input name="cover" type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" className={INPUT} />
                        </Field>
                        {item?.cover && (
                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" checked={removeCover} onChange={(e) => setRemoveCover(e.target.checked)} />
                                Remove the current cover
                            </label>
                        )}
                    </div>
                </div>
            </Card>

            <div className="flex justify-end gap-3">
                <button
                    type="button"
                    onClick={() => router.push(listUrl)}
                    className="border-default-200 text-foreground/80 hover:bg-default-100 flex items-center gap-2 rounded-lg border px-4 py-2 font-medium transition-colors"
                >
                    <X className="h-4 w-4" /> Cancel
                </button>
                <button
                    type="submit"
                    disabled={saving}
                    className="bg-primary hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 font-medium text-white transition-colors disabled:opacity-50"
                >
                    <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save"}
                </button>
            </div>
        </form>
    );
}
