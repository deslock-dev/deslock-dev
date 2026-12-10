/**
 * File Name: apple-icon.tsx
 * Author: Deslock
 * Creation Date: 9/11/2026
 * Description: Home-screen icon for iOS (served at /apple-icon, linked automatically)
 * Copyright (c) 2026 Deslock
 *
 */

import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
    return new ImageResponse(
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                    "linear-gradient(135deg, #0a0a1a, #581c87 60%, #2563eb)",
                color: "#f0e6ff",
                fontSize: 84,
                fontWeight: 700,
                letterSpacing: -4,
            }}
        >
            DS
        </div>,
        size,
    );
}
