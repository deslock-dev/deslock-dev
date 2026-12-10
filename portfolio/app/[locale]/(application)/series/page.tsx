import { Metadata } from "next";
import CategoryPage from "@/components/collections/CategoryPage";

export const metadata: Metadata = {
    title: "Series",
    description: "Deslock's series collection — watching, completed, and plan to watch.",
};

/** Directus content: rebuilt at most every 5 minutes, or right after an admin change. */
export const revalidate = 300;

export default async function SeriesPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    return <CategoryPage category="series" locale={locale} />;
}
