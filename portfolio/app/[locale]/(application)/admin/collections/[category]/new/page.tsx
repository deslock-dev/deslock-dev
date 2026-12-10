/**
 * File Name: [category]/new/page.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin: new item of a collection
 * Copyright (c) 2026 Deslock
 *
 */

import { notFound } from "next/navigation";
import ItemForm from "../../item-form";
import { CATEGORY_LABELS } from "../../category-tabs";
import { categoryBySlug } from "@/util/collections-config";

export default async function NewItemPage({
    params,
}: {
    params: Promise<{ locale: string; category: string }>;
}) {
    const { locale, category: slug } = await params;
    const category = categoryBySlug(slug);
    if (!category) notFound();

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold">New item: {CATEGORY_LABELS[category]}</h1>
            <ItemForm locale={locale} category={category} />
        </div>
    );
}
