import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { fetchSession, type Session } from "#/lib/auth";

type SessionState =
    | { status: "loading"; session: null }
    | { status: "anonymous"; session: null }
    | { status: "signed-in"; session: Session };

type SessionContextValue = SessionState & { refresh: () => Promise<void> };

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<SessionState>({
        status: "loading",
        session: null,
    });

    const refresh = useCallback(async () => {
        try {
            const session = await fetchSession();
            setState(
                session
                    ? { status: "signed-in", session }
                    : { status: "anonymous", session: null },
            );
        } catch {
            setState({ status: "anonymous", session: null });
        }
    }, []);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);

    return (
        <SessionContext.Provider value={value}>
            {children}
        </SessionContext.Provider>
    );
}

export function useSession() {
    const value = useContext(SessionContext);
    if (!value) throw new Error("useSession må brukes inne i SessionProvider");
    return value;
}
