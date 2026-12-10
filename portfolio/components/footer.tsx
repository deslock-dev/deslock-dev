/**
 * File Name: footer.tsx
 * Author: Deslock
 * Creation Date: 11/8/2025
 * Description: This is the footer.tsx
 * Copyright (c) 2025 Deslock
 * Version: 1.0.0
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the 'Software'), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

"use client";

import type { JSX } from "react";

import { BookOpen, Gamepad2, Mail, MessageCircle } from "lucide-react";
import { GithubIcon, XLogoIcon } from "@/components/brand-icons";

import Link from "next/link";
import { ISocial } from "@/types/ISocial";
import { useTranslation } from "@/hooks/useTranslation";
import { useEffect, useRef, useState } from "react";

export const Footer: React.FC = () => {
    const { t } = useTranslation();

    const ref = useRef<HTMLElement>(null);
    const [isIntersecting, setIntersecting] = useState(true);

    useEffect(() => {
        if (!ref.current) return;
        const observer = new IntersectionObserver(([entry]) =>
            setIntersecting(entry.isIntersecting),
        );

        observer.observe(ref.current);
        return () => observer.disconnect();
    }, []);

    const socials: ISocial[] = t<any[]>("contact.items", {
        returnObjects: true,
    }).map((item, _) => {
        let icon: JSX.Element;
        switch (item.icon) {
            case "discord":
                icon = <MessageCircle size={12} />;
                break;
            case "x":
                icon = <XLogoIcon size={12} />;
                break;
            case "mail":
                icon = <Mail size={12} />;
                break;
            case "github":
                icon = <GithubIcon size={12} />;
                break;
            case "steam":
                icon = <Gamepad2 size={12} />;
                break;
            case "myanimelist":
                icon = <BookOpen size={12} />;
                break;
            default:
                icon = <span />;
        }
        return {
            icon,
            href: item.href,
            label: item.label,
            handle: item.value,
        };
    });

    return (
        <footer ref={ref}>
            <div className="border-default-200 bg-background/70 h-[var(--footer-size)] border-t backdrop-blur">
                <div className="container m-auto flex h-full flex-row-reverse items-center px-4">
                    <div className="flex space-x-2">
                        {socials.map((s) => (
                            <Link
                                key={s.href}
                                href={s.href}
                                target="_blank"
                                className="items-center"
                            >
                                <span
                                    className="border-default-300 bg-content1 text-foreground hover:border-accent-blue hover:text-primary flex h-8 w-8 items-center justify-center rounded-full border text-sm transition-all duration-300 hover:shadow-[0_0_10px_rgba(59,130,246,0.3)]"
                                    aria-label={s.label}
                                >
                                    {s.icon}
                                </span>
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </footer>
    );
};
