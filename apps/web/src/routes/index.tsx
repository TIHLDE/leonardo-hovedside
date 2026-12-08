import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/")({
    head: () => ({ meta: [{ title: "Leonardo" }] }),
    component: () => <PagePlaceholder title="Leonardo" />,
});
