"use client";

import { api } from "@/lib/api/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useToken } from "./provider";

function apiError(error: unknown, fallback: string): string {
	const d = (error as { detail?: unknown } | undefined)?.detail;
	if (typeof d === "string") return d;
	if (Array.isArray(d) && typeof d[0] === "object" && d[0] && "msg" in d[0]) {
		return String((d[0] as { msg: unknown }).msg);
	}
	return fallback;
}

export function useAuth() {
	const { token, ready, setToken } = useToken();
	const qc = useQueryClient();

	const me = useQuery({
		queryKey: ["auth", "me", token],
		enabled: ready && !!token,
		retry: false,
		staleTime: 60_000,
		queryFn: async () => {
			const { data, error } = await api.GET("/v1/auth/me");
			if (error) {
				setToken(null); // stale / invalid token
				return null;
			}
			return data;
		},
	});

	const login = useMutation({
		mutationFn: async (v: { email: string; password: string }) => {
			const { data, error } = await api.POST("/v1/auth/login", { body: v });
			if (error || !data) throw new Error("invalid email or password");
			return data;
		},
		onSuccess: (data) => {
			setToken(data.token);
			qc.invalidateQueries({ queryKey: ["auth"] });
		},
	});

	const logout = useCallback(() => {
		setToken(null);
		qc.removeQueries({ queryKey: ["auth"] });
	}, [setToken, qc]);

	return {
		ready,
		user: me.data ?? null,
		isLoadingUser: ready && !!token && me.isLoading,
		login,
		logout,
	};
}

export function useRegister() {
	return useMutation({
		mutationFn: async (v: {
			email: string;
			password: string;
			display_name?: string;
		}) => {
			const { error } = await api.POST("/v1/auth/register", { body: v });
			if (error) throw new Error(apiError(error, "could not register"));
		},
	});
}

export function useResendVerification() {
	return useMutation({
		mutationFn: async (email: string) => {
			const { error } = await api.POST("/v1/auth/resend-verification", {
				body: { email },
			});
			if (error) throw new Error(apiError(error, "could not resend the email"));
		},
	});
}

export function useVerify() {
	return useMutation({
		mutationFn: async (token: string) => {
			const { error } = await api.GET("/v1/auth/verify", {
				params: { query: { token } },
			});
			if (error)
				throw new Error(apiError(error, "the link is invalid or expired"));
		},
	});
}

export function useForgotPassword() {
	return useMutation({
		mutationFn: async (email: string) => {
			const { error } = await api.POST("/v1/auth/forgot", { body: { email } });
			if (error) throw new Error(apiError(error, "could not send the email"));
		},
	});
}

export function useResetPassword() {
	return useMutation({
		mutationFn: async (v: { token: string; new_password: string }) => {
			const { error } = await api.POST("/v1/auth/reset", { body: v });
			if (error)
				throw new Error(apiError(error, "the link is invalid or expired"));
		},
	});
}
