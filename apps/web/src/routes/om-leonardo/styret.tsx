import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/om-leonardo/styret")({
    head: () => ({ meta: [{ title: "Styret · Leonardo" }] }),
    component: () => <PagePlaceholder title="Styret" />,
});
