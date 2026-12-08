export type StudyProgramme = {
    feideCode: string;
    slug: string;
    years: number;
    master: boolean;
    multiCampus: boolean;
};

export const LEONARDO_PROGRAMMES: readonly StudyProgramme[] = [
    {
        feideCode: "MTDESIG",
        slug: "industriell-design",
        years: 5,
        master: false,
        multiCampus: false,
    },
];

let programmes: readonly StudyProgramme[] = LEONARDO_PROGRAMMES;

export function studyProgrammes(): readonly StudyProgramme[] {
    return programmes;
}

export function replaceStudyProgrammesForTests(
    next: readonly StudyProgramme[],
): void {
    programmes = next;
}
