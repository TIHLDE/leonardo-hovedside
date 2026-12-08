import { Link } from "@tanstack/react-router";
import { UserIcon } from "lucide-react";
import { initials } from "#/lib/auth";
import { useSession } from "./session-provider";

export function UserButton() {
    const { status, session } = useSession();

    if (status === "signed-in") {
        const { name, image } = session.user;
        return (
            <Link
                to="/profil"
                aria-label={`Min profil, ${name}`}
                className="grid size-8 place-items-center overflow-hidden rounded-full border-2 border-primary-foreground bg-leo-pink-500 text-xs font-bold text-ink"
            >
                {image ? (
                    <img
                        src={image}
                        alt=""
                        width={32}
                        height={32}
                        className="size-full object-cover"
                    />
                ) : (
                    initials(name)
                )}
            </Link>
        );
    }

    return (
        <Link
            to="/login"
            aria-label="Logg inn"
            className="grid size-8 place-items-center"
        >
            <UserIcon className="size-6" strokeWidth={2} />
        </Link>
    );
}
