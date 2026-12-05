"use client";

import { computeElementSpans, findHostLineIndex } from "@/lib/builder/geometry";
import { kindMeta } from "@/lib/builder/kinds";
import type { BuilderClampOn, BuilderElement } from "@/lib/builder/types";
import { useMeasuredSize } from "@/lib/hooks/useMeasuredSize";
import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { ComponentGlyph, lineLook } from "./ComponentGlyph";

const W = 480;
const SPINE_X = 230; // [in-line elements] <- SPINE_X -> [clamp-ons], lines drawn on the spine itself
const PAD_TOP = 18; // room for the wavy surface line
const PAD_BOT = 30; // room for the clay-shaded seabed band
const ROW_PX = 28; // vertical pixels per "unit" row — a schematic list, not a depth scale
const SEABED_FILL = "#d9c4a0";

function truncate(s: string | undefined, n: number): string {
	if (!s) return "";
	return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** A compressed (not linear) row-height weight for a line's own length — so a
 * 1 m fastener-length line and a 130 m line read as visibly different
 * without a 130:1 literal ratio blowing out the whole diagram. */
function lineLengthWeight(lengthM: number): number {
	return 1 + Math.log10(Math.max(lengthM, 0.1) + 1);
}

/** A gently wavy horizontal line, built from alternating up/down quadratic
 * bezier bumps — the sea surface, not a plain ruled line. */
function wavePath(
	x0: number,
	x1: number,
	y: number,
	amp = 2.2,
	wavelength = 14,
): string {
	let d = `M ${x0} ${y}`;
	let x = x0;
	let up = true;
	while (x < x1 - 0.01) {
		const nx = Math.min(x + wavelength / 2, x1);
		const bumpY = up ? y - amp : y + amp;
		d += ` Q ${(x + nx) / 2} ${bumpY} ${nx} ${y}`;
		x = nx;
		up = !up;
	}
	return d;
}

interface NeutralHeights {
	/** height_neutral_m per in-line element, same order as `elements` */
	elements: number[];
	/** height_neutral_m per clamp-on, same order as `clampons` */
	clampons: number[];
}

/**
 * The as-designed mooring at rest — a build-sheet-style list (depth,
 * component, diagram, length/rope), not a depth-proportional plot: every
 * element gets a readable row regardless of how long the lines between them
 * actually are. In-line elements sit to the left of the spine, clamp-ons to
 * the right, and lines themselves become the spine segments they sit on.
 * Prefers the solver's actual zero-current equilibrium depths (`neutral`,
 * from the last analysis) for the printed depth figures when it still
 * matches the current design; otherwise falls back to a simple taut-line
 * stack from each element's own length.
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
	const { ref: boxRef, size } = useMeasuredSize<HTMLDivElement>();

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

	const n = elements.length;
	const useNeutral = !!neutral && neutral.elements.length === n;
	// physical heights — used only for the printed depth figures, not for layout
	const spans = computeElementSpans(elements);
	const elementHeight = useNeutral
		? (neutral as NeutralHeights).elements
		: spans.map((s) => s.mid);
	const clamponHeight = (c: BuilderClampOn, i: number) =>
		neutral && neutral.clampons.length === clampons.length
			? neutral.clampons[i]
			: c.heightM;

	// which line (if any) each clamp-on sits on, falling back to the nearest
	// line when its height doesn't land inside any line's own span. Hosting
	// is always decided from the clamp-on's own (static) heightM — the value
	// you actually set it to — never the solver's neutral height: otherwise
	// a short line's span can be narrower than the solver's run-to-run
	// wobble in that clamp-on's equilibrium height, and it'd hop to a
	// neighbouring line every time the analysis re-runs even though nothing
	// about the design changed.
	const hostedByLine = new Map<number, { c: BuilderClampOn; h: number }[]>();
	clampons.forEach((c, ci) => {
		const h = clamponHeight(c, ci);
		let idx = findHostLineIndex(c.heightM, elements, spans);
		if (idx === null) {
			let bestDist = Number.POSITIVE_INFINITY;
			elements.forEach((el, i) => {
				if (el.kind !== "line") return;
				const { bottom, top } = spans[i];
				const dist =
					c.heightM < bottom
						? bottom - c.heightM
						: c.heightM > top
							? c.heightM - top
							: 0;
				if (dist < bestDist) {
					bestDist = dist;
					idx = i;
				}
			});
		}
		if (idx === null) return;
		if (!hostedByLine.has(idx)) hostedByLine.set(idx, []);
		hostedByLine.get(idx)?.push({ c, h });
	});
	for (const list of hostedByLine.values()) list.sort((a, b) => b.h - a.h);

	// layout: one row-unit per in-line element, plus one extra row-unit per
	// clamp-on hosted on a line (so each gets its own readable slot). Small
	// hardware (fasteners: masterlinks, shackles, swivels, rings — connectors,
	// not instruments) get a small fixed-height sliver instead of a full row,
	// so they land close against whatever's above and below rather than
	// floating in open space — but still enough clearance that a tall
	// neighbouring glyph (e.g. a release with its own rope canister) never
	// overlaps it; a true 0-height row was too tight for that.
	const FASTENER_PX = 12;
	const rowUnits = elements.map((el, i) => {
		if (el.kind === "line") {
			const hosted = hostedByLine.get(i)?.length ?? 0;
			return Math.max(hosted, lineLengthWeight(el.lengthM));
		}
		if (el.kind === "fastener") return 0;
		return 1;
	});
	const totalUnits = rowUnits.reduce((a, b) => a + b, 0);
	const fastenerCount = elements.filter((el) => el.kind === "fastener").length;
	// a content-driven minimum (every row gets a readable size) raised to
	// whatever's actually available in the panel — so a short design doesn't
	// leave the card looking half-empty on a tall screen.
	const contentMinPlotH =
		Math.max(360, totalUnits * ROW_PX) + fastenerCount * FASTENER_PX;
	const measuredPlotH =
		size.width > 0 ? (size.height * W) / size.width - PAD_TOP - PAD_BOT : 0;
	const plotH = Math.max(contentMinPlotH, measuredPlotH);
	const unitPx = (plotH - fastenerCount * FASTENER_PX) / totalUnits;
	const seabedY = PAD_TOP + plotH;
	const H = seabedY + PAD_BOT;

	let cursor = PAD_TOP;
	const rowTop: number[] = [];
	const rowBot: number[] = [];
	for (let i = 0; i < n; i++) {
		rowTop[i] = cursor;
		cursor +=
			elements[i].kind === "fastener" ? FASTENER_PX : rowUnits[i] * unitPx;
		rowBot[i] = cursor;
	}

	const outline = theme.palette.background.paper;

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
					? "solver's zero-current rest shape, build-sheet order (not to depth scale) — grey figure is the as-designed depth"
					: "as-designed, build-sheet order (not to depth scale)"}
			</Typography>

			<Box ref={boxRef} sx={{ flex: 1, minHeight: 360, overflowY: "auto" }}>
				<Box
					component="svg"
					viewBox={`0 0 ${W} ${H}`}
					sx={{ width: "100%", display: "block" }}
					role="img"
					aria-label="static mooring build sheet, not to depth scale"
				>
					<title>
						Static mooring diagram (zero current reference, not to scale)
					</title>

					{/* sea surface — a light-blue wave, not a ruled line */}
					<path
						d={wavePath(2, W - 2, PAD_TOP)}
						fill="none"
						stroke="#38bdf8"
						strokeWidth={1.5}
						strokeLinecap="round"
					/>

					{/* seabed — black boundary, clay shading below */}
					<rect
						x={0}
						y={seabedY}
						width={W}
						height={H - seabedY}
						fill={SEABED_FILL}
					/>
					<line
						x1={2}
						y1={seabedY}
						x2={W - 2}
						y2={seabedY}
						stroke="#000"
						strokeWidth={2}
					/>
					<text x={4} y={seabedY + 11} fontSize={7.5} fill="#44403c">
						seabed · {waterDepthM.toFixed(0)} m
					</text>

					{/* backbone, thin and continuous; rope/chain segments sit on top.
					    Starts at the top element itself — nothing is strung above it. */}
					<line
						x1={SPINE_X}
						y1={
							elements[0].kind === "line"
								? rowTop[0]
								: (rowTop[0] + rowBot[0]) / 2
						}
						x2={SPINE_X}
						y2={seabedY}
						stroke={theme.palette.divider}
						strokeWidth={1.5}
					/>

					{elements.map((el, i) => {
						const isAnchor = el.kind === "anchor";
						const mid = isAnchor ? seabedY - 10 : (rowTop[i] + rowBot[i]) / 2;
						const hosted = hostedByLine.get(i) ?? [];

						if (el.kind === "line") {
							const look = lineLook(el.name);
							return (
								<g key={el.uid}>
									<line
										x1={SPINE_X}
										y1={rowTop[i]}
										x2={SPINE_X}
										y2={rowBot[i]}
										stroke={look.stroke}
										strokeWidth={look.width}
										strokeLinecap="round"
									/>
									{look.chain && (
										<line
											x1={SPINE_X}
											y1={rowTop[i]}
											x2={SPINE_X}
											y2={rowBot[i]}
											stroke={theme.palette.background.paper}
											strokeWidth={1.5}
											strokeDasharray="5 4"
										/>
									)}
									<text
										x={W - 4}
										y={mid - 1}
										fontSize={8.5}
										textAnchor="end"
										fill={theme.palette.text.primary}
									>
										{el.lengthM.toFixed(1)} m
									</text>
									<text
										x={W - 4}
										y={mid + 8}
										fontSize={7.5}
										textAnchor="end"
										fill={theme.palette.text.secondary}
									>
										{truncate(el.shortName, 22)}
									</text>

									{/* clamp-ons hosted on this line, one per sub-row. A threaded-through
									    float sits on the line itself, like an in-line element; anything
									    else (an instrument, a release) clamps onto the side of it. */}
									{hosted.map(({ c, h }, k) => {
										const y = rowTop[i] + unitPx * (k + 0.5);
										const color = kindMeta(c.kind).color;
										const depth = waterDepthM - h;
										const staticDepth = waterDepthM - c.heightM;
										const onSpine = c.kind === "float";
										const cx = onSpine ? SPINE_X : SPINE_X + 5;
										const textX = onSpine ? SPINE_X + 12 : SPINE_X + 11;
										return (
											<g key={c.uid}>
												<ComponentGlyph
													kind={c.kind}
													name={c.name}
													cx={cx}
													cy={y}
													color={color}
													outline={outline}
													size={onSpine ? "normal" : "small"}
												/>
												<text
													x={textX}
													y={y - 1}
													fontSize={8.5}
													fill={theme.palette.text.primary}
												>
													{truncate(c.shortName, 20)}
												</text>
												<text
													x={textX}
													y={y + 8}
													fontSize={7.5}
													fill={theme.palette.text.secondary}
												>
													{depth.toFixed(1)} m
												</text>
												{useNeutral && (
													<text
														x={textX}
														y={y + 17}
														fontSize={6.5}
														fill={theme.palette.text.disabled}
													>
														design {staticDepth.toFixed(1)} m
													</text>
												)}
											</g>
										);
									})}
								</g>
							);
						}

						// in-line point component -> drawn directly on the spine, label to the left.
						// Small hardware (fasteners) is just the glyph: no name, no depth,
						// and (via rowUnits above) no row of its own either.
						const color = kindMeta(el.kind).color;
						const depth = waterDepthM - elementHeight[i];
						const staticDepth = waterDepthM - spans[i].mid;
						const isHardware = el.kind === "fastener";
						return (
							<g key={el.uid}>
								<ComponentGlyph
									kind={el.kind}
									name={el.name}
									cx={SPINE_X}
									cy={mid}
									color={color}
									outline={outline}
								/>
								{!isHardware && (
									<>
										<text
											x={4}
											y={mid + 3}
											fontSize={7.5}
											fill={theme.palette.text.secondary}
										>
											{depth.toFixed(1)} m
										</text>
										{useNeutral && (
											<text
												x={4}
												y={mid + 12}
												fontSize={6.5}
												fill={theme.palette.text.disabled}
											>
												design {staticDepth.toFixed(1)} m
											</text>
										)}
										<text
											x={SPINE_X - 18}
											y={mid + 3}
											fontSize={8.5}
											textAnchor="end"
											fill={theme.palette.text.primary}
										>
											{truncate(el.shortName, 24)}
										</text>
									</>
								)}
							</g>
						);
					})}
				</Box>
			</Box>
		</Paper>
	);
}
