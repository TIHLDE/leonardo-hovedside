export function PageBanner({ title }: { title: string }) {
    return (
        <div className="flex h-64 items-center justify-center border-b-2 border-ink bg-leo-blue-500 px-4 md:h-128">
            <h1 className="text-center text-3xl text-primary-foreground sm:text-4xl md:text-6xl">
                <span className="text-display display-shadow-leo-blue-800">
                    {title}
                </span>
            </h1>
        </div>
    );
}
