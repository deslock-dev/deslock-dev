/**
 * File Name: sanitize.ts
 * Author: Deslock
 * Creation Date: 9/11/2026
 * Description: Server-side HTML sanitizing for content coming from Directus
 *              (rendered with dangerouslySetInnerHTML)
 * Copyright (c) 2026 Deslock
 *
 */

import sanitize from "sanitize-html";

/**
 * Directus file URL (absolute or relative), with its optional query string:
 * http(s)://<host>/assets/<uuid>?width=800 or /assets/<uuid>.
 */
const DIRECTUS_ASSET =
    /^(?:https?:\/\/[^/\s]+)?\/assets\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#][^\s]*)?$/i;

/**
 * Point Directus file URLs at the site proxy, so the page never shows (or makes
 * the browser call) the Directus host. Other URLs are kept as they are.
 */
export function proxyAssetUrl(url: string, kind: "image" | "media"): string {
    const match = DIRECTUS_ASSET.exec(url.trim());
    if (!match) return url;
    const id = match[1].toLowerCase();
    return kind === "image" ? `/api/blog/image/${id}` : `/api/media/file/${id}`;
}

/** Same as proxyAssetUrl, for each candidate of a srcset ("url 2x, url 800w"). */
function proxySrcset(srcset: string): string {
    return srcset
        .split(",")
        .map((candidate) => {
            const [url, ...descriptor] = candidate.trim().split(/\s+/);
            return [proxyAssetUrl(url, "image"), ...descriptor].join(" ");
        })
        .join(", ");
}

/** Rewrite the URL attributes of a tag that may hold a Directus file. */
function proxyAttributes(kind: "image" | "media"): sanitize.Transformer {
    return (tagName, attribs) => {
        const out = { ...attribs };
        if (out.src) out.src = proxyAssetUrl(out.src, kind);
        if (out.srcset) out.srcset = proxySrcset(out.srcset);
        if (out.poster) out.poster = proxyAssetUrl(out.poster, "image");
        return { tagName, attribs: out };
    };
}

const options: sanitize.IOptions = {
    allowedTags: [
        ...sanitize.defaults.allowedTags,
        "img",
        "figure",
        "figcaption",
        "h1",
        "h2",
        "picture",
        "source",
        "video",
    ],
    allowedAttributes: {
        ...sanitize.defaults.allowedAttributes,
        a: ["href", "name", "target", "rel", "title"],
        img: ["src", "srcset", "alt", "title", "width", "height", "loading"],
        source: ["src", "srcset", "type", "media"],
        video: ["src", "controls", "poster", "width", "height", "muted", "loop", "playsinline"],
        code: ["class"],
        pre: ["class"],
        "*": ["id"],
    },
    // <source> is a void element: no closing tag
    selfClosing: [...sanitize.defaults.selfClosing, "source"],
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    transformTags: {
        // External links open in a new tab without giving it access to this page;
        // links to a Directus file go through the site proxy
        a: (tagName, attribs) => ({
            tagName,
            attribs: {
                ...attribs,
                ...(attribs.href ? { href: proxyAssetUrl(attribs.href, "media") } : {}),
                rel: "noopener noreferrer",
            },
        }),
        img: proxyAttributes("image"),
        source: (tagName, attribs) =>
            // <source> of a <picture> (srcset or image type) holds an image, of a <video> the video
            proxyAttributes(attribs.srcset || attribs.type?.startsWith("image/") ? "image" : "media")(
                tagName,
                attribs,
            ),
        video: proxyAttributes("media"),
    },
};

/** Remove scripts, event handlers and dangerous URLs from rich-text HTML. */
export function sanitizeHtml(html: string | null | undefined): string {
    return html ? sanitize(html, options) : "";
}
