import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "#/components/site/page-placeholder";

export const Route = createFileRoute("/for-bedrifter")({
    head: () => ({ meta: [{ title: "For bedrifter · Leonardo" }] }),
    component: () => <PagePlaceholder title="For bedrifter" />,
});
