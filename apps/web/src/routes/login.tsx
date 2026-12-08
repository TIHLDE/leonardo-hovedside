import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthLayout } from "#/components/auth/auth-layout";
import { LoginForm, SignUpPrompt } from "#/components/auth/login-form";
import { useSession } from "#/components/auth/session-provider";
import { safeNext } from "#/lib/auth";

type LoginSearch = { neste?: string; error?: string };

export const Route = createFileRoute("/login")({
    validateSearch: (search: Record<string, unknown>): LoginSearch => ({
        neste: typeof search.neste === "string" ? search.neste : undefined,
        error: typeof search.error === "string" ? search.error : undefined,
    }),
    head: () => ({
        meta: [
            { title: "Logg inn · Leonardo" },
            { name: "robots", content: "noindex" },
        ],
    }),
    component: LoginPage,
});

function LoginPage() {
    const { neste, error } = Route.useSearch();
    const next = safeNext(neste);
    const { status, session } = useSession();

    if (status === "signed-in") {
        return (
            <AuthLayout
                title="Logg inn"
                intro={<p>Du er logget inn som {session.user.name}.</p>}
            >
                <div className="flex flex-col gap-4 text-lg">
                    <Link
                        to={next}
                        className="text-link underline underline-offset-4 hover:text-primary"
                    >
                        Gå videre
                    </Link>
                    <Link
                        to="/profil"
                        className="text-link underline underline-offset-4 hover:text-primary"
                    >
                        Til profilen din
                    </Link>
                </div>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout
            title="Logg inn"
            intro={
                <p>
                    Logg inn for å melde deg på arrangementer og se det som bare
                    er for medlemmer.
                </p>
            }
        >
            {error === "signup_disabled" ? (
                <SignUpPrompt next={next} />
            ) : (
                <div className="flex flex-col gap-6">
                    {error ? (
                        <p role="alert" className="text-destructive">
                            Innloggingen med Feide ble avbrutt. Prøv igjen.
                        </p>
                    ) : null}
                    <LoginForm next={next} />
                </div>
            )}
        </AuthLayout>
    );
}
