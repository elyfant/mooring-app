"use client";

import type { AnalyseResponse } from "@/lib/builder/types";
import { useMeasuredSize } from "@/lib/hooks/useMeasuredSize";
import { Box, Paper, Tooltip, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";

const W = 280;
const MIN_H = 400;
const AXIS_W = 34; // left-most column: depth-axis labels
const PAD_X = 26;
const PAD_TOP = 18;
const PAD_BOT = 44;

const n1 = (x: number) => x.toFixed(1);

/** A "nice" axis step (1/2/2.5/5 ×10^n) giving roughly `targetTicks` divisions. */
function niceStep(range: number, targetTicks = 4): number {
	if (range <= 0) return 1;
	const raw = range / targetTicks;
	const mag = 10 ** Math.floor(Math.log10(raw));
	for (const c of [1, 2, 2.5, 5, 10]) {
		if (raw <= c * mag) return c * mag;
	}
	return 10 * mag;
}

function MarkerTooltip({
	name,
	staticM,
	dynamicM,
	displacementM,
	waterDepthM,
	children,
}: {
	name: string;
	staticM: number;
	dynamicM: number;
	displacementM: number;
	waterDepthM: number;
	children: React.ReactElement;
}) {
	const staticDepth = waterDepthM - staticM;
	const dynamicDepth = waterDepthM - dynamicM;
	const row = (label: string, value: string, depthValue: string) => (
		<>
			<Typography variant="caption" component="span">
				{label}
			</Typography>
			<Typography variant="caption" component="span">
				{value} m
			</Typography>
			<Typography variant="caption" component="span" sx={{ pl: 1 }}>
				depth:
			</Typography>
			<Typography variant="caption" component="span">
				{depthValue} m
			</Typography>
		</>
	);
	return (
		<Tooltip
			arrow
			title={
				<Box sx={{ py: 0.25 }}>
					<Typography
						variant="caption"
						fontWeight={600}
						display="block"
						sx={{ mb: 0.5 }}
					>
						{name}
					</Typography>
					<Box
						sx={{
							display: "grid",
							gridTemplateColumns: "auto auto auto auto",
							columnGap: 0.75,
							rowGap: 0.25,
						}}
					>
						{row("static height:", n1(staticM), n1(staticDepth))}
						{row("blow-down height:", n1(dynamicM), n1(dynamicDepth))}
						{row("horizontal excursion:", n1(displacementM), n1(dynamicDepth))}
					</Box>
				</Box>
			}
		>
			{children}
		</Tooltip>
	);
}

export function SolvedSchematic({
	result,
}: {
	result: AnalyseResponse;
}) {
	const theme = useTheme();
	const { ref: boxRef, size } = useMeasuredSize<HTMLDivElement>();
	const g = result.geometry;
	const s = result.summary;

	if (!g || !s || g.node_z.length < 2) {
		return (
			<Paper variant="outlined" sx={{ p: 2 }}>
				<Typography variant="overline" color="text.secondary">
					Solved shape
				</Typography>
				<Typography variant="body2" color="text.secondary">
					No equilibrium to draw — see the Errors tab.
				</Typography>
			</Paper>
		);
	}

	const depth = s.water_depth_m;
	const xs = g.node_x;
	const zs = g.node_z;
	const xMax = Math.max(0.5, ...xs.map((x) => Math.abs(x))) * 1.2;

	// stretch the viewBox to whatever's actually available in the panel
	// (measured live), falling back to the design minimum before that lands
	const measuredH = size.width > 0 ? (size.height * W) / size.width : 0;
	const H = Math.max(MIN_H, measuredH);

	const plotW = (W - AXIS_W) / 2 - PAD_X;
	const plotH = H - PAD_TOP - PAD_BOT;
	const centerX = AXIS_W + (W - AXIS_W) / 2;
	const sx = (x: number) => centerX + (x / xMax) * plotW;
	const sz = (z: number) => PAD_TOP + (1 - z / depth) * plotH;

	const exaggeration = plotW / xMax / (plotH / depth);

	const path = zs
		.map(
			(z, i) =>
				`${i === 0 ? "M" : "L"} ${sx(xs[i]).toFixed(1)} ${sz(z).toFixed(1)}`,
		)
		.join(" ");

	/**
	 * Horizontal position of the solved-chain node nearest a given height.
	 * Neither ElementResult nor ClampOnResult carry a signed x — only the
	 * unsigned radial `excursion_m` (= hypot(x, y), mixing in the
	 * cross-current axis) — so markers are placed by reading straight off
	 * the plotted chain geometry instead, which keeps them consistent with
	 * the curve itself regardless of current direction.
	 */
	const xAtHeight = (z: number): number => {
		let best = 0;
		let bestDist = Number.POSITIVE_INFINITY;
		for (let i = 0; i < zs.length; i++) {
			const d = Math.abs(zs[i] - z);
			if (d < bestDist) {
				bestDist = d;
				best = i;
			}
		}
		return xs[best];
	};

	const elements = result.elements ?? [];
	const clampons = result.clampons ?? [];
	const surfaceY = sz(depth);
	const bedY = sz(0);

	const xTickStep = niceStep(xMax, 4);
	const xTicks: number[] = [];
	for (
		let v = -Math.floor(xMax / xTickStep) * xTickStep;
		v <= xMax + 1e-6;
		v += xTickStep
	) {
		xTicks.push(Math.round(v * 10) / 10);
	}

	const depthTickStep = niceStep(depth, 7);
	const depthTicks: number[] = [];
	for (let d = 0; d <= depth + 1e-6; d += depthTickStep) depthTicks.push(d);
	if (depthTicks[depthTicks.length - 1] < depth - 1e-6) depthTicks.push(depth);

	return (
		<Paper
			variant="outlined"
			sx={{
				p: 1.5,
				position: "sticky",
				top: 88,
				display: "flex",
				flexDirection: "column",
				height: "100%",
			}}
		>
			<Typography variant="overline" color="text.secondary">
				Solved shape
			</Typography>
			<Typography
				variant="caption"
				color="text.secondary"
				display="block"
				sx={{ mb: 0.5 }}
			>
				solved mooring shape under the current
			</Typography>

			<Box ref={boxRef} sx={{ flex: 1, minHeight: 400, overflowY: "auto" }}>
				<Box
					component="svg"
					viewBox={`0 0 ${W} ${H}`}
					sx={{ width: "100%", display: "block" }}
					role="img"
					aria-label="solved mooring shape under the current"
				>
					{/* depth-axis gridlines + labels */}
					{depthTicks.map((d) => {
						const y = sz(depth - d);
						return (
							<g key={d}>
								<line
									x1={AXIS_W}
									y1={y}
									x2={W}
									y2={y}
									stroke={theme.palette.divider}
									strokeWidth={0.5}
								/>
								<text
									x={AXIS_W - 4}
									y={y + 3}
									fontSize={8}
									textAnchor="end"
									fill={theme.palette.text.secondary}
								>
									{Math.round(d)}
								</text>
							</g>
						);
					})}
					<text
						x={2}
						y={PAD_TOP - 4}
						fontSize={8}
						fill={theme.palette.text.secondary}
					>
						depth(m)
					</text>

					{/* water column */}
					<rect
						x={AXIS_W}
						y={surfaceY}
						width={W - AXIS_W}
						height={bedY - surfaceY}
						fill={theme.palette.info.main}
						opacity={0.06}
					/>
					{/* sea surface */}
					<line
						x1={AXIS_W}
						y1={surfaceY}
						x2={W}
						y2={surfaceY}
						stroke={theme.palette.info.main}
						strokeWidth={1.5}
						strokeDasharray="4 3"
					/>
					<text
						x={AXIS_W + 4}
						y={surfaceY + 12}
						fontSize={9}
						fill={theme.palette.text.secondary}
					>
						depth {depth} m
					</text>
					{/* sea bed */}
					<line
						x1={AXIS_W}
						y1={bedY}
						x2={W}
						y2={bedY}
						stroke={theme.palette.text.secondary}
						strokeWidth={1.5}
					/>
					<text
						x={AXIS_W + 4}
						y={bedY + 12}
						fontSize={9}
						fill={theme.palette.text.secondary}
					>
						sea bed
					</text>

					{/* x-axis: horizontal displacement, in metres */}
					{xTicks.map((v) => (
						<g key={v}>
							<line
								x1={sx(v)}
								y1={bedY}
								x2={sx(v)}
								y2={bedY + 4}
								stroke={theme.palette.text.secondary}
								strokeWidth={1}
							/>
							<text
								x={sx(v)}
								y={bedY + 25}
								fontSize={8}
								textAnchor="middle"
								fill={theme.palette.text.secondary}
							>
								{v}
							</text>
						</g>
					))}
					<text
						x={W}
						y={H - 4}
						fontSize={8}
						textAnchor="end"
						fill={theme.palette.text.secondary}
					>
						displacement [m]
					</text>

					{/* neutral (zero-current) reference */}
					<line
						x1={sx(0)}
						y1={bedY}
						x2={sx(0)}
						y2={sz(s.top_float_height_neutral_m)}
						stroke={theme.palette.divider}
						strokeWidth={1}
						strokeDasharray="3 3"
					/>

					{/* the mooring */}
					<path
						d={path}
						fill="none"
						stroke={theme.palette.primary.main}
						strokeWidth={2.5}
						strokeLinejoin="round"
					/>

					{/* per-element markers, hoverable */}
					{elements.map((e, i) => {
						const ex = xAtHeight(e.height_mid_m);
						return (
							<MarkerTooltip
								key={`el-${e.index}`}
								name={e.name}
								staticM={e.height_neutral_m}
								dynamicM={e.height_mid_m}
								displacementM={e.excursion_m}
								waterDepthM={depth}
							>
								<circle
									cx={sx(ex)}
									cy={sz(e.height_mid_m)}
									r={i === 0 ? 5 : 3.5}
									fill={theme.palette.primary.main}
								/>
							</MarkerTooltip>
						);
					})}

					{/* anchor */}
					<path
						d={`M ${sx(xs[xs.length - 1]) - 6} ${bedY} L ${sx(xs[xs.length - 1])} ${bedY - 9} L ${sx(xs[xs.length - 1]) + 6} ${bedY} Z`}
						fill={theme.palette.text.primary}
					/>

					{/* clamp-ons, hoverable */}
					{clampons.map((c) => {
						const cx = xAtHeight(c.height_m);
						return (
							<MarkerTooltip
								key={`co-${c.index}`}
								name={c.name}
								staticM={c.height_neutral_m}
								dynamicM={c.height_m}
								displacementM={c.excursion_m}
								waterDepthM={depth}
							>
								<rect
									x={sx(cx) - 3}
									y={sz(c.height_m) - 3}
									width={6}
									height={6}
									transform={`rotate(45 ${sx(cx)} ${sz(c.height_m)})`}
									fill={theme.palette.secondary.main}
								/>
							</MarkerTooltip>
						);
					})}
				</Box>
			</Box>

			<Typography variant="caption" color="text.secondary" display="block">
				horizontal ×{exaggeration.toFixed(0)} exaggerated
			</Typography>
		</Paper>
	);
}
