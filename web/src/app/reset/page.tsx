"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { useResetPassword } from "@/lib/auth/hooks";
import {
	Alert,
	Box,
	Button,
	Link as MuiLink,
	Stack,
	TextField,
} from "@mui/material";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useState } from "react";

function ResetInner() {
	const token = useSearchParams().get("token");
	const reset = useResetPassword();
	const [password, setPassword] = useState("");

	if (reset.isSuccess) {
		return (
			<AuthShell title="Password changed">
				<Stack spacing={2}>
					<Alert severity="success">
						You can sign in with your new password.
					</Alert>
					<Button component={Link} href="/login" variant="contained">
						Go to sign in
					</Button>
				</Stack>
			</AuthShell>
		);
	}

	return (
		<AuthShell title="Choose a new password">
			<Box
				component="form"
				onSubmit={(e: FormEvent) => {
					e.preventDefault();
					if (token) reset.mutate({ token, new_password: password });
				}}
			>
				<Stack spacing={2}>
					{!token && (
						<Alert severity="error">This link is missing its token.</Alert>
					)}
					{reset.isError && (
						<Alert severity="error">{reset.error.message}</Alert>
					)}
					<TextField
						label="New password"
						type="password"
						required
						helperText="At least 10 characters"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
					/>
					<Button
						type="submit"
						variant="contained"
						disabled={!token || reset.isPending}
					>
						{reset.isPending ? "Saving…" : "Set password"}
					</Button>
					<MuiLink component={Link} href="/login" variant="body2">
						Back to sign in
					</MuiLink>
				</Stack>
			</Box>
		</AuthShell>
	);
}

export default function ResetPage() {
	return (
		<Suspense>
			<ResetInner />
		</Suspense>
	);
}
