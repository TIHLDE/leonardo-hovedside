import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/login")({
    head: () => ({ meta: [{ title: "Logg inn · Leonardo" }] }),
    component: () => <PagePlaceholder title="Logg inn" />,
});
