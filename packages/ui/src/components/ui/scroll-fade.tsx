import { useRender } from "@base-ui/react/use-render";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ComponentProps,
} from "react";

import { cn } from "#/lib/utils";

const FADE_LENGTH = "1.5rem";

function edgeMask(fadeStart: boolean, fadeEnd: boolean) {
    const start = fadeStart ? FADE_LENGTH : "0px";
    const end = fadeEnd ? FADE_LENGTH : "0px";
    return `linear-gradient(to right, transparent 0, #000 ${start}, #000 calc(100% - ${end}), transparent 100%)`;
}

type ScrollFadeProps = ComponentProps<"div"> & {
    render?: useRender.RenderProp;
};

function ScrollFade({ className, render, ...props }: ScrollFadeProps) {
    const ref = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ start: false, end: false });

    const sync = useCallback(() => {
        const el = ref.current;
        if (!el) return;
        const max = el.scrollWidth - el.clientWidth;
        const offset = Math.abs(el.scrollLeft);
        setEdges({ start: offset > 1, end: offset < max - 1 });
    }, []);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        sync();
        const observer = new ResizeObserver(sync);
        observer.observe(el);
        for (const child of el.children) observer.observe(child);
        return () => observer.disconnect();
    }, [sync]);

    const mask = edgeMask(edges.start, edges.end);

    return useRender({
        render: render ?? <div />,
        props: {
            ref,
            "data-slot": "scroll-fade",
            onScroll: sync,
            className: cn(
                "min-w-0 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                className,
            ),
            style: { maskImage: mask, WebkitMaskImage: mask },
            ...props,
        },
    });
}

export { ScrollFade };
