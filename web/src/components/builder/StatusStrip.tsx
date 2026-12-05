"use client";

import type { AnalyseResponse } from "@/lib/builder/types";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { Chip, Paper, Stack, Typography } from "@mui/material";
import type { ReactElement } from "react";

const n1 = (x: number) => x.toFixed(1);
const n2 = (x: number) => x.toFixed(2);

function MiniStat({
	label,
	value,
	color,
}: {
	label: string;
	value: string;
	color?: string;
}) {
	return (
		<Stack
			direction="row"
			spacing={0.5}
			alignItems="baseline"
			sx={{ minWidth: 0, flexShrink: 0 }}
		>
			<Typography variant="caption" color="text.secondary" noWrap>
				{label}
			</Typography>
			<Typography variant="body2" fontWeight={600} noWrap color={color}>
				{value}
			</Typography>
		</Stack>
	);
}

type ChipTone = "default" | "success" | "warning" | "error";

/**
 * A sticky one-line readout, always visible while editing the design — so a
 * length/clamp-on change made down in the "Design" column is immediately
 * legible as "stale" here, and the last-known numbers stay on screen instead
 * of being scrolled out of view inside the Analysis column.
 */
export function StatusStrip({
	waterDepthM,
	runnable,
	hasRun,
	stale,
	isFetching,
	isError,
	result,
}: {
	waterDepthM: number;
	runnable: boolean;
	hasRun: boolean;
	stale: boolean;
	isFetching: boolean;
	isError: boolean;
	result?: AnalyseResponse;
}) {
	const s = result?.summary;
	const a = result?.anchor;
	const errors = result?.errors?.length ?? 0;
	const warnings = result?.warnings?.length ?? 0;
	const failedCriteria = (result?.criteria_checks ?? []).filter(
		(c) => !c.passed,
	).length;

	let tone: ChipTone;
	let label: string;
	let icon: ReactElement;
	if (isFetching) {
		tone = "default";
		label = "Analysing…";
		icon = <HourglassEmptyIcon fontSize="small" />;
	} else if (isError) {
		tone = "error";
		label = "Analysis failed";
		icon = <ErrorIcon fontSize="small" />;
	} else if (!hasRun) {
		tone = "default";
		label = runnable ? "Not yet analysed" : "Add components to analyse";
		icon = <HourglassEmptyIcon fontSize="small" />;
	} else if (stale) {
		tone = "warning";
		label = "Design changed — re-run to refresh";
		icon = <WarningAmberIcon fontSize="small" />;
	} else if (!result?.converged || errors > 0) {
		tone = "error";
		label = result?.converged ? `${errors} error(s)` : "Not converged";
		icon = <ErrorIcon fontSize="small" />;
	} else if (warnings > 0 || failedCriteria > 0) {
		tone = "warning";
		label = `Converged · ${warnings + failedCriteria} warning(s)`;
		icon = <WarningAmberIcon fontSize="small" />;
	} else {
		tone = "success";
		label = "Converged";
		icon = <CheckCircleIcon fontSize="small" />;
	}

	const dim = stale || isError;
	const wobColor =
		a && a.weight_on_bottom_kg >= 0 ? "error.main" : "text.primary";

	return (
		<Paper
			square
			elevation={0}
			sx={{
				position: "sticky",
				top: { xs: 56, sm: 64 },
				zIndex: (theme) => theme.zIndex.appBar - 1,
				borderBottom: 1,
				borderColor: "divider",
				px: { xs: 1.5, sm: 2 },
				py: 1,
			}}
		>
			<Stack
				direction="row"
				spacing={2.5}
				alignItems="center"
				sx={{
					overflowX: "auto",
					opacity: dim ? 0.75 : 1,
				}}
			>
				<Chip
					size="small"
					color={tone}
					icon={icon}
					label={label}
					variant={tone === "default" ? "outlined" : "filled"}
					sx={{ flexShrink: 0 }}
				/>
				<MiniStat
					label="Water depth"
					value={`${n1(s?.water_depth_m ?? waterDepthM)} m`}
				/>
				{s && (
					<MiniStat
						label="Mooring length"
						value={`${n2(s.mooring_length_m)} m`}
					/>
				)}
				{s && (
					<MiniStat
						label="Top float (rest)"
						value={`${n2(s.top_float_height_neutral_m)} m`}
					/>
				)}
				{s && (
					<MiniStat
						label="Top float (current)"
						value={`${n2(s.top_float_height_m)} m`}
					/>
				)}
				{a && (
					<MiniStat
						label="Weight on bottom"
						value={`${n1(a.weight_on_bottom_kg)} kg`}
						color={wobColor}
					/>
				)}
			</Stack>
		</Paper>
	);
}
