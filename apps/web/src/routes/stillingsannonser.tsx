import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/stillingsannonser")({
    head: () => ({ meta: [{ title: "Stillingsannonser · Leonardo" }] }),
    component: () => <PagePlaceholder title="Stillingsannonser" />,
});
