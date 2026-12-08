import type { ReactNode } from "react";
import { PageHeading } from "#/components/site/page-heading";

export function AuthLayout({
    title,
    intro,
    children,
}: {
    title: string;
    intro: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <div className="flex flex-col gap-12 lg:flex-row lg:gap-18">
                <div className="flex max-w-xl flex-col gap-6 lg:flex-1">
                    <PageHeading>{title}</PageHeading>
                    <div className="flex flex-col gap-4 text-xl md:text-2xl">
                        {intro}
                    </div>
                </div>
                <div className="border-2 border-ink bg-background p-5 md:p-8 lg:mt-24 lg:w-xl lg:shrink-0">
                    {children}
                </div>
            </div>
        </div>
    );
}
