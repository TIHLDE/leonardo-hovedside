import { Dialog } from "@base-ui/react/dialog";
import { Link } from "@tanstack/react-router";
import { MenuIcon } from "lucide-react";
import { useState } from "react";
import { MENU_ABOUT_NAV, MENU_NAV } from "#/lib/navigation";

export function SiteMenu() {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger
                aria-label="Åpne meny"
                className="grid size-7 place-items-center"
            >
                <MenuIcon className="size-7" strokeWidth={2} />
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-50 bg-ink/10 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
                <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-full max-w-167.25 flex-col overflow-hidden border border-muted-foreground bg-background px-11 pt-20 pb-24 sm:pt-8 text-leo-blue-800 shadow-panel transition duration-200 ease-drawer data-ending-style:translate-x-10 data-ending-style:opacity-0 data-starting-style:translate-x-10 data-starting-style:opacity-0 sm:inset-y-auto sm:top-0 sm:h-194.5 sm:max-h-dvh">
                    <img
                        src="/figma/vitruvian-man.png"
                        alt=""
                        width={598}
                        height={598}
                        className="pointer-events-none absolute top-14 left-67 size-149.5 max-w-none opacity-44"
                    />
                    <Dialog.Title className="sr-only">Meny</Dialog.Title>
                    <Dialog.Close className="absolute top-6 right-10.75 z-10 flex h-6.75 w-21.75 items-center justify-center gap-2.5 rounded-pill border border-leo-blue-800 bg-background text-xs">
                        <img
                            src="/figma/close-cross.svg"
                            alt=""
                            width={10}
                            height={10}
                        />
                        LUKK
                    </Dialog.Close>
                    <nav aria-label="Meny" className="relative">
                        <ul className="flex flex-col gap-3.5">
                            {MENU_NAV.map((item) => (
                                <li key={item.to}>
                                    <Link
                                        to={item.to}
                                        onClick={close}
                                        className="text-2xl uppercase underline-offset-4 hover:underline sm:text-3xl"
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    <nav aria-label="Om Leonardo" className="relative mt-auto">
                        <p className="text-xl">Om Leonardo</p>
                        <ul className="mt-2.5 flex flex-col gap-1.5">
                            {MENU_ABOUT_NAV.map((item) => (
                                <li key={item.label}>
                                    <Link
                                        to={item.to}
                                        onClick={close}
                                        className="text-xs italic underline-offset-4 hover:underline"
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
