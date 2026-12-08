import type { components } from "@leonardo/sdk";

type Group = components["schemas"]["GroupWithMemberCount"];

export function GroupCard({ group }: { group: Group }) {
    const image = group.logoUrl ?? group.imageUrl;
    return (
        <article className="flex h-full gap-5 border-2 border-ink bg-background p-5">
            {image ? (
                <img
                    src={image}
                    alt=""
                    width={80}
                    height={80}
                    loading="lazy"
                    className="size-20 shrink-0 border-2 border-ink object-cover"
                />
            ) : null}
            <div className="flex min-w-0 flex-col gap-2">
                <h3 className="text-xl font-bold italic">{group.name}</h3>
                {group.description ? (
                    <p className="text-base">{group.description}</p>
                ) : null}
                {group.contactEmail ? (
                    <a
                        href={`mailto:${group.contactEmail}`}
                        className="text-base break-all text-link underline underline-offset-4 hover:text-primary"
                    >
                        {group.contactEmail}
                    </a>
                ) : null}
            </div>
        </article>
    );
}
