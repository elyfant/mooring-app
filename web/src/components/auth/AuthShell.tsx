"use client";

import { Box, Container, Paper, Typography } from "@mui/material";
import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<Container maxWidth="xs" sx={{ py: 8 }}>
			<Box sx={{ textAlign: "center", mb: 3 }}>
				<Typography
					component={Link}
					href="/"
					variant="h6"
					fontWeight={700}
					sx={{ color: "text.primary", textDecoration: "none" }}
				>
					Mooring Designer
				</Typography>
			</Box>
			<Paper variant="outlined" sx={{ p: 3 }}>
				<Typography variant="h5" gutterBottom>
					{title}
				</Typography>
				{children}
			</Paper>
		</Container>
	);
}
