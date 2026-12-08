import { schema } from "@leonardo/db";
import type { AppContext } from "~/lib/ctx";

export function slugifyTitle(title: string): string {
    const transliterated = title
        .toLowerCase()
        .replaceAll("æ", "ae")
        .replaceAll("ø", "oe")
        .replaceAll("å", "aa");

    return (
        transliterated
            .normalize("NFD")
            // biome-ignore lint/suspicious/noMisleadingCharacterClass: stripping combining marks is the point
            .replace(/[̀-ͯ]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 70)
    );
}

export async function generateUniqueAlbumSlug(
    { db }: AppContext,
    title: string,
): Promise<string> {
    const base = slugifyTitle(title) || "galleri";

    for (let attempt = 0; ; attempt++) {
        const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
        const taken = await db.query.galleryAlbum.findFirst({
            where: { slug: candidate },
            columns: { id: true },
        });
        if (!taken) return candidate;
    }
}

export async function findAlbumBySlugOrId(
    { db }: AppContext,
    slugOrId: string,
) {
    const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            slugOrId,
        );

    return db.query.galleryAlbum.findFirst({
        where: isUuid
            ? { OR: [{ slug: slugOrId }, { id: slugOrId }] }
            : { slug: slugOrId },
    });
}

type AlbumRow = typeof schema.galleryAlbum.$inferSelect;
type EventSummary = { id: string; title: string; slug: string; start: Date };

export function serializeAlbum(
    album: AlbumRow,
    pictureCount: number,
    event: EventSummary | null,
) {
    return {
        id: album.id,
        slug: album.slug,
        title: album.title,
        description: album.description ?? null,
        imageUrl: album.imageUrl ?? null,
        imageAlt: album.imageAlt ?? null,
        pictureCount,
        event: event
            ? {
                  id: event.id,
                  title: event.title,
                  slug: event.slug,
                  start: event.start.toISOString(),
              }
            : null,
        createdById: album.createdById ?? null,
        createdAt: album.createdAt.toISOString(),
        updatedAt: album.updatedAt.toISOString(),
    };
}

export async function findAlbumEvent(
    { db }: AppContext,
    eventId: string | null,
): Promise<EventSummary | null> {
    if (!eventId) return null;

    const found = await db.query.event.findFirst({
        where: { id: eventId },
        columns: { id: true, title: true, slug: true, start: true },
    });

    return found ?? null;
}

export async function isAlbumCreator(
    ctx: AppContext,
    slugOrId: string,
    userId: string,
): Promise<boolean> {
    const album = await findAlbumBySlugOrId(ctx, slugOrId);
    return album?.createdById === userId;
}
