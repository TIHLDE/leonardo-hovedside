import { useRender } from "@base-ui/react/use-render";
import * as React from "react";

import { cn } from "#/lib/utils";

type MotionProps = React.ComponentProps<"div"> & {
    render?: useRender.RenderProp;
};

function Reveal({ className, render, ...props }: MotionProps) {
    return useRender({
        render: render ?? <div />,
        props: {
            "data-slot": "reveal",
            className: cn(className),
            ...props,
        },
    });
}

function Stagger({ className, render, ...props }: MotionProps) {
    return useRender({
        render: render ?? <div />,
        props: {
            "data-slot": "stagger",
            className: cn(className),
            ...props,
        },
    });
}

export { Reveal, Stagger };
