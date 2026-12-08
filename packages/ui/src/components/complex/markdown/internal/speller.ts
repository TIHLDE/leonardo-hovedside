const MIN_COMPOUND_PART = 3;

const CUSTOM_WORDS = [
    "TIHLDE",
    "Index",
    "Drift",
    "Sosialen",
    "Promo",
    "KoK",
    "NoK",
    "Fondet",
    "Plask",
    "Jubkom",
    "Turkom",
    "Redaksjonen",
    "bedpres",
    "bedpresen",
    "vors",
    "nachspiel",
    "fadder",
    "faddere",
    "fadderuke",
    "fadderuka",
    "immatrikuleringsball",
    "linjeforening",
    "linjeforeningen",
    "dataingeniør",
    "dataingeniører",
    "drikkelek",
    "drikkeleker",
    "kontoret",
    "kontorvakt",
    "soundboks",
    "Vipps",
    "NTNU",
    "Kalvskinnet",
    "Gløshaugen",
    "kull",
    "kullet",
];

export type Speller = {
    isMisspelled: (word: string) => boolean;
    suggest: (word: string) => string[];
};

type NSpell = {
    correct: (word: string) => boolean;
    suggest: (word: string) => string[];
    add: (word: string) => void;
};

const DEFAULT_DICTIONARY_URL = "/dictionaries/nb";

let pending: Promise<Speller | null> | null = null;

export function loadSpeller(
    baseUrl: string = DEFAULT_DICTIONARY_URL,
): Promise<Speller | null> {
    pending ??= createSpeller(baseUrl).catch((error) => {
        console.warn("Kunne ikke laste den norske ordboka:", error);
        return null;
    });
    return pending;
}

async function createSpeller(baseUrl: string): Promise<Speller> {
    const [{ default: nspell }, aff, dic] = await Promise.all([
        import("nspell"),
        fetchDictionaryFile(`${baseUrl}/index.aff.txt`),
        fetchDictionaryFile(`${baseUrl}/index.dic.txt`),
    ]);

    const spell = nspell(aff, dic) as unknown as NSpell;
    for (const word of CUSTOM_WORDS) spell.add(word);

    const cache = new Map<string, boolean>();

    function isKnown(word: string): boolean {
        return spell.correct(word) || spell.correct(word.toLowerCase());
    }

    function isCompound(word: string): boolean {
        if (word.length < MIN_COMPOUND_PART * 2) return false;

        for (
            let i = MIN_COMPOUND_PART;
            i <= word.length - MIN_COMPOUND_PART;
            i++
        ) {
            const head = word.slice(0, i);
            const tail = word.slice(i);
            if (!isKnown(tail)) continue;
            if (isKnown(head)) return true;
            if (/[se]$/.test(head) && isKnown(head.slice(0, -1))) return true;
        }
        return false;
    }

    return {
        isMisspelled(word) {
            const cached = cache.get(word);
            if (cached !== undefined) return cached;

            const lower = word.toLowerCase();
            const misspelled = !isKnown(word) && !isCompound(lower);
            cache.set(word, misspelled);
            return misspelled;
        },
        suggest(word) {
            return spell.suggest(word).slice(0, 5);
        },
    };
}

async function fetchDictionaryFile(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`${url} svarte ${response.status}`);
    }
    return response.text();
}
