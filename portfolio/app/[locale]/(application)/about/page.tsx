/**
 * File Name: page.tsx
 * Author: Deslock
 * Creation Date: 2024
 * Description: page.tsx
 * Copyright (c) 2024 Deslock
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

import { Metadata } from "next";
import AboutClient from "./about-client";
import { getCollectionsOverview } from "@/util/collections";
import { defaultLocale, isLocale } from "@/util/i18n";

export const metadata: Metadata = {
    title: "About",
    description: "Learn about Deslock - Entertainment enthusiast tracking Video Games, Anime, Manga, Series, and Films",
};

/** Directus content: rebuilt at most every 5 minutes, or right after an admin change. */
export const revalidate = 300;

export default async function AboutPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    const overview = await getCollectionsOverview(isLocale(locale) ? locale : defaultLocale);
    return <AboutClient overview={overview} />;
}
