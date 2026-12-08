export function NewsHeading({ children }: { children: string }) {
    return (
        <h1 className="text-4xl wrap-break-word text-leo-pink-500 md:text-6xl">
            <span className="text-display display-shadow-leo-pink-900">
                {children}
            </span>
        </h1>
    );
}
