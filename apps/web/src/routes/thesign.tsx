import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/thesign")({
    head: () => ({ meta: [{ title: "TheSign · Leonardo" }] }),
    component: () => <PagePlaceholder title="TheSign" />,
});
