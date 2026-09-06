"use client";

import type { AnalyseResponse } from "@/lib/builder/types";
import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";

const W = 280;
const H = 380;
const PAD_X = 26;
const PAD_TOP = 18;
const PAD_BOT = 26;

export function SolvedSchematic({ result }: { result: AnalyseResponse }) {
	const theme = useTheme();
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

	const plotW = W / 2 - PAD_X;
	const plotH = H - PAD_TOP - PAD_BOT;
	const sx = (x: number) => W / 2 + (x / xMax) * plotW;
	const sz = (z: number) => PAD_TOP + (1 - z / depth) * plotH;

	const exaggeration = plotW / xMax / (plotH / depth);

	const path = zs
		.map(
			(z, i) =>
				`${i === 0 ? "M" : "L"} ${sx(xs[i]).toFixed(1)} ${sz(z).toFixed(1)}`,
		)
		.join(" ");

	const clampons = result.clampons ?? [];
	const surfaceY = sz(depth);
	const bedY = sz(0);

	return (
		<Paper variant="outlined" sx={{ p: 1.5, position: "sticky", top: 88 }}>
			<Typography variant="overline" color="text.secondary">
				Solved shape
			</Typography>
			<Box
				component="svg"
				viewBox={`0 0 ${W} ${H}`}
				sx={{ width: "100%", display: "block", mt: 0.5 }}
				role="img"
				aria-label="solved mooring shape under the current"
			>
				<title>Solved mooring shape under the current</title>

				{/* water column */}
				<rect
					x={0}
					y={surfaceY}
					width={W}
					height={bedY - surfaceY}
					fill={theme.palette.info.main}
					opacity={0.06}
				/>
				{/* sea surface */}
				<line
					x1={0}
					y1={surfaceY}
					x2={W}
					y2={surfaceY}
					stroke={theme.palette.info.main}
					strokeWidth={1.5}
					strokeDasharray="4 3"
				/>
				<text
					x={4}
					y={surfaceY - 4}
					fontSize={9}
					fill={theme.palette.text.secondary}
				>
					surface · {depth} m
				</text>
				{/* sea bed */}
				<line
					x1={0}
					y1={bedY}
					x2={W}
					y2={bedY}
					stroke={theme.palette.text.secondary}
					strokeWidth={1.5}
				/>
				<text
					x={4}
					y={bedY + 14}
					fontSize={9}
					fill={theme.palette.text.secondary}
				>
					sea bed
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

				{/* top float */}
				<circle
					cx={sx(xs[0])}
					cy={sz(zs[0])}
					r={5}
					fill={theme.palette.primary.main}
				/>
				{/* anchor */}
				<path
					d={`M ${sx(xs[xs.length - 1]) - 6} ${bedY} L ${sx(xs[xs.length - 1])} ${bedY - 9} L ${sx(xs[xs.length - 1]) + 6} ${bedY} Z`}
					fill={theme.palette.text.primary}
				/>

				{/* clamp-ons */}
				{clampons.map((c) => (
					<rect
						key={c.index}
						x={sx(c.excursion_m) - 3}
						y={sz(c.height_m) - 3}
						width={6}
						height={6}
						transform={`rotate(45 ${sx(c.excursion_m)} ${sz(c.height_m)})`}
						fill={theme.palette.secondary.main}
					/>
				))}
			</Box>

			<Typography variant="caption" color="text.secondary" display="block">
				horizontal ×{exaggeration.toFixed(0)} exaggerated · top-float excursion{" "}
				{Math.abs(xs[0]).toFixed(1)} m
			</Typography>
		</Paper>
	);
}
