/**
 * File Name: [category]/edit/[id]/page.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin: edit an item of a collection
 * Copyright (c) 2026 Deslock
 *
 */

import { notFound } from "next/navigation";
import ItemForm from "../../../item-form";
import { CATEGORY_LABELS } from "../../../category-tabs";
import { getAuthToken } from "../../../../auth";
import { categoryBySlug } from "@/util/collections-config";
import { adminReadItem } from "@/util/collections-admin";
import { isDirectusId } from "@/util/directus-asset";

export default async function EditItemPage({
    params,
}: {
    params: Promise<{ locale: string; category: string; id: string }>;
}) {
    const { locale, category: slug, id } = await params;
    const category = categoryBySlug(slug);
    if (!category || !isDirectusId(id)) notFound();

    const item = await adminReadItem(category, id, (await getAuthToken()) ?? "");
    if (!item) notFound();

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold">Edit: {item.title}</h1>
            <p className="text-muted">{CATEGORY_LABELS[category]}</p>
            <ItemForm locale={locale} category={category} item={item} />
        </div>
    );
}
