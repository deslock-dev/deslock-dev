/**
 * File Name: CategoryPage.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Server part of a category page: reads the published items from
 *              Directus and hands them to the client view.
 * Copyright (c) 2026 Deslock
 *
 */

import CategoryPageClient from "@/components/collections/CategoryPageClient";
import { getCollection } from "@/util/collections";
import type { CategoryKey } from "@/util/collections-config";
import { defaultLocale, isLocale } from "@/util/i18n";

export default async function CategoryPage({
    category,
    locale,
}: {
    category: CategoryKey;
    locale: string;
}) {
    const items = await getCollection(category, isLocale(locale) ? locale : defaultLocale);
    return <CategoryPageClient categoryKey={category} items={items} />;
}
