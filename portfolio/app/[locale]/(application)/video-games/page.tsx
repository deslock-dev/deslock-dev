import { Metadata } from "next";
import CategoryPage from "@/components/collections/CategoryPage";

export const metadata: Metadata = {
    title: "Video Games",
    description: "Deslock's video game collection — games played, completed, and on the backlog.",
};

/** Directus content: rebuilt at most every 5 minutes, or right after an admin change. */
export const revalidate = 300;

export default async function VideoGamesPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    return <CategoryPage category="video_games" locale={locale} />;
}
