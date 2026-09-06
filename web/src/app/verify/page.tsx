"use client";

import { AuthShell } from "@/components/auth/AuthShell";
import { useVerify } from "@/lib/auth/hooks";
import { Alert, Button, CircularProgress, Stack } from "@mui/material";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

function VerifyInner() {
	const token = useSearchParams().get("token");
	const verify = useVerify();
	const started = useRef(false);

	useEffect(() => {
		if (token && !started.current) {
			started.current = true;
			verify.mutate(token);
		}
	}, [token, verify]);

	return (
		<AuthShell title="Verify your email">
			<Stack spacing={2}>
				{!token && (
					<Alert severity="error">This link is missing its token.</Alert>
				)}
				{verify.isPending && <CircularProgress size={24} />}
				{verify.isError && (
					<Alert severity="error">{verify.error.message}</Alert>
				)}
				{verify.isSuccess && (
					<Alert severity="success">
						Your email is verified. You can sign in now.
					</Alert>
				)}
				<Button component={Link} href="/login" variant="contained">
					Go to sign in
				</Button>
			</Stack>
		</AuthShell>
	);
}

export default function VerifyPage() {
	return (
		<Suspense>
			<VerifyInner />
		</Suspense>
	);
}
