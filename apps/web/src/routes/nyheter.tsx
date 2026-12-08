import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/nyheter")({
    head: () => ({ meta: [{ title: "Nyheter · Leonardo" }] }),
    component: () => <PagePlaceholder title="Nyheter" />,
});
