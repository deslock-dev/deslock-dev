import { describe, expect, it } from "vitest";
import { proxyAssetUrl, sanitizeHtml } from "@/util/sanitize";

const ID = "4db287fb-b787-44eb-b46f-1d632259b6df";

describe("proxyAssetUrl", () => {
    it("points absolute and relative Directus URLs at the site proxy", () => {
        expect(proxyAssetUrl(`https://cms.example.org/assets/${ID}?width=800`, "image")).toBe(`/api/blog/image/${ID}`);
        expect(proxyAssetUrl(`/assets/${ID}`, "media")).toBe(`/api/media/file/${ID}`);
        expect(proxyAssetUrl(`http://directus/assets/${ID.toUpperCase()}/cover.png`, "image")).toBe(
            `/api/blog/image/${ID}`,
        );
    });

    it("keeps other URLs", () => {
        expect(proxyAssetUrl("https://example.org/image.png", "image")).toBe("https://example.org/image.png");
        expect(proxyAssetUrl("/assets/not-a-uuid", "image")).toBe("/assets/not-a-uuid");
    });
});

describe("sanitizeHtml", () => {
    it("removes the Directus host from images, videos and links", () => {
        const html = sanitizeHtml(
            `<p><img src="https://cms.example.org/assets/${ID}" srcset="https://cms.example.org/assets/${ID}?width=400 400w, /x.png 2x">` +
                `<video src="https://cms.example.org/assets/${ID}" poster="/assets/${ID}"><source src="/assets/${ID}" type="video/mp4"></video>` +
                `<a href="https://cms.example.org/assets/${ID}?download">file</a></p>`,
        );
        expect(html).not.toContain("cms.example.org");
        expect(html).toContain(`<img src="/api/blog/image/${ID}" srcset="/api/blog/image/${ID} 400w, /x.png 2x" />`);
        expect(html).toContain(`<video src="/api/media/file/${ID}" poster="/api/blog/image/${ID}">`);
        expect(html).toContain(`<source src="/api/media/file/${ID}" type="video/mp4" />`);
        expect(html).toContain(`<a href="/api/media/file/${ID}" rel="noopener noreferrer">file</a>`);
    });

    it("still removes scripts and event handlers", () => {
        const html = sanitizeHtml(`<img src="/assets/${ID}" onerror="alert(1)"><script>alert(1)</script>`);
        expect(html).toBe(`<img src="/api/blog/image/${ID}" />`);
    });
});
