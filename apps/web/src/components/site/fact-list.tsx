export type Fact = { label: string; value: string };

export function FactList({ facts }: { facts: Fact[] }) {
    return (
        <dl className="flex flex-col gap-3 text-lg">
            {facts.map((fact) => (
                <div key={fact.label} className="flex gap-6">
                    <dt className="w-32 shrink-0 font-bold tracking-nav uppercase">
                        {fact.label}
                    </dt>
                    <dd className="min-w-0 wrap-break-word">{fact.value}</dd>
                </div>
            ))}
        </dl>
    );
}
