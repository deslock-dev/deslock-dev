/**
 * File Name: route.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Cover images of the collections (proxied from Directus, resized)
 * Copyright (c) 2026 Deslock
 *
 */

import { NextRequest } from "next/server";
import { proxyDirectusAsset } from "@/util/directus-asset";

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const { id } = await params;
    return proxyDirectusAsset(id, {
        kind: "image",
        label: "API/collections/image",
        transform: { width: 600, format: "webp", quality: 80 },
    });
}
