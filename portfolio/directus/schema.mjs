/**
 * File Name: schema.mjs
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Directus collections of the site (one per category, plus the
 *              blog and the gallery), as setup.mjs creates them. The progress
 *              values must match util/collections-config.ts (checked by a test).
 * Copyright (c) 2026 Deslock
 *
 */

/** Every collection, folder, policy and role of the site starts with this. */
export const PREFIX = "deslock";

/** Directus folder of every file of the site (covers, blog images, gallery). */
export const FOLDER_NAME = "Deslock";

/** Collection group shown in the Directus app (no table). */
export const GROUP = `${PREFIX}_site`;

export const POLICY_WEBSITE = "Deslock website";
export const POLICY_ADMIN = "Deslock admin";
export const ROLE_WEBSITE = "Deslock website";
export const ROLE_ADMIN = "Deslock admin";
export const POLICY_SYNC = "Deslock sync";
export const ROLE_SYNC = "Deslock sync";
/** Read-only user whose static token is DIRECTUS_WEBSITE_TOKEN. */
export const WEBSITE_USER = { first_name: "Deslock", last_name: "website" };
/** User whose static token is DIRECTUS_SYNC_TOKEN (Steam and MyAnimeList synchronization). */
export const SYNC_USER = { first_name: "Deslock", last_name: "sync" };

// ---------------------------------------------------------------- field helpers

const choices = (values) => values.map((value) => ({ text: value.replaceAll("_", " "), value }));

const id = () => ({
    field: "id",
    type: "uuid",
    meta: { hidden: true, readonly: true, interface: "input", special: ["uuid"] },
    schema: { is_primary_key: true, length: 36, has_auto_increment: false },
});

const status = (defaultValue) => ({
    field: "status",
    type: "string",
    meta: {
        width: "half",
        interface: "select-dropdown",
        display: "labels",
        options: { choices: choices(["published", "draft", "archived"]) },
        note: "Only published items are shown on the site",
    },
    schema: { default_value: defaultValue, is_nullable: false },
});

const sort = () => ({ field: "sort", type: "integer", meta: { hidden: true, interface: "input" }, schema: {} });

const dateCreated = () => ({
    field: "date_created",
    type: "timestamp",
    meta: { special: ["date-created"], interface: "datetime", readonly: true, hidden: true, width: "half" },
    schema: {},
});

const dateUpdated = () => ({
    field: "date_updated",
    type: "timestamp",
    meta: { special: ["date-updated"], interface: "datetime", readonly: true, hidden: true, width: "half" },
    schema: {},
});

const string = (field, { required = false, width = "half", note, unique = false } = {}) => ({
    field,
    type: "string",
    meta: { interface: "input", width, required, ...(note && { note }) },
    schema: { is_unique: unique },
});

const text = (field, { rich = false } = {}) => ({
    field,
    type: "text",
    meta: { interface: rich ? "input-rich-text-html" : "input-multiline", width: rich ? "full" : "half" },
    schema: {},
});

const integer = (field, { min, max, defaultValue, note } = {}) => ({
    field,
    type: "integer",
    meta: {
        interface: "input",
        width: "half",
        options: { ...(min !== undefined && { min }), ...(max !== undefined && { max }) },
        ...(note && { note }),
    },
    schema: { ...(defaultValue !== undefined && { default_value: defaultValue }) },
});

const select = (field, values, { required = false, note } = {}) => ({
    field,
    type: "string",
    meta: {
        interface: "select-dropdown",
        display: "labels",
        width: "half",
        required,
        options: { choices: choices(values) },
        ...(note && { note }),
    },
    schema: {},
});

const tags = (field) => ({
    field,
    type: "json",
    meta: { interface: "tags", special: ["cast-json"], width: "half" },
    schema: {},
});

const bool = (field, defaultValue, note) => ({
    field,
    type: "boolean",
    meta: { interface: "boolean", special: ["cast-boolean"], width: "half", ...(note && { note }) },
    schema: { default_value: defaultValue },
});

/** File field: setup.mjs adds the relation to directus_files and the upload folder. */
const file = (field, { required = false, image = true } = {}) => ({
    field,
    type: "uuid",
    meta: { interface: image ? "file-image" : "file", special: ["file"], width: "half", required },
    schema: {},
    file: true,
});

// ---------------------------------------------------------------- collections

/**
 * Category collections. `progress` lists the values offered for the category,
 * `extras` its own fields: keep both in step with util/collections-config.ts.
 */
