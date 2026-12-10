/**
 * File Name: route.ts
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Update or delete an item of a collection (signed-in admin only)
 * Copyright (c) 2026 Deslock
 *
 */

import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuthToken } from "@/app/[locale]/(application)/admin/auth";
import { isCategoryKey, type CategoryKey } from "@/util/collections-config";
import { isDirectusId } from "@/util/directus-asset";
import {
    ValidationError,
    adminDeleteItem,
    adminUpdateItem,
    directusError,
    parseItemForm,
    uploadCover,
} from "@/util/collections-admin";

type Params = { params: Promise<{ category: string; id: string }> };

async function target(params: Params["params"]): Promise<
    { token: string; category: CategoryKey; id: string } | NextResponse
> {
    const token = await getAuthToken();
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { category, id } = await params;
    if (!isCategoryKey(category)) return NextResponse.json({ error: "Unknown category" }, { status: 404 });
    if (!isDirectusId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    return { token, category, id };
}

export async function PATCH(request: NextRequest, { params }: Params) {
    const t = await target(params);
    if (t instanceof NextResponse) return t;

    try {
        const form = await request.formData();
        const payload = parseItemForm(t.category, form);
        const cover = await uploadCover(form, t.token);
        if (cover) payload.cover = cover;
        const item = await adminUpdateItem(t.category, t.id, payload, t.token);
        // The category pages and the About page show the change at once
        revalidatePath("/", "layout");
        return NextResponse.json({ success: true, data: item });
    } catch (error) {
        if (error instanceof ValidationError) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }
        const { status, message } = directusError(error);
        console.error(`[API/collections] update ${t.category}/${t.id}: ${message}`);
        return NextResponse.json({ error: message }, { status });
    }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
    const t = await target(params);
    if (t instanceof NextResponse) return t;

    try {
        await adminDeleteItem(t.category, t.id, t.token);
        // The category pages and the About page show the change at once
        revalidatePath("/", "layout");
        return NextResponse.json({ success: true });
    } catch (error) {
        const { status, message } = directusError(error);
        console.error(`[API/collections] delete ${t.category}/${t.id}: ${message}`);
        return NextResponse.json({ error: message }, { status });
    }
}
