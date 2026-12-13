/**
 * File Name: route.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Create an item of a collection, or change several at once
 *              (signed-in admin only)
 * Copyright (c) 2026 Deslock
 *
 */

import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuthToken } from "@/app/[locale]/(application)/admin/auth";
import { isCategoryKey } from "@/util/collections-config";
import {
    ValidationError,
    adminBulkUpdate,
    adminCreateItem,
    directusError,
    parseBulkEdit,
    parseItemForm,
    uploadCover,
} from "@/util/collections-admin";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ category: string }> },
) {
    const token = await getAuthToken();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { category } = await params;
    if (!isCategoryKey(category)) return NextResponse.json({ error: "Unknown category" }, { status: 404 });

    try {
        const form = await request.formData();
        const payload = parseItemForm(category, form);
        const cover = await uploadCover(form, token);
        if (cover) payload.cover = cover;
        const item = await adminCreateItem(category, payload, token);
        // The category pages and the About page show the change at once
        revalidatePath("/", "layout");
        return NextResponse.json({ success: true, data: item });
    } catch (error) {
        if (error instanceof ValidationError) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }
        const { status, message } = directusError(error);
        console.error(`[API/collections] create in ${category}: ${message}`);
        return NextResponse.json({ error: message }, { status });
    }
}

/** Same change on several items: { ids, status?, progress?, progress_locked?, platform?, rating?, add_genres?, ... } */
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ category: string }> },
) {
    const token = await getAuthToken();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { category } = await params;
    if (!isCategoryKey(category)) return NextResponse.json({ error: "Unknown category" }, { status: 404 });

    try {
        const edit = parseBulkEdit(category, await request.json().catch(() => null));
        const updated = await adminBulkUpdate(category, edit, token);
        revalidatePath("/", "layout");
        return NextResponse.json({ success: true, updated });
    } catch (error) {
        if (error instanceof ValidationError) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }
        const { status, message } = directusError(error);
        console.error(`[API/collections] bulk update in ${category}: ${message}`);
        return NextResponse.json({ error: message }, { status });
    }
}
