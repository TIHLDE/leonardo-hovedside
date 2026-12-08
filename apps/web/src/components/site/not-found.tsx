import { Link } from "@tanstack/react-router";

export function NotFound() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <h1 className="text-display text-4xl text-highlight display-shadow-leo-pink-900 md:text-6xl">
                Fant ikke siden
            </h1>
            <p className="mt-6 text-muted-foreground">
                Adressen finnes ikke, eller siden er flyttet.
            </p>
            <Link to="/" className="mt-4 inline-block text-link underline">
                Til forsiden
            </Link>
        </section>
    );
}
