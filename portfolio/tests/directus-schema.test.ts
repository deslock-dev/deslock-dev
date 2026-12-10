import { describe, expect, it } from "vitest";
import { CATEGORIES as SITE, BLOG_COLLECTION, MEDIA_COLLECTION, CATEGORY_KEYS } from "@/util/collections-config";
import { CATEGORIES as DIRECTUS, COLLECTIONS } from "@/directus/schema.mjs";

type Field = { field: string; meta: { options?: { choices?: { value: string }[] } } };
type Collection = { collection: string; fields: Field[] };

describe("directus/schema.mjs", () => {
    it("has the collections the site reads", () => {
        const names = (COLLECTIONS as Collection[]).map((c) => c.collection);
        expect(names).toEqual([...CATEGORY_KEYS.map((key) => SITE[key].collection), BLOG_COLLECTION, MEDIA_COLLECTION]);
    });

    it("offers the progress values and extra fields of each category", () => {
        for (const key of CATEGORY_KEYS) {
            const collection = (COLLECTIONS as Collection[]).find((c) => c.collection === SITE[key].collection)!;
            const progress = collection.fields.find((f) => f.field === "progress")!;
            expect(progress.meta.options?.choices?.map((c) => c.value)).toEqual(SITE[key].progress);
            expect(DIRECTUS[key].extras).toEqual(SITE[key].extras);
            for (const extra of SITE[key].extras) {
                expect(collection.fields.some((f) => f.field === extra)).toBe(true);
            }
        }
    });
});
