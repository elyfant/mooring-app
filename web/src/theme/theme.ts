import { createTheme } from "@mui/material/styles";

export function getTheme(mode: "light" | "dark") {
	return createTheme({
		palette: {
			mode,
			primary: { main: "#0369a1" }, // sea blue
			secondary: { main: "#0891b2" },
			background:
				mode === "dark"
					? { default: "#0f1720", paper: "#161f2b" }
					: { default: "#f4f6f9", paper: "#ffffff" },
		},
		shape: { borderRadius: 8 },
		typography: {
			fontFamily:
				'-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
		},
		components: {
			MuiAppBar: {
				styleOverrides: {
					root: ({ theme }) => ({
						backgroundColor: theme.palette.background.paper,
						color: theme.palette.text.primary,
						boxShadow: "none",
						borderBottom: `1px solid ${theme.palette.divider}`,
					}),
				},
			},
		},
	});
}
