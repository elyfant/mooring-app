"use client";

import type { AnalyseRequest, MooringIn } from "@/lib/builder/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

function apiErrorMessage(error: unknown, fallback: string): string {
	const d = (error as { detail?: unknown } | undefined)?.detail;
	if (typeof d === "string") return d;
	return fallback;
}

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

export function useMoorings() {
	return useQuery({
		queryKey: ["moorings"],
		queryFn: async () => {
			const { data, error } = await api.GET("/v1/moorings");
			if (error) throw new Error("could not load your saved moorings");
			return data;
		},
	});
}

export function useMooring(id: number | null) {
	return useQuery({
		queryKey: ["moorings", id],
		enabled: id !== null,
		queryFn: async () => {
			const { data, error } = await api.GET("/v1/moorings/{mooring_id}", {
				params: { path: { mooring_id: id as number } },
			});
			if (error) throw new Error("could not load that mooring");
			return data;
		},
	});
}

export function useCreateMooring() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: async (body: MooringIn) => {
			const { data, error } = await api.POST("/v1/moorings", { body });
			if (error) throw new Error(apiErrorMessage(error, "could not save"));
			return data;
		},
		onSuccess: (data) => {
			qc.invalidateQueries({ queryKey: ["moorings"] });
			qc.setQueryData(["moorings", data.id], data);
		},
	});
}

export function useUpdateMooring() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: async ({ id, body }: { id: number; body: MooringIn }) => {
			const { data, error } = await api.PUT("/v1/moorings/{mooring_id}", {
				params: { path: { mooring_id: id } },
				body,
			});
			if (error) throw new Error(apiErrorMessage(error, "could not save"));
			return data;
		},
		onSuccess: (data) => {
			qc.invalidateQueries({ queryKey: ["moorings"] });
			qc.setQueryData(["moorings", data.id], data);
		},
	});
}

export function useDeleteMooring() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: async (id: number) => {
			const { error } = await api.DELETE("/v1/moorings/{mooring_id}", {
				params: { path: { mooring_id: id } },
			});
			if (error) throw new Error(apiErrorMessage(error, "could not delete"));
		},
		onSuccess: (_data, id) => {
			qc.invalidateQueries({ queryKey: ["moorings"] });
			qc.removeQueries({ queryKey: ["moorings", id] });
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
