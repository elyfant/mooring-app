import type { BuilderClampOn, BuilderElement } from "./types";

export interface ElementSpan {
	bottom: number;
	top: number;
	mid: number;
}

/**
 * Per-element [bottom, top] height-above-bed from a naive taut-line stack:
 * index 0 (the top of `elements`) stacks down from the surface side, the last
 * element (the anchor) sits at height 0. No current, no sag — just each
 * element's own length laid end to end. Used wherever we need an "as-designed"
 * height before (or absent) a real solver result: the static schematic, and
 * bounding/labelling where a clamp-on can sit along a given line.
 */
export function computeElementSpans(elements: BuilderElement[]): ElementSpan[] {
	const n = elements.length;
	const spans: ElementSpan[] = new Array(n);
	let h = 0;
	for (let i = n - 1; i >= 0; i--) {
		const bottom = h;
		const top = h + elements[i].lengthM;
		spans[i] = { bottom, top, mid: (bottom + top) / 2 };
		h = top;
	}
	return spans;
}

/**
 * Which line (if any) a clamp-on's height falls on, inferred purely from its
 * height — there's no explicit "attach to" assignment any more, so a
 * clamp-on is on whichever line's own span (from `computeElementSpans`)
 * contains its height. Returns the line's index in `elements`, or null if
 * the height doesn't land on any line (e.g. it's within a non-line
 * element's own span, or outside the stack entirely).
 */
export function findHostLineIndex(
	heightM: number,
	elements: BuilderElement[],
	spans: ElementSpan[],
): number | null {
	const eps = 1e-6;
	for (let i = 0; i < elements.length; i++) {
		if (elements[i].kind !== "line") continue;
		const { bottom, top } = spans[i];
		if (heightM >= bottom - eps && heightM <= top + eps) return i;
	}
	return null;
}

export interface BackupPoint {
	height: number;
	cumulativeKg: number;
	label: string;
}

export interface BackupProfile {
	points: BackupPoint[];
	totalKg: number;
}

/**
 * The MDD/NIWA "backup" diagnostic: net buoyancy (weight-negative,
 * flotation-positive) summed from the anchor upward, one running total per
 * item (in-line elements and clamp-ons together, sorted bottom to top by
 * height). `totalKg` is the grand total — the whole mooring's net buoyancy,
 * same convention as each item's own `buoyancyKg`.
 *
 * This is the plain cumulative-from-anchor curve, not NIWA's checkmoo.m
 * variant (which re-baselines the curve to a chosen acoustic-release node for
 * a post-release recovery check) — that needs a release element singled out,
 * which not every design here has.
 */
export function computeBackupProfile(
	elements: BuilderElement[],
	clampons: BuilderClampOn[],
	neutral?: { elements: number[]; clampons: number[] },
): BackupProfile {
	const n = elements.length;
	const useNeutral = !!neutral && neutral.elements.length === n;
	const elementHeight = useNeutral
		? (neutral as { elements: number[] }).elements
		: computeElementSpans(elements).map((s) => s.mid);

	const items = elements.map((el, i) => ({
		height: elementHeight[i],
		buoyancyKg: el.buoyancyKg,
		label: el.name,
	}));

	const useNeutralClampons =
		useNeutral && neutral?.clampons.length === clampons.length;
	clampons.forEach((c, i) => {
		items.push({
			height: useNeutralClampons
				? (neutral as { clampons: number[] }).clampons[i]
				: c.heightM,
			buoyancyKg: c.buoyancyKg,
			label: c.name,
		});
	});

	items.sort((a, b) => a.height - b.height);

	let running = 0;
	const points: BackupPoint[] = items.map((it) => {
		running += it.buoyancyKg;
		return { height: it.height, cumulativeKg: running, label: it.label };
	});

	return { points, totalKg: running };
}
