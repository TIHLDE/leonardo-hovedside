import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/overhort")({
    head: () => ({ meta: [{ title: "Overhørt · Leonardo" }] }),
    component: () => <PagePlaceholder title="Overhørt" />,
});
