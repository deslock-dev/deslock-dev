"use client";

import { useTranslation } from "@/hooks/useTranslation";
import CategoryIcon from "@/components/collections/CategoryIcon";
import { CATEGORY_KEYS, type CollectionsOverview } from "@/util/collections-config";

export default function Stats({ stats }: { stats: CollectionsOverview["stats"] }) {
    const { t } = useTranslation();

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORY_KEYS.map((key) => {
                const label = t(`about.content.stats.labels.${key}` as any);
                return (
                    <div
                        key={key}
                        className="neon-glow flex flex-col items-center gap-2 rounded-xl border border-purple-500/20 bg-purple-900/10 p-4 text-center transition-all duration-300 hover:border-blue-400/40 hover:bg-purple-900/20 dark:border-purple-400/20 dark:bg-purple-950/30"
                    >
                        <CategoryIcon category={key} className="h-8 w-8 text-purple-600 dark:text-purple-300" />
                        <span className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-2xl font-bold text-transparent dark:from-purple-300 dark:to-blue-300">
                            {stats[key] ?? 0}
                        </span>
                        <span className="text-xs text-purple-700 dark:text-purple-300/60">
                            {label}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}
