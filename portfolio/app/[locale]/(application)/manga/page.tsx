import { Metadata } from "next";
import CategoryPage from "@/components/collections/CategoryPage";

export const metadata: Metadata = {
    title: "Manga",
    description: "Deslock's manga collection — reading, completed, and plan to read.",
};

/** Directus content: rebuilt at most every 5 minutes, or right after an admin change. */
export const revalidate = 300;

export default async function MangaPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    return <CategoryPage category="manga" locale={locale} />;
}
