/**
 * File Name: category-tabs.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: One tab per category in the admin
 * Copyright (c) 2026 Deslock
 *
 */

import Link from "next/link";
import CategoryIcon from "@/components/collections/CategoryIcon";
import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from "@/util/collections-config";

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
    video_games: "Video games",
    anime: "Anime",
    manga: "Manga",
    series: "Series",
    films: "Films",
};

export default function CategoryTabs({ locale, active }: { locale: string; active: CategoryKey }) {
    return (
        <div className="flex flex-wrap gap-2">
            {CATEGORY_KEYS.map((key) => (
                <Link
                    key={key}
                    href={`/${locale}/admin/collections/${CATEGORIES[key].slug}`}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                        key === active
                            ? "bg-primary text-white"
                            : "border-default-200 bg-default-100 text-foreground/80 hover:bg-default-200 border"
                    }`}
                >
                    <CategoryIcon category={key} />
                    {CATEGORY_LABELS[key]}
                </Link>
            ))}
        </div>
    );
}
