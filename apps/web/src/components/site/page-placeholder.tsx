export function PagePlaceholder({ title }: { title: string }) {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <h1 className="text-display text-4xl text-highlight display-shadow-leo-pink-900 md:text-6xl">
                {title}
            </h1>
            <p className="mt-6 text-muted-foreground">
                Denne siden kommer snart.
            </p>
        </section>
    );
}
