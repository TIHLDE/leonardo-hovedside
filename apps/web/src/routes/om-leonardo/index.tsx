import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/om-leonardo/")({
    head: () => ({ meta: [{ title: "Om Leonardo · Leonardo" }] }),
    component: () => <PagePlaceholder title="Om Leonardo" />,
});
