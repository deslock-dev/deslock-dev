"use client";

import { useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { CATEGORIES, CATEGORY_KEYS, type CollectionsOverview } from "@/util/collections-config";

export default function TopFive({ topFive }: { topFive: CollectionsOverview["topFive"] }) {
    const { t } = useTranslation();
    // Only the categories that have a ranking
    const categories = CATEGORY_KEYS.filter((key) => topFive[key]?.length).map((key) => ({
        key,
        icon: CATEGORIES[key].icon,
        category: t(`collections.category.${key}` as any),
        items: topFive[key],
    }));
    const [activeTab, setActiveTab] = useState(0);

    if (categories.length === 0) {
        return <p className="text-muted text-sm">{t("about.content.top_five.empty")}</p>;
    }

    return (
        <div>
            {/* Category Tabs */}
            <div className="mb-4 flex flex-wrap gap-2">
                {categories.map((cat, index) => (
                    <button
                        key={cat.key}
                        onClick={() => setActiveTab(index)}
                        className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-300 ${
                            activeTab === index
                                ? "border border-purple-400/50 bg-purple-600/30 text-primary-800 shadow-[0_0_15px_rgba(99,102,241,0.3)] dark:text-white"
                                : "border border-purple-500/20 bg-purple-900/10 text-purple-800 hover:border-blue-500/40 hover:text-purple-900 dark:text-purple-300/80 dark:hover:text-purple-200"
                        }`}
                    >
                        <span className="mr-1">{cat.icon}</span>
                        {cat.category}
                    </button>
                ))}
            </div>

            {/* Active Category List */}
            <div className="space-y-2">
                {categories[activeTab]?.items.map(
                    (item, index) => (
                        <div
                            key={item.id}
                            className="flex items-center gap-3 rounded-lg border border-purple-500/10 bg-purple-900/5 p-3 transition-all duration-300 hover:border-blue-500/30 hover:bg-purple-900/15 dark:border-purple-400/10 dark:bg-purple-950/20"
                        >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-purple-500/30 to-blue-500/30 text-sm font-bold text-purple-900 dark:text-purple-200">
                                {index + 1}
                            </span>
                            <span className="font-medium text-purple-900 dark:text-purple-200">
                                {item.title}
                            </span>
                            {index === 0 && (
                                <span
                                    className="ml-auto text-yellow-400"
                                    title="Top pick"
                                >
                                    👑
                                </span>
                            )}
                        </div>
                    ),
                )}
            </div>
        </div>
    );
}
