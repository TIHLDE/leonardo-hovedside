import { createFileRoute } from "@tanstack/react-router";
import { AuthLayout } from "#/components/auth/auth-layout";
import { RequestResetForm } from "#/components/auth/password-reset-forms";

export const Route = createFileRoute("/glemt-passord")({
    head: () => ({
        meta: [
            { title: "Glemt passord · Leonardo" },
            { name: "robots", content: "noindex" },
        ],
    }),
    component: () => (
        <AuthLayout
            title="Glemt passord"
            intro={
                <p>
                    Skriv inn e-posten du bruker i Leonardo, så sender vi deg en
                    lenke for å lage et nytt passord. Studerer du ved NTNU, kan
                    du også bare logge inn med Feide.
                </p>
            }
        >
            <RequestResetForm />
        </AuthLayout>
    ),
});
