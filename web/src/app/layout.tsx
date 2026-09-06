import ThemeRegistry from "@/theme/ThemeRegistry";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./providers";

export const metadata: Metadata = {
	title: "Mooring Designer",
	description:
		"Design and run quasi-static analysis of single-point oceanographic moorings",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>
				<ThemeRegistry>
					<Providers>{children}</Providers>
				</ThemeRegistry>
			</body>
		</html>
	);
}
