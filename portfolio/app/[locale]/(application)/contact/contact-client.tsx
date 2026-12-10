/**
 * File Name: contact-client.tsx
 * Author: Deslock
 * Creation Date: 11/8/2025
 * Description: This is the contact-client.tsx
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
import { Card } from "@/components/card";
import { ISocial } from "@/types/ISocial";
import { useTranslation } from "@/hooks/useTranslation";

export default function ContactClient() {
    const { t } = useTranslation();

    const socials: ISocial[] = t<any[]>("contact.items", {
        returnObjects: true,
    }).map((item, _) => {
        let icon: JSX.Element;
        switch (item.icon) {
            case "discord":
                icon = <MessageCircle size={20} />;
                break;
            case "x":
                icon = <XLogoIcon size={20} />;
                break;
            case "mail":
                icon = <Mail size={20} />;
                break;
            case "github":
                icon = <GithubIcon size={20} />;
                break;
            case "steam":
                icon = <Gamepad2 size={20} />;
                break;
            case "myanimelist":
                icon = <BookOpen size={20} />;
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
        <div className="space-y-8">
            <div className="text-center">
                <h1 className="font-display bg-linear-to-r from-purple-600 via-purple-500 to-blue-600 bg-clip-text text-4xl font-bold text-transparent md:text-5xl dark:from-purple-300 dark:via-purple-400 dark:to-blue-400">
                    {t("contact.title")}
                </h1>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:gap-8">
                {socials.map((s) => (
                    <Card key={s.href}>
                        <Link
                            href={s.href}
                            target="_blank"
                            className="group relative flex flex-col items-center gap-2 p-4 duration-700 md:gap-4 md:p-8 md:py-9 lg:pb-12"
                        >
                            <span
                                className="absolute h-2/3 w-px bg-linear-to-b from-purple-500 via-purple-500/50 to-transparent"
                                aria-hidden="true"
                            />
                            <span className="bg-content1 text-foreground group-hover:border-accent-blue group-hover:text-primary relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-purple-500/30 text-sm shadow-[0_0_15px_rgba(168,85,247,0.2)] duration-1000 group-hover:shadow-[0_0_25px_rgba(59,130,246,0.4)]">
                                {s.icon}
                            </span>
                            <div className="z-10 flex flex-col items-center">
                                <span className="font-display group-hover:text-primary text-center font-medium duration-150 lg:text-xl xl:text-3xl">
                                    {s.handle}
                                </span>
                                <span className="text-muted group-hover:text-foreground mt-4 text-center text-sm duration-1000">
                                    {s.label}
                                </span>
                            </div>
                        </Link>
                    </Card>
                ))}
            </div>
        </div>
    );
}
