export function serializeFineLaw<
    T extends { law: { paragraph: string } | null },
>(fine: T): T {
    if (!fine.law) return fine;
    return {
        ...fine,
        law: { ...fine.law, paragraph: Number(fine.law.paragraph).toFixed(2) },
    };
}
