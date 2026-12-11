/**
 * File Name: [category]/page.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin list of one collection (drafts included)
 * Copyright (c) 2026 Deslock
 *
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { getAuthToken } from "../../auth";
import CategoryTabs, { CATEGORY_LABELS } from "../category-tabs";
import ItemsList from "../items-list";
import SyncPanel from "../sync-panel";
import { CATEGORIES, categoryBySlug } from "@/util/collections-config";
import { adminListItems, directusError } from "@/util/collections-admin";

export default async function AdminCategoryPage({
    params,
}: {
    params: Promise<{ locale: string; category: string }>;
}) {
    const { locale, category: slug } = await params;
    const category = categoryBySlug(slug);
    if (!category) notFound();

    const token = (await getAuthToken()) ?? "";
    let items: Awaited<ReturnType<typeof adminListItems>> = [];
    let error: string | null = null;
    try {
        items = await adminListItems(category, token);
    } catch (e) {
        error = directusError(e).message;
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold">Collections</h1>
                    <p className="text-muted mt-1">
                        {CATEGORY_LABELS[category]}: {items.length} item{items.length === 1 ? "" : "s"}
                    </p>
                </div>
                <Link
                    href={`/${locale}/admin/collections/${slug}/new`}
                    className="bg-primary hover:bg-primary/90 flex items-center gap-2 rounded-lg px-4 py-2 font-medium text-white transition-colors"
                >
                    <Plus className="h-5 w-5" />
                    New item
                </Link>
            </div>

            <CategoryTabs locale={locale} active={category} />

            {CATEGORIES[category].sync && <SyncPanel source={CATEGORIES[category].sync} />}

            {error ? (
                <div className="rounded-lg bg-red-500/10 px-4 py-3 text-red-500">
                    Error loading the collection: {error}
                </div>
            ) : (
                <ItemsList locale={locale} category={category} items={items} />
            )}
        </div>
    );
}
