"use client";

import { useAuth, useResendVerification } from "@/lib/auth/hooks";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import {
	Button,
	Chip,
	Divider,
	ListItemText,
	Menu,
	MenuItem,
	Stack,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";

export function AccountMenu() {
	const { ready, user, logout } = useAuth();
	const resend = useResendVerification();
	const [anchor, setAnchor] = useState<null | HTMLElement>(null);

	if (!ready) return null;

	if (!user) {
		return (
			<Button component={Link} href="/login" color="inherit" size="small">
				Sign in
			</Button>
		);
	}

	const pending = user.status === "pending";

	return (
		<>
			<Button
				color="inherit"
				size="small"
				startIcon={<AccountCircleIcon />}
				onClick={(e) => setAnchor(e.currentTarget)}
			>
				<Stack direction="row" spacing={1} alignItems="center">
					<span>{user.display_name || user.email}</span>
					{pending && <Chip label="unverified" size="small" color="warning" />}
				</Stack>
			</Button>
			<Menu
				anchorEl={anchor}
				open={!!anchor}
				onClose={() => setAnchor(null)}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
			>
				<MenuItem disabled>
					<ListItemText primary={user.email} secondary={user.role} />
				</MenuItem>
				{pending && (
					<MenuItem
						onClick={() => {
							resend.mutate(user.email);
							setAnchor(null);
						}}
					>
						{resend.isSuccess
							? "Verification email sent"
							: "Resend verification email"}
					</MenuItem>
				)}
				<Divider />
				<MenuItem
					onClick={() => {
						logout();
						setAnchor(null);
					}}
				>
					Sign out
				</MenuItem>
			</Menu>
		</>
	);
}
