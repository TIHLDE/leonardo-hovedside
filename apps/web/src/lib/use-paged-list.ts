import { useState } from "react";

type Page<T> = { items: T[]; nextPage: number | null };

export function usePagedList<T>(
    first: Page<T>,
    fetchPage: (page: number) => Promise<Page<T>>,
) {
    const [items, setItems] = useState(first.items);
    const [nextPage, setNextPage] = useState(first.nextPage);
    const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

    async function loadMore() {
        if (nextPage === null) return;
        setStatus("loading");
        try {
            const page = await fetchPage(nextPage);
            setItems((current) => [...current, ...page.items]);
            setNextPage(page.nextPage);
            setStatus("idle");
        } catch {
            setStatus("error");
        }
    }

    return { items, hasMore: nextPage !== null, status, loadMore };
}
