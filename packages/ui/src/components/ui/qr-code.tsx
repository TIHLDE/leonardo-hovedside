import { QRCodeCanvas } from "qrcode.react";
import * as React from "react";

import { cn } from "#/lib/utils";

function QRCode({
    value,
    logo,
    className,
    ref,
    ...props
}: Omit<React.ComponentProps<"div">, "ref"> & {
    value: string;
    logo?: string;
    ref?: React.Ref<HTMLCanvasElement>;
}) {
    return (
        <div
            data-slot="qr-code"
            className={cn("rounded-md bg-white p-3", className)}
            {...props}
        >
            <QRCodeCanvas
                ref={ref}
                size={1024}
                value={value}
                imageSettings={
                    logo
                        ? {
                              src: logo,
                              height: 160,
                              width: 160,
                              excavate: true,
                          }
                        : undefined
                }
                className="h-auto! w-full!"
            />
        </div>
    );
}

export { QRCode };
