/**
 * File Name: home-client.tsx
 * Author: Deslock
 * Creation Date: 5/1/2026
 * Description: This is the home-client.tsx
 * Copyright (c) 2026 Deslock
 * Version: 1.0.0
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the 'Software'), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

"use client";

import React from "react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import CategoryIcon from "@/components/collections/CategoryIcon";
import type { CategoryKey } from "@/util/collections-config";

export default function HomeClient() {
    const { t, locale } = useTranslation();

    const navigation = [
        { name: t("common.about"), href: `/${locale}/about` },
        { name: t("home.nav.games"), href: `/${locale}/video-games` },
        { name: t("home.nav.anime"), href: `/${locale}/anime` },
        { name: t("home.nav.manga"), href: `/${locale}/manga` },
        { name: t("home.nav.series"), href: `/${locale}/series` },
        { name: t("home.nav.films"), href: `/${locale}/films` },
        { name: t("common.blog"), href: `/${locale}/blog` },
        { name: t("common.contact"), href: `/${locale}/contact` },
    ];

    const categories: { key: CategoryKey; label: string }[] = [
        { key: "video_games", label: t("home.nav.games") },
        { key: "anime", label: t("home.nav.anime") },
        { key: "manga", label: t("home.nav.manga") },
        { key: "series", label: t("home.nav.series") },
        { key: "films", label: t("home.nav.films") },
    ];

    return (
        <main className="flex h-screen flex-col items-center justify-center">
            {/* Skip to main content link for screen readers */}
            <a
                href="#main-content"
                className="bg-primary sr-only z-50 rounded-md px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-4 focus:left-4"
                aria-label={t("home.skipToContent")}
            >
                {t("home.skipToContent")}
            </a>

            {/* Navigation */}
            <nav
                className="animate-fade-in my-16"
                role="navigation"
                aria-label={t("home.navigationLabel")}
            >
                <ul className="flex flex-wrap items-center justify-center gap-4 px-4">
                    {navigation.map((item) => (
                        <li key={item.href}>
                            <Link
                                href={item.href}
                                className="text-primary-700 hover:text-primary focus:text-primary focus:ring-offset-background rounded-md px-3 py-2 text-sm transition-all duration-500 hover:scale-110 focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:outline-none dark:text-purple-200/80 dark:hover:text-white dark:focus:text-white"
                                aria-label={t("home.navigateTo").replace(
                                    "{page}",
                                    item.name,
                                )}
                            >
                                {item.name}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            {/* Decorative lines */}
            <div
                className="animate-fade-left hidden h-px w-screen bg-linear-to-r from-blue-500/0 via-purple-500/50 to-blue-500/0 md:block"
                aria-hidden="true"
            />

            {/* Main title */}
            <div id="main-content">
                <h1 className="font-display animate-title z-10 cursor-default bg-linear-to-b from-purple-400 via-purple-600 to-blue-600 bg-clip-text text-4xl whitespace-nowrap text-transparent duration-1000 sm:text-6xl md:text-9xl dark:from-purple-200 dark:via-purple-400 dark:to-blue-400">
                    Deslock
                </h1>
            </div>

            <div
                className="animate-fade-right hidden h-px w-screen bg-linear-to-r from-blue-500/0 via-purple-500/50 to-blue-500/0 md:block"
                aria-hidden="true"
            />

            {/* Subtitle */}
            <div className="animate-fade-in my-16 text-center">
                <h2 className="neon-text text-primary-700 text-sm dark:text-purple-200/80">
                    {t("home.tagline")}
                </h2>
                <p className="text-muted mt-4 flex flex-wrap items-center justify-center gap-3 text-xs">
                    {categories.map(({ key, label }, i) => (
                        <React.Fragment key={key}>
                            {i > 0 && (
                                <span
                                    className="text-blue-500/50"
                                    aria-hidden="true"
                                >
                                    |
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5">
                                <CategoryIcon category={key} className="h-3.5 w-3.5" />
                                {label}
                            </span>
                        </React.Fragment>
                    ))}
                </p>
            </div>
        </main>
    );
}
