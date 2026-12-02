"use client";

import { computeBackupProfile } from "@/lib/builder/geometry";
import type { BuilderClampOn, BuilderElement } from "@/lib/builder/types";
import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";

const W = 460;
const AXIS_W = 40;
const PAD_TOP = 24; // room for the "total buoy" annotation
const PAD_BOT = 22; // room for the x-axis ticks/label
const PAD_RIGHT = 10;

/** A "nice" axis step (1/2/2.5/5 ×10^n) giving roughly `targetTicks` divisions. */
function niceStep(range: number, targetTicks: number): number {
	if (range <= 0) return 1;
	const raw = range / targetTicks;
	const mag = 10 ** Math.floor(Math.log10(raw));
	for (const c of [1, 2, 2.5, 5, 10]) {
		if (raw <= c * mag) return c * mag;
	}
	return 10 * mag;
}

interface NeutralHeights {
	elements: number[];
	clampons: number[];
}

/**
 * Cumulative net buoyancy from the anchor upward, plotted against height
 * above bottom — the classic MDD/NIWA "backup" diagnostic: at a glance,
 * where the mooring is weight-heavy vs. buoyancy-heavy along its length.
 * See `computeBackupProfile` for what this does and doesn't replicate.
 */
export function BackupPlot({
	elements,
	clampons,
	waterDepthM,
	neutral,
}: {
	elements: BuilderElement[];
	clampons: BuilderClampOn[];
	waterDepthM: number;
	neutral?: NeutralHeights;
}) {
	const theme = useTheme();

	if (elements.length === 0 || waterDepthM <= 0) {
		return (
			<Paper variant="outlined" sx={{ p: 2 }}>
				<Typography variant="overline" color="text.secondary">
					Backup (buoyancy profile)
				</Typography>
				<Typography variant="body2" color="text.secondary">
					Add elements and a water depth to see this plot.
				</Typography>
			</Paper>
		);
	}

	const { points, totalKg } = computeBackupProfile(elements, clampons, neutral);
	if (points.length === 0) {
		return (
			<Paper variant="outlined" sx={{ p: 2 }}>
				<Typography variant="overline" color="text.secondary">
					Backup (buoyancy profile)
				</Typography>
				<Typography variant="body2" color="text.secondary">
					No elements to plot.
				</Typography>
			</Paper>
		);
	}

	const plotH = Math.max(380, Math.min(900, waterDepthM));
	const H = PAD_TOP + plotH + PAD_BOT;
	const y = (h: number) => PAD_TOP + (1 - h / waterDepthM) * plotH;

	const values = points.map((p) => p.cumulativeKg);
	const vMin = Math.min(0, ...values);
	const vMax = Math.max(0, ...values);
	const vRange = Math.max(1, vMax - vMin);
	const vPad = vRange * 0.08;
	const domainMin = vMin - vPad;
	const domainMax = vMax + vPad;
	const plotW = W - AXIS_W - PAD_RIGHT;
	const x = (v: number) =>
		AXIS_W + ((v - domainMin) / (domainMax - domainMin)) * plotW;

	const hTicks: number[] = [];
	const hStep = niceStep(waterDepthM, 7);
	for (let h = 0; h <= waterDepthM + 1e-6; h += hStep) hTicks.push(h);
	if (hTicks[hTicks.length - 1] < waterDepthM - 1e-6) hTicks.push(waterDepthM);

	const vStep = niceStep(domainMax - domainMin, 5);
	const vTicks: number[] = [];
	for (
		let v = Math.ceil(domainMin / vStep) * vStep;
		v <= domainMax + 1e-6;
		v += vStep
	) {
		vTicks.push(v);
	}

	// step path: hold each item's running total until the next item's height,
	// then jump — the classic stairstep cumsum look
	let path = `M ${x(points[0].cumulativeKg)} ${y(points[0].height)}`;
	for (let i = 1; i < points.length; i++) {
		path += ` L ${x(points[i - 1].cumulativeKg)} ${y(points[i].height)}`;
		path += ` L ${x(points[i].cumulativeKg)} ${y(points[i].height)}`;
	}

	return (
		<Paper variant="outlined" sx={{ p: 1.5 }}>
			<Typography variant="overline" color="text.secondary">
				Backup (buoyancy profile)
			</Typography>
			<Typography
				variant="caption"
				color="text.secondary"
				display="block"
				sx={{ mb: 0.5 }}
			>
				cumulative net buoyancy from the anchor upward, at rest (zero current)
			</Typography>

			<Box sx={{ maxHeight: 560, overflowY: "auto" }}>
				<Box
					component="svg"
					viewBox={`0 0 ${W} ${H}`}
					sx={{ width: "100%", display: "block" }}
					role="img"
					aria-label="cumulative buoyancy profile from the anchor"
				>
					<title>Backup / buoyancy profile (zero current reference)</title>

					{/* HAB gridlines */}
					{hTicks.map((h) => (
						<g key={h}>
							<line
								x1={AXIS_W}
								y1={y(h)}
								x2={W}
								y2={y(h)}
								stroke={theme.palette.divider}
								strokeWidth={0.5}
							/>
							<text
								x={AXIS_W - 4}
								y={y(h) + 3}
								fontSize={8}
								textAnchor="end"
								fill={theme.palette.text.secondary}
							>
								{Math.round(h)}
							</text>
						</g>
					))}
					<text
						x={2}
						y={PAD_TOP - 4}
						fontSize={8}
						fill={theme.palette.text.secondary}
					>
						HAB(m)
					</text>

					{/* zero-reference line */}
					<line
						x1={x(0)}
						y1={PAD_TOP}
						x2={x(0)}
						y2={PAD_TOP + plotH}
						stroke={theme.palette.success.main}
						strokeWidth={1.5}
						strokeDasharray="3 2"
					/>

					{/* the cumulative buoyancy step curve */}
					<path
						d={path}
						fill="none"
						stroke={theme.palette.primary.main}
						strokeWidth={1.75}
					/>
					{points.map((p) => (
						<circle
							key={`${p.label}-${p.height}`}
							cx={x(p.cumulativeKg)}
							cy={y(p.height)}
							r={2.5}
							fill={theme.palette.primary.main}
						/>
					))}

					{/* x-axis ticks + label */}
					{vTicks.map((v) => (
						<g key={v}>
							<line
								x1={x(v)}
								y1={PAD_TOP + plotH}
								x2={x(v)}
								y2={PAD_TOP + plotH + 4}
								stroke={theme.palette.text.secondary}
								strokeWidth={1}
							/>
							<text
								x={x(v)}
								y={PAD_TOP + plotH + 14}
								fontSize={8}
								textAnchor="middle"
								fill={theme.palette.text.secondary}
							>
								{Math.round(v)}
							</text>
						</g>
					))}
					<text
						x={W}
						y={H - 2}
						fontSize={8}
						textAnchor="end"
						fill={theme.palette.text.secondary}
					>
						backup [kg]
					</text>

					{/* total buoyancy annotation */}
					<text
						x={AXIS_W + 4}
						y={14}
						fontSize={9}
						fontWeight={600}
						fill={theme.palette.text.primary}
					>
						total buoy: {Math.round(totalKg)} kg
					</text>
				</Box>
			</Box>
		</Paper>
	);
}
