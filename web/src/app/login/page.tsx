"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { useAuth } from "@/lib/auth/hooks";
import {
	Alert,
	Box,
	Button,
	Link as MuiLink,
	Stack,
	TextField,
} from "@mui/material";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useEffect, useState } from "react";

function LoginForm() {
	const router = useRouter();
	const params = useSearchParams();
	const next = params.get("next") || "/";
	const { login, user } = useAuth();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");

	// already signed in, or just signed in
	useEffect(() => {
		if (user) router.replace(next);
	}, [user, next, router]);

	const submit = (e: FormEvent) => {
		e.preventDefault();
		login.mutate({ email, password });
	};

	return (
		<AuthShell title="Sign in">
			<Box component="form" onSubmit={submit}>
				<Stack spacing={2}>
					{login.isError && (
						<Alert severity="error">{login.error.message}</Alert>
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
						value={password}
						onChange={(e) => setPassword(e.target.value)}
					/>
					<Button type="submit" variant="contained" disabled={login.isPending}>
						{login.isPending ? "Signing in…" : "Sign in"}
					</Button>
					<Stack direction="row" justifyContent="space-between">
						<MuiLink component={Link} href="/register" variant="body2">
							Create an account
						</MuiLink>
						<MuiLink component={Link} href="/forgot" variant="body2">
							Forgot password?
						</MuiLink>
					</Stack>
				</Stack>
			</Box>
		</AuthShell>
	);
}

export default function LoginPage() {
	return (
		<Suspense>
			<LoginForm />
		</Suspense>
	);
}
