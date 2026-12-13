"use client";

import { useState, useMemo } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import CategoryIcon from "@/components/collections/CategoryIcon";
import CollectionCard from "@/components/collections/CollectionCard";
import { CATEGORIES, type CategoryKey, type CollectionItem } from "@/util/collections-config";

interface CategoryPageClientProps {
    categoryKey: CategoryKey;
    /** Published items, read from Directus by the server */
    items: CollectionItem[];
}

/** Items shown at first, and added by "Show more". */
const PAGE_SIZE = 48;

export default function CategoryPageClient({
    categoryKey,
    items,
}: CategoryPageClientProps) {
    const { t } = useTranslation();
    const { progress: relevantStatuses } = CATEGORIES[categoryKey];
    const [activeStatus, setActiveStatus] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<"default" | "rating" | "title">(
        "default",
    );
    // A synced library has hundreds of items: they are shown a page at a time
    const [limit, setLimit] = useState(PAGE_SIZE);
    const [lastFilters, setLastFilters] = useState({ activeStatus, searchQuery, sortBy });
    if (
        lastFilters.activeStatus !== activeStatus ||
        lastFilters.searchQuery !== searchQuery ||
        lastFilters.sortBy !== sortBy
    ) {
        // Another filter or sort: back to the first page
        setLastFilters({ activeStatus, searchQuery, sortBy });
        setLimit(PAGE_SIZE);
    }

    // Build status labels
    const statusLabels: Record<string, string> = {};
    relevantStatuses.forEach((key) => {
        statusLabels[key] = t(`collections.status.${key}` as any);
    });

    // Filter + sort
    const filteredItems = useMemo(() => {
        let result = items.filter((item) => {
            if (activeStatus !== "all" && item.status !== activeStatus)
                return false;
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                const matchesTitle = item.title.toLowerCase().includes(q);
                const matchesGenre = item.genre.some((g) =>
                    g.toLowerCase().includes(q),
                );
                const matchesNote = item.note?.toLowerCase().includes(q);
                const matchesExtra = [item.platform, item.director]
                    .filter(Boolean)
                    .some((v) => v!.toLowerCase().includes(q));
                if (!matchesTitle && !matchesGenre && !matchesNote && !matchesExtra)
                    return false;
            }
            return true;
        });

        if (sortBy === "rating") {
            result = [...result].sort(
                (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
            );
        } else if (sortBy === "title") {
            result = [...result].sort((a, b) => a.title.localeCompare(b.title));
        }

        return result;
    }, [items, activeStatus, searchQuery, sortBy]);

    // Count by status
    const statusCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        items.forEach((item) => {
            counts[item.status] = (counts[item.status] || 0) + 1;
        });
        return counts;
    }, [items]);

    const categoryName = t(`collections.category.${categoryKey}` as any);

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-purple-500/20 bg-purple-900/10 dark:border-purple-400/20 dark:bg-purple-950/30">
                    <CategoryIcon category={categoryKey} className="h-7 w-7 text-purple-600 dark:text-purple-300" />
                </span>
                <div>
                    <h1 className="font-display bg-linear-to-r from-purple-600 via-purple-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent md:text-4xl dark:from-purple-300 dark:via-purple-400 dark:to-blue-400">
                        {categoryName}
                    </h1>
                    <p className="mt-1 text-sm text-purple-700 dark:text-purple-400/60">
                        {items.length}{" "}
                        {items.length === 1
                            ? t("collections.item")
                            : t("collections.items")}
                    </p>
                </div>
            </div>

            {/* Search + Sort Row */}
            <div className="flex flex-col gap-4 sm:flex-row">
                <div className="relative flex-1">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t(
                            "collections.filters.search_placeholder",
                        )}
                        className="w-full rounded-xl border border-purple-500/20 bg-purple-900/10 px-4 py-3 text-sm text-purple-900 placeholder-purple-500/80 backdrop-blur-sm transition-all duration-300 focus:border-blue-400/50 focus:shadow-[0_0_15px_rgba(59,130,246,0.2)] focus:outline-none dark:border-purple-400/20 dark:bg-purple-950/30 dark:text-purple-100 dark:placeholder-purple-400/50"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery("")}
                            className="absolute top-1/2 right-3 -translate-y-1/2 text-purple-700 hover:text-purple-800 dark:text-purple-400/50 dark:hover:text-purple-300"
                            aria-label={t("collections.filters.clear_search")}
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
                <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="rounded-xl border border-purple-500/20 bg-purple-900/10 px-4 py-3 text-sm text-purple-800 backdrop-blur-sm transition-all duration-300 focus:border-purple-400/50 focus:outline-none dark:border-purple-400/20 dark:bg-purple-950/30 dark:text-purple-300"
                >
                    <option value="default">
                        {t("collections.sort.default")}
                    </option>
                    <option value="rating">
                        {t("collections.sort.rating")}
                    </option>
                    <option value="title">{t("collections.sort.title")}</option>
                </select>
            </div>

            {/* Status Tabs */}
            <div className="flex flex-wrap gap-2">
                <button
                    onClick={() => setActiveStatus("all")}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 ${
                        activeStatus === "all"
                            ? "text-primary-800 border border-purple-400/50 bg-purple-600/30 shadow-[0_0_15px_rgba(99,102,241,0.3)] dark:text-white"
                            : "border border-purple-500/20 bg-purple-900/10 text-purple-800 hover:border-blue-500/40 hover:text-purple-900 dark:text-purple-300/80 dark:hover:text-purple-200"
                    }`}
                >
                    {t("collections.filters.all")} ({items.length})
                </button>
                {relevantStatuses.map((statusKey) => {
                    const count = statusCounts[statusKey] || 0;
                    if (count === 0) return null;
                    return (
                        <button
                            key={statusKey}
                            onClick={() => setActiveStatus(statusKey)}
                            className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 ${
                                activeStatus === statusKey
                                    ? "border border-blue-400/50 bg-blue-600/20 text-blue-800 dark:text-blue-300"
                                    : "border border-purple-500/15 bg-purple-900/5 text-purple-700 hover:text-purple-800 dark:text-purple-400/60 dark:hover:text-purple-300"
                            }`}
                        >
                            {statusLabels[statusKey]} ({count})
                        </button>
                    );
                })}
                {(activeStatus !== "all" || searchQuery) && (
                    <button
                        onClick={() => {
                            setActiveStatus("all");
                            setSearchQuery("");
                        }}
                        className="ml-auto text-xs text-purple-700 underline transition-colors hover:text-purple-800 dark:text-purple-400/60 dark:hover:text-purple-300"
                    >
                        {t("collections.filters.reset")}
                    </button>
                )}
            </div>

            {/* Results count */}
            <p className="text-sm text-purple-700 dark:text-purple-400/60">
                {filteredItems.length}{" "}
                {filteredItems.length === 1
                    ? t("collections.item")
                    : t("collections.items")}
                {activeStatus !== "all" || searchQuery
                    ? ` ${t("collections.filtered")}`
                    : ""}
            </p>

            {/* Grid */}
            {filteredItems.length === 0 ? (
                <div className="py-20 text-center">
                    <p className="text-lg text-purple-700 dark:text-purple-400/50">
                        {t("collections.no_items")}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredItems.slice(0, limit).map((item) => (
                        <CollectionCard
                            key={item.id}
                            item={item}
                            statusLabels={statusLabels}
                        />
                    ))}
                </div>
            )}

            {filteredItems.length > limit && (
                <div className="flex justify-center">
                    <button
                        type="button"
                        onClick={() => setLimit((l) => l + PAGE_SIZE)}
                        className="rounded-full border border-purple-500/30 bg-purple-900/10 px-6 py-2.5 text-sm font-medium text-purple-800 transition-all duration-300 hover:border-blue-500/50 hover:bg-purple-900/20 dark:text-purple-200"
                    >
                        {t("collections.show_more").replace(
                            "{count}",
                            String(filteredItems.length - limit),
                        )}
                    </button>
                </div>
            )}
        </div>
    );
}
