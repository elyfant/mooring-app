"use client";

import type { AnalyseRequest } from "@/lib/builder/types";
import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

export function useMeta() {
	return useQuery({
		queryKey: ["meta"],
		queryFn: async () => {
			const { data, error } = await api.GET("/v1/meta");
			if (error) throw new Error("could not reach the API");
			return data;
		},
	});
}

export function useComponents(params: { kind?: string; q?: string } = {}) {
	return useQuery({
		queryKey: ["components", params],
		queryFn: async () => {
			const { data, error } = await api.GET("/v1/components", {
				params: { query: params },
			});
			if (error) throw new Error("could not load the component catalogue");
			return data;
		},
	});
}

/**
 * Run an analysis. Cached on the request itself (TanStack hashes the queryKey),
 * so re-running with an unchanged mooring + current profile is served from cache
 * and a changed one replaces the previous result in place. Pass `null` to hold.
 */
export function useAnalysis(request: AnalyseRequest | null) {
	return useQuery({
		queryKey: ["analyse", request],
		enabled: request !== null,
		staleTime: 5 * 60_000,
		gcTime: 30 * 60_000,
		retry: false,
		queryFn: async () => {
			if (!request) throw new Error("no analysis request");
			const { data, error } = await api.POST("/v1/analyse", { body: request });
			if (error) {
				const detail = (error as { detail?: unknown }).detail;
				throw new Error(
					typeof detail === "string"
						? detail
						: "the analysis request was rejected — check the mooring and current profile",
				);
			}
			return data;
		},
	});
}
