export function Hero() {
    return (
        <section
            aria-label="Leonardo, linjeforeningen for industriell design"
            className="graph-paper relative flex h-80 items-center justify-center md:h-120 lg:h-163 lg:items-start overflow-hidden"
        >
            <h1 className="sr-only">
                Leonardo, linjeforeningen for industriell design
            </h1>
            <img
                src="/figma/hero-leonardo.webp"
                alt=""
                width={1974}
                height={1396}
                fetchPriority="high"
                className="w-full max-w-247 px-4 lg:-mt-25.5 lg:px-0"
            />
        </section>
    );
}
