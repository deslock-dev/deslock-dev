import { describe, expect, it } from "vitest";
import { applyGenreChange, parseBulkEdit, ValidationError } from "@/util/collections-admin";

const A = "4db287fb-b787-44eb-b46f-1d632259b6df";
const B = "9c1e2a3b-1111-4222-8333-444455556666";

describe("parseBulkEdit", () => {
    it("keeps only the fields asked for", () => {
        const edit = parseBulkEdit("video_games", {
            ids: [A, B, A],
            status: "published",
            progress_locked: true,
            platform: " PC ",
            add_genres: "Indie, Roguelike, Indie",
        });
        expect(edit.ids).toEqual([A, B]);
        expect(edit.set).toEqual({ status: "published", progress_locked: true, platform: "PC" });
        expect(edit.genres).toEqual({ add: ["Indie", "Roguelike"], remove: [] });
    });

    it("clears a rating or a platform", () => {
        expect(parseBulkEdit("video_games", { ids: [A], rating: null, platform: "" }).set).toEqual({
            rating: null,
            platform: null,
        });
    });

    it("rejects what does not belong to the category", () => {
        expect(() => parseBulkEdit("anime", { ids: [A], progress: "playing" })).toThrow(ValidationError);
        expect(() => parseBulkEdit("films", { ids: [A], progress_locked: true })).toThrow(/not synchronized/);
        expect(() => parseBulkEdit("anime", { ids: [A], platform: "PC" })).toThrow(/no platform/);
        expect(() => parseBulkEdit("anime", { ids: [A], status: "deleted" })).toThrow(/status/);
        expect(() => parseBulkEdit("anime", { ids: [A], rating: 11 })).toThrow(/rating/);
    });

    it("rejects bad ids and empty changes", () => {
        expect(() => parseBulkEdit("anime", { ids: [], status: "draft" })).toThrow(/at least one/);
        expect(() => parseBulkEdit("anime", { ids: ["../users"], status: "draft" })).toThrow(/invalid item id/);
        expect(() => parseBulkEdit("anime", { ids: [A] })).toThrow(/nothing to change/);
        expect(() => parseBulkEdit("anime", null)).toThrow(ValidationError);
    });
});

describe("applyGenreChange", () => {
    it("adds and removes, case-insensitive, without duplicates", () => {
        expect(applyGenreChange(["Action", "RPG"], { add: ["rpg", "Indie"], remove: ["action"] })).toEqual([
            "RPG",
            "Indie",
        ]);
        expect(applyGenreChange(null, { add: ["Indie"], remove: [] })).toEqual(["Indie"]);
        // Both added and removed: added
        expect(applyGenreChange(["Indie"], { add: ["Indie"], remove: ["Indie"] })).toEqual(["Indie"]);
    });
});
