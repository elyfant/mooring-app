"use client";

import type { AnalyseRequest } from "@/lib/builder/types";
import { useMutation, useQuery } from "@tanstack/react-query";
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

export function useAnalyse() {
	return useMutation({
		mutationFn: async (body: AnalyseRequest) => {
			const { data, error } = await api.POST("/v1/analyse", { body });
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
