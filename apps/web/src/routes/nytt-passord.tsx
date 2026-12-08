import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthLayout } from "#/components/auth/auth-layout";
import { NewPasswordForm } from "#/components/auth/password-reset-forms";

export const Route = createFileRoute("/nytt-passord")({
    validateSearch: (search: Record<string, unknown>): { token?: string } => ({
        token: typeof search.token === "string" ? search.token : undefined,
    }),
    head: () => ({
        meta: [
            { title: "Nytt passord · Leonardo" },
            { name: "robots", content: "noindex" },
        ],
    }),
    component: NewPasswordPage,
});

function NewPasswordPage() {
    const { token } = Route.useSearch();
    return (
        <AuthLayout title="Nytt passord" intro={<p>Velg et nytt passord.</p>}>
            {token ? (
                <NewPasswordForm token={token} />
            ) : (
                <div className="flex flex-col gap-4 text-lg">
                    <p>Lenken mangler en kode. Be om en ny lenke.</p>
                    <Link
                        to="/glemt-passord"
                        className="text-link underline underline-offset-4 hover:text-primary"
                    >
                        Be om ny lenke
                    </Link>
                </div>
            )}
        </AuthLayout>
    );
}
