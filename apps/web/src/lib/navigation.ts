import type { LinkProps } from "@tanstack/react-router";

export type NavItem = { label: string; to: LinkProps["to"] };

export const HEADER_NAV: readonly NavItem[] = [
    { label: "Arrangementer", to: "/arrangementer" },
    { label: "Nyheter", to: "/nyheter" },
    { label: "Om Leonardo", to: "/om-leonardo" },
];

export const MENU_NAV: readonly NavItem[] = [
    { label: "Stillingsannonser", to: "/stillingsannonser" },
    { label: "Arrangementer", to: "/arrangementer" },
    { label: "For bedrifter", to: "/for-bedrifter" },
    { label: "Overhørt", to: "/overhort" },
    { label: "Nyheter", to: "/nyheter" },
    { label: "TheSign", to: "/thesign" },
    { label: "Si fra!", to: "/si-fra" },
];

export const MENU_ABOUT_NAV: readonly NavItem[] = [
    { label: "Linjeforeningen", to: "/om-leonardo" },
    { label: "Styret", to: "/om-leonardo/styret" },
    { label: "Komitéer og undergrupper", to: "/om-leonardo/komiteer" },
    { label: "For bedrifter", to: "/for-bedrifter" },
];