export const CATEGORIES = {
    video_games: {
        icon: "sports_esports",
        progress: ["playing", "played", "completed", "backlog", "dropped"],
        extras: ["platform"],
        sync: "steam",
    },
    anime: {
        icon: "movie",
        progress: ["watching", "completed", "on_hold", "plan_to_watch", "dropped"],
        extras: ["episodes"],
        sync: "mal",
    },
    manga: {
        icon: "menu_book",
        progress: ["reading", "completed", "on_hold", "plan_to_read", "dropped"],
        extras: ["chapters"],
        sync: "mal",
    },
    series: { icon: "tv", progress: ["watching", "completed", "plan_to_watch", "dropped"], extras: ["seasons"] },
    films: { icon: "theaters", progress: ["watched", "plan_to_watch"], extras: ["director"] },
};

/** Fields of a synchronized category (util/sync of the site). */
function syncFields(source) {
    return [
        select("source", [source], { note: "Filled in by the synchronization, or to link an item by hand" }),
        string("external_id", { unique: true, note: source === "steam" ? "Steam app id" : "MyAnimeList id" }),
        {
            field: "synced_at",
            type: "timestamp",
            meta: { interface: "datetime", readonly: true, width: "half" },
            schema: {},
        },
        bool("progress_locked", false, "The synchronization never changes the progress"),
        ...(source === "steam" ? [integer("playtime_minutes", { min: 0, note: "Steam play time" })] : []),
    ];
}

const EXTRA_FIELDS = {
    platform: () => string("platform", { note: "PC, PS5, Switch..." }),
    episodes: () => integer("episodes", { min: 0 }),
    chapters: () => integer("chapters", { min: 0 }),
    seasons: () => integer("seasons", { min: 0 }),
    director: () => string("director"),
};

function categoryCollection(key, { icon, progress, extras, sync }) {
    return {
        collection: `${PREFIX}_${key}`,
        meta: {
            icon,
            note: `Deslock: ${key.replaceAll("_", " ")}`,
            sort_field: "sort",
            archive_field: "status",
            archive_value: "archived",
            unarchive_value: "draft",
            display_template: "{{title}}",
        },
        fields: [
            id(),
            status("draft"),
            sort(),
            dateCreated(),
            dateUpdated(),
            string("title", { required: true, width: "full" }),
            select("progress", progress, { required: true }),
            integer("rating", { min: 0, max: 10, note: "0 to 10" }),
            tags("genres"),
            tags("genres_fr"),
            text("note"),
            text("note_fr"),
            string("progress_note", { note: "Shown in 'Currently' (e.g. Chapter 1130)" }),
            string("progress_note_fr"),
            file("cover"),
            integer("top_rank", { min: 1, max: 5, note: "1 to 5: Top 5 of the About page" }),
            integer("release_year", { min: 1900, max: 2100 }),
            ...extras.map((extra) => EXTRA_FIELDS[extra]()),
            ...(sync ? syncFields(sync) : []),
        ],
    };
}

const blogPosts = {
    collection: `${PREFIX}_blog_posts`,
    meta: {
        icon: "article",
        note: "Deslock: blog",
        sort_field: "sort",
        archive_field: "status",
        archive_value: "archived",
        unarchive_value: "draft",
        display_template: "{{title}}",
    },
    fields: [
        id(),
        status("published"),
        sort(),
        dateCreated(),
        dateUpdated(),
        string("title", { required: true }),
        string("title_fr"),
        string("slug", { required: true, unique: true, note: "URL: /blog/<slug>" }),
        text("excerpt"),
        text("excerpt_fr"),
        text("content", { rich: true }),
        text("content_fr", { rich: true }),
        file("cover_image"),
        integer("reading_time", { min: 1, note: "Minutes" }),
        tags("tags"),
        tags("tags_fr"),
        string("category"),
        string("category_fr"),
        bool("is_featured", false),
    ],
};

const mediaPosts = {
    collection: `${PREFIX}_media_posts`,
    meta: {
        icon: "photo_library",
        note: "Deslock: gallery",
        sort_field: "sort",
        archive_field: "status",
        archive_value: "archived",
        unarchive_value: "draft",
        display_template: "{{title}}",
    },
    fields: [
        id(),
        status("published"),
        sort(),
        dateCreated(),
        dateUpdated(),
        string("title", { required: true }),
        string("title_fr"),
        text("caption"),
        text("caption_fr"),
        file("media", { required: true, image: false }),
        select("media_type", ["image", "video"], { required: true }),
        file("thumbnail"),
        tags("tags"),
        tags("tags_fr"),
        integer("likes", { min: 0, defaultValue: 0 }),
    ],
};

export const COLLECTIONS = [
    ...Object.entries(CATEGORIES).map(([key, config]) => categoryCollection(key, config)),
    blogPosts,
    mediaPosts,
];
