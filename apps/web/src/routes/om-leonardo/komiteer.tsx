import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/om-leonardo/komiteer")({
    head: () => ({ meta: [{ title: "Komitéer og undergrupper · Leonardo" }] }),
    component: () => <PagePlaceholder title="Komitéer og undergrupper" />,
});
