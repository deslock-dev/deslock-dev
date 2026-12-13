"use client";

import { useTranslation } from "@/hooks/useTranslation";
import CategoryIcon from "@/components/collections/CategoryIcon";
import type { CollectionsOverview } from "@/util/collections-config";

export default function CurrentStatus({ items }: { items: CollectionsOverview["current"] }) {
    const { t } = useTranslation();

    if (items.length === 0) {
        return <p className="text-muted text-sm">{t("about.content.currently.empty")}</p>;
    }

    return (
        <div className="space-y-3">
            {items.map((item) => (
                <div
                    key={`${item.category}-${item.id}`}
                    className="flex items-center gap-3 rounded-lg border border-purple-500/20 bg-purple-900/10 p-3 transition-all duration-300 hover:border-blue-500/40 hover:bg-purple-900/20 dark:border-purple-400/20 dark:bg-purple-950/30"
                >
                    <CategoryIcon
                        category={item.category}
                        className="h-6 w-6 shrink-0 text-purple-600 dark:text-purple-300"
                        label={t(`collections.category.${item.category}` as any)}
                    />
                    <div className="flex-1">
                        <div className="flex items-center gap-2">
                            <span className="font-semibold text-purple-900 dark:text-purple-200">
                                {item.title}
                            </span>
                            <span className="status-pulse inline-block h-2 w-2 rounded-full bg-green-400" />
                        </div>
                        <p className="text-sm text-purple-800 dark:text-purple-400/70">
                            {item.progressNote || t(`collections.status.${item.status}` as any)}
                        </p>
                    </div>
                </div>
            ))}
        </div>
    );
}
