import type { z } from "zod";

export type AttrParseResult<TSchema extends z.ZodType> =
    | { success: true; attrs: z.infer<TSchema> }
    | { success: false; error: z.ZodError };

export function validateAttrs<TSchema extends z.ZodType>(
    raw: Record<string, string | null | undefined> | null | undefined,
    schema: TSchema,
): AttrParseResult<TSchema> {
    const input = raw ?? {};
    const result = schema.safeParse(input);
    if (result.success) {
        return { success: true, attrs: result.data as z.infer<TSchema> };
    }
    return { success: false, error: result.error };
}
