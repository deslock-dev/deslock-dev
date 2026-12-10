import { Metadata } from "next";
import CategoryPage from "@/components/collections/CategoryPage";

export const metadata: Metadata = {
    title: "Films",
    description: "Deslock's film collection — watched, rated, and on the watchlist.",
};

/** Directus content: rebuilt at most every 5 minutes, or right after an admin change. */
export const revalidate = 300;

export default async function FilmsPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    return <CategoryPage category="films" locale={locale} />;
}
