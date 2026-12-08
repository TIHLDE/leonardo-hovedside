import type { components } from "@leonardo/sdk";

type Position = components["schemas"]["PublicGroupPosition"];

function initials(name: string | null) {
    if (!name) return "?";
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("");
}

export function PositionCard({ position }: { position: Position }) {
    const holder = position.holders[0];
    const names = position.holders
        .map((h) => h.name)
        .filter((name): name is string => !!name);

    return (
        <article className="flex h-full flex-col gap-4 border-2 border-ink bg-background p-6">
            <div className="grid size-24 place-items-center overflow-hidden rounded-full border-2 border-ink bg-leo-blue-100">
                {holder?.image ? (
                    <img
                        src={holder.image}
                        alt=""
                        width={96}
                        height={96}
                        loading="lazy"
                        className="size-full object-cover"
                    />
                ) : (
                    <span
                        aria-hidden
                        className="text-display text-2xl text-leo-blue-700"
                    >
                        {initials(holder?.name ?? null)}
                    </span>
                )}
            </div>
            <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold italic">{position.name}</h2>
                <p className="text-lg">
                    {names.length > 0 ? names.join(" og ") : "Ledig"}
                </p>
                {position.description ? (
                    <p className="text-base text-muted-foreground">
                        {position.description}
                    </p>
                ) : null}
            </div>
            {position.contactEmail ? (
                <a
                    href={`mailto:${position.contactEmail}`}
                    className="mt-auto text-base break-all text-link underline underline-offset-4 hover:text-primary"
                >
                    {position.contactEmail}
                </a>
            ) : null}
        </article>
    );
}
