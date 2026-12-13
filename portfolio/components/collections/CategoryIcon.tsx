/**
 * File Name: CategoryIcon.tsx
 * Author: Deslock
 * Creation Date: 13/12/2026
 * Description: Icon of a collection category (Lucide, follows the text color)
 * Copyright (c) 2026 Deslock
 *
 */

import { BookOpen, Clapperboard, Film, Gamepad2, Tv, type LucideIcon } from "lucide-react";
import type { CategoryKey } from "@/util/collections-config";

const ICONS: Record<CategoryKey, LucideIcon> = {
    video_games: Gamepad2,
    anime: Clapperboard,
    manga: BookOpen,
    series: Tv,
    films: Film,
};

export default function CategoryIcon({
    category,
    className = "h-4 w-4",
    label,
}: {
    category: CategoryKey;
    className?: string;
    /** Accessible name; without it the icon is decorative */
    label?: string;
}) {
    const Icon = ICONS[category];
    return label ? (
        <Icon className={className} role="img" aria-label={label} />
    ) : (
        <Icon className={className} aria-hidden="true" />
    );
}
