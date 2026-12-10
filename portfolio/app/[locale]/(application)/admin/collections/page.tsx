/**
 * File Name: page.tsx
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Admin of the collections: first category by default
 * Copyright (c) 2026 Deslock
 *
 */

import { redirect } from "next/navigation";
import { CATEGORIES } from "@/util/collections-config";

export default async function AdminCollectionsPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    redirect(`/${locale}/admin/collections/${CATEGORIES.video_games.slug}`);
}
