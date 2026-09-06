"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { useRegister, useResendVerification } from "@/lib/auth/hooks";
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

export default function RegisterPage() {
	const register = useRegister();
	const resend = useResendVerification();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [displayName, setDisplayName] = useState("");

	const submit = (e: FormEvent) => {
		e.preventDefault();
		register.mutate({
			email,
			password,
			display_name: displayName || undefined,
		});
	};

	if (register.isSuccess) {
		return (
			<AuthShell title="Check your email">
				<Stack spacing={2}>
					<Alert severity="success">
						If <strong>{email}</strong> is a new address, a verification link is
						on its way. Click it, then sign in.
					</Alert>
					<Button
						variant="text"
						disabled={resend.isPending || resend.isSuccess}
						onClick={() => resend.mutate(email)}
					>
						{resend.isSuccess ? "Sent again" : "Resend the email"}
					</Button>
					<MuiLink component={Link} href="/login">
						Go to sign in
					</MuiLink>
				</Stack>
			</AuthShell>
		);
	}

	return (
		<AuthShell title="Create an account">
			<Box component="form" onSubmit={submit}>
				<Stack spacing={2}>
					{register.isError && (
						<Alert severity="error">{register.error.message}</Alert>
					)}
					<TextField
						label="Email"
						type="email"
						required
						value={email}
						onChange={(e) => setEmail(e.target.value)}
					/>
					<TextField
						label="Password"
						type="password"
						required
						helperText="At least 10 characters"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
					/>
					<TextField
						label="Display name (optional)"
						value={displayName}
						onChange={(e) => setDisplayName(e.target.value)}
					/>
					<Button
						type="submit"
						variant="contained"
						disabled={register.isPending}
					>
						{register.isPending ? "Creating…" : "Create account"}
					</Button>
					<MuiLink component={Link} href="/login" variant="body2">
						Already have an account? Sign in
					</MuiLink>
				</Stack>
			</Box>
		</AuthShell>
	);
}
