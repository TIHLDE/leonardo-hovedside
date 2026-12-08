import type { EnvInput } from "@leonardo/core/env";
import { replaceStudyProgrammesForTests } from "@leonardo/auth/study-programmes";

type RequiredEnvKey = {
    [Key in keyof EnvInput]-?: undefined extends EnvInput[Key] ? never : Key;
}[keyof EnvInput];

type TestEnv = Record<RequiredEnvKey, string> &
    Partial<Record<keyof EnvInput, string>>;

const testEnv = {
    NODE_ENV: "test",
    AUTH_SECRET: "test-auth-secret",
    ROOT_URL: "http://localhost:4000",
    WEBSITE_URL: "http://localhost:3000",
    MAX_TEST_WORKERS: "1",
    MAIL_FROM: "no-reply@test.industrielldesign.no",
    MAIL_ALLOWED_FROM: "styret@test.industrielldesign.no",
    EMAIL_API_KEY: "test-email-api-key",
} satisfies TestEnv;

Object.assign(process.env, testEnv);

replaceStudyProgrammesForTests([
    {
        feideCode: "BIDATA",
        slug: "dataingenir",
        years: 3,
        master: false,
        multiCampus: true,
    },
    {
        feideCode: "ITBAITBEDR",
        slug: "digital-forretningsutvikling",
        years: 3,
        master: false,
        multiCampus: false,
    },
    {
        feideCode: "BDIGSEC",
        slug: "digital-infrastruktur-og-cybersikkerhet",
        years: 3,
        master: false,
        multiCampus: true,
    },
    {
        feideCode: "ITMAIKTSA",
        slug: "digital-samhandling",
        years: 5,
        master: true,
        multiCampus: false,
    },
    {
        feideCode: "ITBAINFODR",
        slug: "drift-studie",
        years: 3,
        master: false,
        multiCampus: false,
    },
    {
        feideCode: "ITBAINFO",
        slug: "informasjonsbehandling",
        years: 3,
        master: false,
        multiCampus: false,
    },
]);
