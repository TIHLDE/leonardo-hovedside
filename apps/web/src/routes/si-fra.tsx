import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/si-fra")({
    head: () => ({ meta: [{ title: "Si fra · Leonardo" }] }),
    component: () => <PagePlaceholder title="Si fra" />,
});
