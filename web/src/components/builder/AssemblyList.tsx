"use client";

import { computeElementSpans, findHostLineIndex } from "@/lib/builder/geometry";
import type { BuilderClampOn, BuilderElement } from "@/lib/builder/types";
import {
	Paper,
	Stack,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Typography,
} from "@mui/material";

const n1 = (x: number) => x.toFixed(1);

/**
 * A deck-ready build sheet: for each line with one or more clamp-ons sitting
 * on it — inferred from height, not an explicit assignment — list them
 * top-to-bottom with the distances you'd actually measure out on a reel of
 * rope (from each end), plus depth and height-above-bed for cross-checking
 * against the rest of the app.
 */
export function AssemblyList({
	elements,
	clampons,
	waterDepthM,
}: {
	elements: BuilderElement[];
	clampons: BuilderClampOn[];
	waterDepthM: number;
}) {
	const spans = computeElementSpans(elements);

	const groups = elements
		.map((el, i) => ({ el, i, span: spans[i] }))
		.filter(({ el }) => el.kind === "line")
		.map(({ el, i, span }) => ({
			el,
			i,
			span,
			items: clampons
				.filter((c) => findHostLineIndex(c.heightM, elements, spans) === i)
				.map((c) => ({
					c,
					fromTop: Math.max(0, span.top - c.heightM),
					fromBottom: Math.max(0, c.heightM - span.bottom),
				}))
				.sort((a, b) => a.fromTop - b.fromTop),
		}))
		.filter((g) => g.items.length > 0);

	if (groups.length === 0) return null;

	return (
		<Stack spacing={2}>
			<Typography variant="overline" color="text.secondary">
				Assembly list
			</Typography>
			<Typography variant="caption" color="text.secondary">
				Clamp-ons grouped onto the line whose span their height falls on.
			</Typography>
			{groups.map(({ el, i, span, items }) => (
				<Paper key={el.uid} variant="outlined" sx={{ p: 1.5 }}>
					<Typography variant="subtitle2" gutterBottom>
						{el.name} · #{i + 1} ({span.top.toFixed(1)} m HAB at the top,{" "}
						{el.lengthM.toFixed(1)} m long)
					</Typography>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell>Item</TableCell>
								<TableCell align="right">from top (m)</TableCell>
								<TableCell align="right">from bottom (m)</TableCell>
								<TableCell align="right">depth (m)</TableCell>
								<TableCell align="right">HAB (m)</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{items.map(({ c, fromTop, fromBottom }) => (
								<TableRow key={c.uid}>
									<TableCell>{c.name}</TableCell>
									<TableCell align="right">{n1(fromTop)}</TableCell>
									<TableCell align="right">{n1(fromBottom)}</TableCell>
									<TableCell align="right">
										{n1(waterDepthM - c.heightM)}
									</TableCell>
									<TableCell align="right">{n1(c.heightM)}</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</Paper>
			))}
		</Stack>
	);
}
