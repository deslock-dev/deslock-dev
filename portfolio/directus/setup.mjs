#!/usr/bin/env node
/**
 * File Name: setup.mjs
 * Author: Deslock
 * Creation Date: 10/12/2026
 * Description: Create or update in Directus everything the site needs: the files
 *              folder, the collections of schema.mjs, the "Deslock website"
 *              (read-only, token) and "Deslock admin" policies, roles and the
 *              website user. Safe to run again: only what is missing or
 *              different is changed. Dry run unless --apply is given.
 * Copyright (c) 2026 Deslock
 *
 * Usage:
 *   DIRECTUS_URL=http://localhost:8055 DIRECTUS_ADMIN_TOKEN=... node directus/setup.mjs [--apply] [--rotate-token]
 */

import { randomBytes } from "node:crypto";
import {
    COLLECTIONS,
    FOLDER_NAME,
    GROUP,
    POLICY_ADMIN,
    POLICY_SYNC,
    POLICY_WEBSITE,
    ROLE_ADMIN,
    ROLE_SYNC,
    ROLE_WEBSITE,
    SYNC_USER,
    WEBSITE_USER,
} from "./schema.mjs";

const args = new Set(process.argv.slice(2));
if (args.has("--help") || args.has("-h")) {
    console.log("DIRECTUS_URL=... DIRECTUS_ADMIN_TOKEN=... node directus/setup.mjs [--apply] [--rotate-token] [--restrict-files]");
    console.log("  --restrict-files      other policies that read every file stop seeing the Deslock folder");
    console.log("  --admin-email <email> create the account used on /admin, with the Deslock admin role");
    console.log("  --rotate-token        new token for the website user (DIRECTUS_WEBSITE_TOKEN)");
    console.log("  --rotate-sync-token   new token for the sync user (DIRECTUS_SYNC_TOKEN)");
    process.exit(0);
}
const APPLY = args.has("--apply");
const ROTATE_TOKEN = args.has("--rotate-token");
const ROTATE_SYNC_TOKEN = args.has("--rotate-sync-token");
const RESTRICT_FILES = args.has("--restrict-files");
const argv = process.argv.slice(2);
const ADMIN_EMAIL = argv.includes("--admin-email") ? argv[argv.indexOf("--admin-email") + 1] : null;
if (argv.includes("--admin-email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL || "")) {
    console.error("--admin-email needs an e-mail address");
    process.exit(1);
}
const BASE = (process.env.DIRECTUS_URL || "http://localhost:8055").replace(/\/+$/, "");
const TOKEN = process.env.DIRECTUS_ADMIN_TOKEN;
if (!TOKEN) {
    console.error("DIRECTUS_ADMIN_TOKEN is required (static token of a Directus administrator).");
    process.exit(1);
}

const COLLECTION_NAMES = COLLECTIONS.map((c) => c.collection);
/** Collections with a source field: the ones the synchronization writes. */
const SYNC_COLLECTIONS = COLLECTIONS.filter((c) => c.fields.some((f) => f.field === "source")).map((c) => c.collection);
const warnings = [];
let changes = 0;

// ---------------------------------------------------------------- HTTP

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

async function api(method, path, body) {
    const response = await fetch(`${BASE}${path}`, {
        method,
        headers: { Authorization: `Bearer ${TOKEN}`, ...(body && { "Content-Type": "application/json" }) },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 204) return null;
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = json?.errors?.[0]?.message || response.statusText;
        throw new HttpError(response.status, `${method} ${path}: ${response.status} ${message}`);
    }
    return json.data;
}

const get = (path) => api("GET", path);
const query = (filter, extra = "") => `?filter=${encodeURIComponent(JSON.stringify(filter))}&limit=-1${extra}`;

/** A change: printed, and sent only with --apply. Returns the created object (or a placeholder). */
async function change(label, method, path, body) {
    changes += 1;
    console.log(`${APPLY ? "  +" : "  (dry run)"} ${label}`);
    if (!APPLY) return { id: `<new ${label}>` };
    return api(method, path, body);
}

async function exists(path) {
    try {
        await get(path);
        return true;
    } catch (error) {
        if (error instanceof HttpError && (error.status === 403 || error.status === 404)) return false;
        throw error;
    }
}

// ---------------------------------------------------------------- folder and collections

async function ensureFolder() {
    console.log(`Folder "${FOLDER_NAME}"`);
    const [folder] = await get(`/folders${query({ name: { _eq: FOLDER_NAME }, parent: { _null: true } })}`);
    if (folder) return folder.id;
    return (await change(`folder ${FOLDER_NAME}`, "POST", "/folders", { name: FOLDER_NAME })).id;
}

/** Field definition as Directus takes it (without our own markers). */
function fieldPayload(field, folderId) {
    const { file, ...payload } = field;
    if (file && folderId && !folderId.startsWith("<")) {
        payload.meta = { ...payload.meta, options: { ...payload.meta.options, folder: folderId } };
    }
    return payload;
}

async function ensureRelation(collection, field) {
    if (await exists(`/relations/${collection}/${field}`)) return;
    await change(`relation ${collection}.${field} -> directus_files`, "POST", "/relations", {
        collection,
        field,
        related_collection: "directus_files",
        schema: { on_delete: "SET NULL" },
    });
}

async function ensureCollections(folderId) {
    console.log("Collections");
    if (!(await exists(`/collections/${GROUP}`))) {
        await change(`group ${GROUP}`, "POST", "/collections", {
            collection: GROUP,
            meta: { icon: "folder", note: "Deslock site", collapse: "open" },
            schema: null,
        });
    }

    for (const definition of COLLECTIONS) {
        const { collection, meta, fields } = definition;
        if (!(await exists(`/collections/${collection}`))) {
            await change(`collection ${collection} (${fields.length} fields)`, "POST", "/collections", {
                collection,
                meta: { ...meta, group: GROUP },
                schema: {},
                fields: fields.map((field) => fieldPayload(field, folderId)),
            });
        } else {
            const current = new Map((await get(`/fields/${collection}`)).map((f) => [f.field, f]));
            for (const field of fields) {
                const existing = current.get(field.field);
                if (!existing) {
                    await change(`field ${collection}.${field.field}`, "POST", `/fields/${collection}`, fieldPayload(field, folderId));
                    continue;
                }
                // New choices of a dropdown (e.g. a new progress value): only the options change
                const wanted = field.meta?.options?.choices;
                if (wanted && JSON.stringify(existing.meta?.options?.choices ?? null) !== JSON.stringify(wanted)) {
                    await change(`field ${collection}.${field.field}: choices`, "PATCH", `/fields/${collection}/${field.field}`, {
                        meta: { options: { ...existing.meta?.options, choices: wanted } },
                    });
                }
            }
        }
        for (const field of fields.filter((f) => f.file)) {
            if (APPLY || (await exists(`/collections/${collection}`))) await ensureRelation(collection, field.field);
            else {
                changes += 1;
                console.log(`  (dry run) relation ${collection}.${field.field} -> directus_files`);
            }
        }
    }
}

// ---------------------------------------------------------------- policies, roles, user

async function ensurePolicy(name, settings) {
    const [policy] = await get(`/policies${query({ name: { _eq: name } })}`);
    if (!policy) return (await change(`policy ${name}`, "POST", "/policies", { name, ...settings })).id;
    const different = Object.entries(settings).filter(([key, value]) => policy[key] !== value);
    if (different.length) {
        await change(`policy ${name}: ${different.map(([k]) => k).join(", ")}`, "PATCH", `/policies/${policy.id}`, settings);
    }
    return policy.id;
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Make the permissions of a policy exactly the wanted ones. */
async function syncPermissions(policyName, policyId, wanted) {
    const current = policyId.startsWith("<") ? [] : await get(`/permissions${query({ policy: { _eq: policyId } })}`);
    for (const permission of wanted) {
        const body = {
            policy: policyId,
            fields: ["*"],
            permissions: null,
            validation: null,
            presets: null,
            ...permission,
        };
        const found = current.find((p) => p.collection === body.collection && p.action === body.action);
        const label = `${policyName}: ${body.action} ${body.collection}`;
        if (!found) {
            await change(label, "POST", "/permissions", body);
        } else if (!["fields", "permissions", "validation", "presets"].every((key) => same(found[key], body[key]))) {
            await change(`${label} (updated)`, "PATCH", `/permissions/${found.id}`, body);
        }
    }
    for (const extra of current) {
        if (wanted.some((p) => p.collection === extra.collection && p.action === extra.action)) continue;
        await change(`${policyName}: remove ${extra.action} ${extra.collection}`, "DELETE", `/permissions/${extra.id}`);
    }
}

async function ensureRole(name, policyId, settings) {
    let [role] = await get(`/roles${query({ name: { _eq: name } })}`);
    if (!role) role = await change(`role ${name}`, "POST", "/roles", { name, ...settings });
    const linked =
        !role.id.startsWith("<") &&
        !policyId.startsWith("<") &&
        (await get(`/access${query({ role: { _eq: role.id }, policy: { _eq: policyId } })}`)).length > 0;
    if (!linked) await change(`role ${name} -> policy`, "POST", "/access", { role: role.id, policy: policyId });
    return role.id;
}

/** User of a static token (website, sync): the token is only shown when created or rotated. */
async function ensureTokenUser(identity, roleId, rotate, label) {
    const filter = { first_name: { _eq: identity.first_name }, last_name: { _eq: identity.last_name } };
    const [user] = roleId.startsWith("<") ? [] : await get(`/users${query({ ...filter, role: { _eq: roleId } })}`);
    if (user && !rotate) return null;
    const token = randomBytes(32).toString("base64url");
    if (user) await change(`${label} user: new token`, "PATCH", `/users/${user.id}`, { token });
    else await change(`${label} user`, "POST", "/users", { ...identity, role: roleId, status: "active", token });
    return APPLY ? token : null;
}

/**
 * Account of /admin: created with the Deslock admin role and a random password,
 * shown once. An existing account keeps its password; its role is only reported.
 */
async function ensureAdminUser(email, roleId) {
    const [user] = await get(`/users${query({ email: { _eq: email } }, "&fields=id,role,status")}`);
    if (user) {
        if (user.role !== roleId) {
            warnings.push(`${email} exists with another role: give it the "${ROLE_ADMIN}" role in the Directus app if it is the /admin account.`);
        }
        return null;
    }
    const password = randomBytes(18).toString("base64url");
    await change(`user ${email} (${ROLE_ADMIN})`, "POST", "/users", {
        email,
        password,
        role: roleId,
        status: "active",
        first_name: "Deslock",
    });
    return APPLY ? password : null;
}

// ---------------------------------------------------------------- isolation checks (read only)

/**
 * Files rule that hides the Deslock folder. "folder != X" alone would also hide
 * the files without a folder (NULL != X is not true in SQL), so keep them.
 */
function withoutFolder(rule, folderId) {
    const exclusion = { _or: [{ folder: { _null: true } }, { folder: { _neq: folderId } }] };
    return rule && Object.keys(rule).length ? { _and: [rule, exclusion] } : exclusion;
}

/**
 * Policies other than ours that can read our collections, or every file. With
 * --restrict-files, the second ones stop seeing the Deslock folder (their own
 * rules are kept).
 */
async function checkIsolation(ourPolicyIds, folderId) {
    const policies = await get(`/policies?fields=id,name&limit=-1`);
    const names = Object.fromEntries(policies.map((p) => [p.id, p.name]));
    const permissions = await get(
        `/permissions${query({ action: { _eq: "read" }, collection: { _in: [...COLLECTION_NAMES, "directus_files"] } })}`,
    );
    for (const permission of permissions) {
        if (ourPolicyIds.includes(permission.policy)) continue;
        const who = permission.policy ? `policy "${names[permission.policy] ?? permission.policy}"` : "the public";
        if (permission.collection === "directus_files") {
            const rule = JSON.stringify(permission.permissions ?? {});
            if (rule.includes('"folder"')) continue;
            if (RESTRICT_FILES) {
                const permissions = withoutFolder(permission.permissions, folderId);
                await change(`${who}: read directus_files outside the "${FOLDER_NAME}" folder`, "PATCH", `/permissions/${permission.id}`, {
                    permissions,
                });
            } else {
                warnings.push(
                    `${who} reads every file, those of the "${FOLDER_NAME}" folder included: run again with --restrict-files, or filter it on its own folder.`,
                );
            }
        } else {
            warnings.push(`${who} can read ${permission.collection}.`);
        }
    }
}

// ---------------------------------------------------------------- main

async function main() {
    console.log(`Directus: ${BASE} ${APPLY ? "(apply)" : "(dry run: nothing is changed, add --apply)"}\n`);

    const folderId = await ensureFolder();
    await ensureCollections(folderId);

    const inFolder = { folder: { _eq: folderId } };

    console.log("Policies");
    const websitePolicy = await ensurePolicy(POLICY_WEBSITE, {
        icon: "public",
        description: "Read-only access of the site server: published items of the Deslock collections and files of the Deslock folder.",
        admin_access: false,
        app_access: false,
        enforce_tfa: false,
    });
    await syncPermissions(POLICY_WEBSITE, websitePolicy, [
        ...COLLECTION_NAMES.map((collection) => ({
            collection,
            action: "read",
            permissions: { status: { _eq: "published" } },
        })),
        { collection: "directus_files", action: "read", permissions: inFolder },
    ]);

    const adminPolicy = await ensurePolicy(POLICY_ADMIN, {
        icon: "edit_note",
        description: "Manage the Deslock collections and the files of the Deslock folder, nothing else.",
        admin_access: false,
        app_access: true,
        enforce_tfa: false,
    });
    await syncPermissions(POLICY_ADMIN, adminPolicy, [
        ...COLLECTION_NAMES.flatMap((collection) =>
            ["create", "read", "update", "delete"].map((action) => ({ collection, action })),
        ),
        // Every upload lands in the folder, and files cannot leave it
        { collection: "directus_files", action: "create", presets: { folder: folderId }, validation: inFolder },
        { collection: "directus_files", action: "read", permissions: inFolder },
        { collection: "directus_files", action: "update", permissions: inFolder, validation: inFolder },
        { collection: "directus_files", action: "delete", permissions: inFolder },
        { collection: "directus_folders", action: "read", permissions: { id: { _eq: folderId } } },
    ]);

    // Synchronization (Steam, MyAnimeList): creates and updates the synchronized
    // categories and imports their covers, never deletes anything
    const syncPolicy = await ensurePolicy(POLICY_SYNC, {
        icon: "sync",
        description: "Steam and MyAnimeList synchronization: create and update the synchronized Deslock collections, import covers into the Deslock folder.",
        admin_access: false,
        app_access: false,
        enforce_tfa: false,
    });
    await syncPermissions(POLICY_SYNC, syncPolicy, [
        ...SYNC_COLLECTIONS.flatMap((collection) =>
            ["create", "read", "update"].map((action) => ({ collection, action })),
        ),
        { collection: "directus_files", action: "create", presets: { folder: folderId }, validation: inFolder },
        { collection: "directus_files", action: "read", permissions: inFolder },
    ]);

    console.log("Roles and users");
    const websiteRole = await ensureRole(ROLE_WEBSITE, websitePolicy, {
        icon: "public",
        description: "Server of the Deslock site (static token)",
    });
    const adminRole = await ensureRole(ROLE_ADMIN, adminPolicy, { icon: "edit_note", description: "Edits the Deslock site" });
    const syncRole = await ensureRole(ROLE_SYNC, syncPolicy, { icon: "sync", description: "Steam and MyAnimeList synchronization (static token)" });
    const token = await ensureTokenUser(WEBSITE_USER, websiteRole, ROTATE_TOKEN, "website");
    const syncToken = await ensureTokenUser(SYNC_USER, syncRole, ROTATE_SYNC_TOKEN, "sync");
    const adminPassword = ADMIN_EMAIL ? await ensureAdminUser(ADMIN_EMAIL, adminRole) : null;

    // Also in a dry run: the other policies already exist, ours are skipped by id
    await checkIsolation(
        [websitePolicy, adminPolicy, syncPolicy].filter((id) => !id.startsWith("<")),
        folderId,
    );

    console.log(`\n${changes} change(s)${APPLY ? " applied" : " to apply"}.`);
    if (token) {
        console.log("\nDIRECTUS_WEBSITE_TOKEN (shown once, store it as a secret now):\n" + token);
    }
    if (syncToken) {
        console.log("\nDIRECTUS_SYNC_TOKEN (shown once, store it as a secret now):\n" + syncToken);
    }
    if (adminPassword) {
        console.log(
            `\nPassword of ${ADMIN_EMAIL} (shown once): ${adminPassword}\nLog in to the Directus app, change it and turn on two-factor authentication.`,
        );
    }
    if (warnings.length) {
        console.log("\nTo check:");
        for (const warning of warnings) console.log(`  - ${warning}`);
    }
    if (!ADMIN_EMAIL) {
        console.log(
            `\nNext: give the "${ROLE_ADMIN}" role to the account used on /admin (--admin-email <email>, or in the Directus app).`,
        );
    }
}

main().catch((error) => {
    // fetch() only says "fetch failed": the reason is in error.cause
    const cause = error.cause?.code || error.cause?.message;
    console.error(`\n${error.message}${cause ? ` (${cause})` : ""}`);
    if (error.status === 401) {
        console.error("The token is not valid on this Directus: generated on another instance, or not saved (Save after generating it).");
    }
    if (error.status === 403) {
        console.error("The token works but its user is not an administrator of this Directus.");
    }
    if (cause === "ECONNREFUSED" || cause === "ENOTFOUND") {
        console.error(`Nothing answers at ${BASE}: is the Directus URL right, and the port-forward still running?`);
    }
    process.exit(1);
});
