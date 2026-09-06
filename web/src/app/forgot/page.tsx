"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { useForgotPassword } from "@/lib/auth/hooks";
import {
	Alert,
	Box,
	Button,
	Link as MuiLink,
	Stack,
	TextField,
} from "@mui/material";
import Link from "next/link";
import { type FormEvent, useState } from "react";

export default function ForgotPage() {
	const forgot = useForgotPassword();
	const [email, setEmail] = useState("");

	if (forgot.isSuccess) {
		return (
			<AuthShell title="Check your email">
				<Stack spacing={2}>
					<Alert severity="success">
						If <strong>{email}</strong> has an account, a reset link is on its
						way.
					</Alert>
					<MuiLink component={Link} href="/login">
						Back to sign in
					</MuiLink>
				</Stack>
			</AuthShell>
		);
	}

	return (
		<AuthShell title="Reset your password">
			<Box
				component="form"
				onSubmit={(e: FormEvent) => {
					e.preventDefault();
					forgot.mutate(email);
				}}
			>
				<Stack spacing={2}>
					{forgot.isError && (
						<Alert severity="error">{forgot.error.message}</Alert>
					)}
					<TextField
						label="Email"
						type="email"
						required
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
					<Button type="submit" variant="contained" disabled={forgot.isPending}>
						{forgot.isPending ? "Sending…" : "Send reset link"}
					</Button>
					<MuiLink component={Link} href="/login" variant="body2">
						Back to sign in
					</MuiLink>
				</Stack>
			</Box>
		</AuthShell>
	);
}
