import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/arrangementer")({
    head: () => ({ meta: [{ title: "Arrangementer · Leonardo" }] }),
    component: () => <PagePlaceholder title="Arrangementer" />,
});
