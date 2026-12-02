"use client";

import { computeElementSpans } from "@/lib/builder/geometry";
import { kindMeta } from "@/lib/builder/kinds";
import type { BuilderClampOn, BuilderElement } from "@/lib/builder/types";
import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";

const W = 460;
const AXIS_W = 40; // left-most column: HAB ruler labels
const SPINE_X = 230; // the vertical spine sits roughly mid-canvas:
//   [clamp-on labels] <- SPINE_X -> [in-line element labels]
const PAD_TOP = 14;
const PAD_BOT = 14;
const ROW_PX = 28; // vertical pixels budgeted per item, for a readable minimum spacing

function truncate(s: string, n: number): string {
	return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** A "nice" axis step (1/2/2.5/5 ×10^n) giving roughly `targetTicks` divisions. */
function niceStep(range: number, targetTicks = 7): number {
	if (range <= 0) return 1;
	const raw = range / targetTicks;
	const mag = 10 ** Math.floor(Math.log10(raw));
	for (const c of [1, 2, 2.5, 5, 10]) {
		if (raw <= c * mag) return c * mag;
	}
	return 10 * mag;
}

interface NeutralHeights {
	/** height_neutral_m per in-line element, same order as `elements` */
	elements: number[];
	/** height_neutral_m per clamp-on, same order as `clampons` */
	clampons: number[];
}

/**
 * The as-designed mooring at rest (zero current) — a reference diagram you can
 * check instrument depths against regardless of what the current is doing to
 * the solved shape. Prefers the solver's actual zero-current equilibrium
 * (`neutral`, from the last analysis) when it still matches the current
 * design; otherwise falls back to a simple taut-line stack from each
 * element's own length, which is always available, even before the first
 * "Run analysis".
 */
export function StaticSchematic({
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
					Static schematic
				</Typography>
				<Typography variant="body2" color="text.secondary">
					Add elements and a water depth to see the as-designed diagram.
				</Typography>
			</Paper>
		);
	}

	// per-element mid-height from a naive taut-line stack (index 0 = top,
	// last = anchor), unless the solver's own zero-current heights are usable.
	const n = elements.length;
	const useNeutral = !!neutral && neutral.elements.length === n;
	const elementMid = useNeutral
		? (neutral as NeutralHeights).elements
		: computeElementSpans(elements).map((s) => s.mid);

	const clamponHeight = (c: BuilderClampOn, i: number) =>
		neutral && neutral.clampons.length === clampons.length
			? neutral.clampons[i]
			: c.heightM;

	const plotH = Math.max(
		440,
		(elements.length + clampons.length) * ROW_PX,
		Math.min(900, waterDepthM),
	);
	const H = PAD_TOP + plotH + PAD_BOT;
	const sz = (h: number) => PAD_TOP + (1 - h / waterDepthM) * plotH;

	const step = niceStep(waterDepthM);
	const ticks: number[] = [];
	for (let h = 0; h <= waterDepthM + 1e-6; h += step) ticks.push(h);
	if (ticks[ticks.length - 1] < waterDepthM - 1e-6) ticks.push(waterDepthM);

	return (
		<Paper
			variant="outlined"
			sx={{ p: 1.5, display: "flex", flexDirection: "column", height: "100%" }}
		>
			<Typography variant="overline" color="text.secondary">
				Static schematic
			</Typography>
			<Typography
				variant="caption"
				color="text.secondary"
				display="block"
				sx={{ mb: 0.5 }}
			>
				{useNeutral
					? "solver's zero-current rest shape"
					: "as-designed, no current applied"}
			</Typography>

			<Box sx={{ height: 560, overflowY: "auto" }}>
				<Box
					component="svg"
					viewBox={`0 0 ${W} ${H}`}
					sx={{ width: "100%", display: "block" }}
					role="img"
					aria-label="static mooring diagram, zero current"
				>
					<title>Static mooring diagram (zero current reference)</title>

					{/* axis ticks + gridlines */}
					{ticks.map((h) => (
						<g key={h}>
							<line
								x1={AXIS_W}
								y1={sz(h)}
								x2={W}
								y2={sz(h)}
								stroke={theme.palette.divider}
								strokeWidth={0.5}
							/>
							<text
								x={AXIS_W - 4}
								y={sz(h) + 3}
								fontSize={8}
								textAnchor="end"
								fill={theme.palette.text.secondary}
							>
								{Math.round(h)}
							</text>
						</g>
					))}
					<text x={2} y={10} fontSize={8} fill={theme.palette.text.secondary}>
						HAB(m)
					</text>

					{/* the spine */}
					<line
						x1={SPINE_X}
						y1={sz(0)}
						x2={SPINE_X}
						y2={sz(waterDepthM)}
						stroke={theme.palette.text.secondary}
						strokeWidth={1.5}
					/>
					{/* seabed + surface caps */}
					<line
						x1={SPINE_X - 8}
						y1={sz(0)}
						x2={SPINE_X + 8}
						y2={sz(0)}
						stroke={theme.palette.text.secondary}
						strokeWidth={2}
					/>
					<line
						x1={SPINE_X - 8}
						y1={sz(waterDepthM)}
						x2={SPINE_X + 8}
						y2={sz(waterDepthM)}
						stroke={theme.palette.info.main}
						strokeWidth={1.5}
						strokeDasharray="3 2"
					/>

					{/* in-line elements -> right of the spine */}
					{elements.map((el, i) => {
						const y = sz(elementMid[i]);
						const color = kindMeta(el.kind).color;
						const depth = waterDepthM - elementMid[i];
						return (
							<g key={el.uid}>
								<line
									x1={SPINE_X}
									y1={y}
									x2={SPINE_X + 10}
									y2={y}
									stroke={color}
									strokeWidth={1.5}
								/>
								<rect
									x={SPINE_X + 10}
									y={y - 5}
									width={12}
									height={10}
									rx={1.5}
									fill={color}
									stroke={theme.palette.background.paper}
								/>
								<text
									x={SPINE_X + 26}
									y={y - 1}
									fontSize={8.5}
									fill={theme.palette.text.primary}
								>
									{truncate(el.name, 26)}
								</text>
								<text
									x={SPINE_X + 26}
									y={y + 8}
									fontSize={7.5}
									fill={theme.palette.text.secondary}
								>
									{elementMid[i].toFixed(1)} HAB · {depth.toFixed(1)} deep
								</text>
							</g>
						);
					})}

					{/* clamp-ons -> left of the spine */}
					{clampons.map((c, i) => {
						const h = clamponHeight(c, i);
						const y = sz(h);
						const color = kindMeta(c.kind).color;
						const depth = waterDepthM - h;
						return (
							<g key={c.uid}>
								<line
									x1={SPINE_X - 10}
									y1={y}
									x2={SPINE_X}
									y2={y}
									stroke={color}
									strokeWidth={1.5}
								/>
								<rect
									x={SPINE_X - 20}
									y={y - 5}
									width={10}
									height={10}
									rx={1.5}
									fill={color}
									stroke={theme.palette.background.paper}
									transform={`rotate(45 ${SPINE_X - 15} ${y})`}
								/>
								<text
									x={SPINE_X - 24}
									y={y - 1}
									fontSize={8.5}
									textAnchor="end"
									fill={theme.palette.text.primary}
								>
									{truncate(c.name, 22)}
								</text>
								<text
									x={SPINE_X - 24}
									y={y + 8}
									fontSize={7.5}
									textAnchor="end"
									fill={theme.palette.text.secondary}
								>
									{h.toFixed(1)} HAB · {depth.toFixed(1)} deep
								</text>
							</g>
						);
					})}
				</Box>
			</Box>
		</Paper>
	);
}
