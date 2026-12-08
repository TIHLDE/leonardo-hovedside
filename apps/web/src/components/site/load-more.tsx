import { Button } from "@leonardo/ui/ui/button";

export function LoadMore({
    onClick,
    status,
}: {
    onClick: () => void;
    status: "idle" | "loading" | "error";
}) {
    return (
        <div className="mt-14 flex flex-col items-center gap-3">
            <Button
                variant="outline"
                onClick={onClick}
                disabled={status === "loading"}
                className="h-12 rounded-pill border-2 border-ink px-8 text-lg font-bold tracking-nav italic"
            >
                {status === "loading" ? "Henter …" : "Vis flere"}
            </Button>
            {status === "error" ? (
                <p role="alert" className="text-destructive">
                    Vi fikk ikke hentet flere. Prøv igjen.
                </p>
            ) : null}
        </div>
    );
}
