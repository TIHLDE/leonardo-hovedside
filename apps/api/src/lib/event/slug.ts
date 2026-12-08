import { buildEventSlugBase } from "@leonardo/core/slug";
import { type DbTransaction, schema } from "@leonardo/db";
import { eq } from "drizzle-orm";

export const generateUniqueEventSlug = async (
    title: string,
    startDate: Date,
    transaction: DbTransaction,
): Promise<string> => {
    const base = buildEventSlugBase(title, startDate);

    let slug = base;
    let attempt = 1;

    while (true) {
        const [existingEvent] = await transaction
            .select()
            .from(schema.event)
            .where(eq(schema.event.slug, slug))
            .limit(1);

        if (!existingEvent) {
            return slug;
        }

        attempt += 1;
        slug = `${base}-${attempt}`;
    }
};
