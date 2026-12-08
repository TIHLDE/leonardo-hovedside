import { useRender } from "@base-ui/react/use-render";
import * as React from "react";

import { cn } from "#/lib/utils";

function useRepinOnViewportChange(ref: React.RefObject<HTMLElement | null>) {
    React.useEffect(() => {
        const node = ref.current;
        if (!node) return;

        function repin() {
            if (!node) return;
            const previous = node.style.display;
            node.style.display = "none";
            void node.offsetHeight;
            node.style.display = previous;
        }

        function onPageShow(event: PageTransitionEvent) {
            if (event.persisted) repin();
        }

        function onVisibilityChange() {
            if (document.visibilityState === "visible") repin();
        }

        window.addEventListener("pageshow", onPageShow);
        document.addEventListener("visibilitychange", onVisibilityChange);

        return () => {
            window.removeEventListener("pageshow", onPageShow);
            document.removeEventListener(
                "visibilitychange",
                onVisibilityChange,
            );
        };
    }, [ref]);
}

function BottomBar({ className, ref, ...props }: React.ComponentProps<"nav">) {
    const innerRef = React.useRef<HTMLElement | null>(null);
    useRepinOnViewportChange(innerRef);

    return (
        <nav
            data-slot="bottom-bar"
            ref={(node) => {
                innerRef.current = node;
                if (typeof ref === "function") return ref(node);
                if (ref) ref.current = node;
            }}
            className={cn(
                "fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)]",
                className,
            )}
            {...props}
        />
    );
}

type BottomBarItemProps = React.ComponentProps<"button"> & {
    render?: useRender.RenderProp;
};

function BottomBarItem({ className, render, ...props }: BottomBarItemProps) {
    return useRender({
        render: render ?? <button type="button" />,
        props: {
            "data-slot": "bottom-bar-item",
            className: cn(
                "flex flex-1 cursor-pointer flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-center text-[0.6875rem] font-medium wrap-normal text-muted-foreground outline-none transition-colors select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[status=active]:text-foreground [&_svg]:size-5 [&_svg]:shrink-0",
                className,
            ),
            ...props,
        },
    });
}

export { BottomBar, BottomBarItem };
