"use client";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import {
	type ReactNode,
	createContext,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import { getTheme } from "./theme";

interface ColorModeContextValue {
	mode: "light" | "dark";
	toggle: () => void;
}

const ColorModeContext = createContext<ColorModeContextValue>({
	mode: "light",
	toggle: () => {},
});

export function useColorMode() {
	return useContext(ColorModeContext);
}

const STORAGE_KEY = "mooring.colorMode";

export default function ThemeRegistry({ children }: { children: ReactNode }) {
	const [mode, setMode] = useState<"light" | "dark">("light");

	// restore the viewer's last choice (per-browser convenience only)
	useEffect(() => {
		try {
			const saved = window.localStorage.getItem(STORAGE_KEY);
			if (saved === "light" || saved === "dark") setMode(saved);
		} catch {}
	}, []);

	const theme = useMemo(() => getTheme(mode), [mode]);
	const value = useMemo(
		() => ({
			mode,
			toggle: () =>
				setMode((prev) => {
					const next = prev === "light" ? "dark" : "light";
					try {
						window.localStorage.setItem(STORAGE_KEY, next);
					} catch {}
					return next;
				}),
		}),
		[mode],
	);

	return (
		<AppRouterCacheProvider options={{ key: "mui" }}>
			<ColorModeContext.Provider value={value}>
				<ThemeProvider theme={theme}>
					<CssBaseline />
					{children}
				</ThemeProvider>
			</ColorModeContext.Provider>
		</AppRouterCacheProvider>
	);
}
