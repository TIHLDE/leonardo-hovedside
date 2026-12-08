export const EVENT_TYPES = [
    "Bedriftspresentasjon",
    "Lunsjpresentasjon",
    "Kurs/Workshop",
    "Frokostforedrag",
    "Bedriftsbesøk",
    "Annonse",
    "Insta-takeover",
    "Bedriftsekskursjon",
    "Annet",
] as const;

export const CLASS_LEVELS = [
    "1. klasse",
    "2. klasse",
    "3. klasse",
    "4. klasse",
    "5. klasse",
] as const;

export function upcomingSemesters(now: Date, count = 4) {
    const month = now.getMonth();
    const first =
        now.getFullYear() * 2 + (month >= 5 ? 1 : 0) + (month === 11 ? 1 : 0);
    return Array.from({ length: count }, (_, i) => {
        const index = first + i;
        const autumn = index % 2 === 1;
        return `${autumn ? "Høst" : "Vår"} ${Math.floor(index / 2)}`;
    });
}

export function splitList(text: string) {
    return text
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 20);
}
