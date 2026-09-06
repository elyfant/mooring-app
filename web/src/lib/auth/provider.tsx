"use client";

import {
	getToken as readToken,
	setToken as writeToken,
} from "@/lib/api/client";
import {
	type ReactNode,
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";

interface TokenContext {
	token: string | null;
	/** false until the initial localStorage read has happened (SSR-safe) */
	ready: boolean;
	setToken: (t: string | null) => void;
}

const Ctx = createContext<TokenContext>({
	token: null,
	ready: false,
	setToken: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
	const [token, setTokenState] = useState<string | null>(null);
	const [ready, setReady] = useState(false);

	useEffect(() => {
		setTokenState(readToken());
		setReady(true);
	}, []);

	const setToken = useCallback((t: string | null) => {
		writeToken(t);
		setTokenState(t);
	}, []);

	const value = useMemo(
		() => ({ token, ready, setToken }),
		[token, ready, setToken],
	);
	return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useToken = () => useContext(Ctx);
