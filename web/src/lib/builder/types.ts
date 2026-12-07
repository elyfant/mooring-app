import type { components } from "@/lib/api/client";

export type Kind = components["schemas"]["Kind"];
export type SeabedType = components["schemas"]["SeabedType"];
export type AnalyseRequest = components["schemas"]["AnalyseRequest"];
export type AnalyseResponse = components["schemas"]["AnalyseResponse"];
export type ComponentOut = components["schemas"]["ComponentOut"];
export type MooringIn = components["schemas"]["MooringIn"];
export type MooringOut = components["schemas"]["MooringOut"];
export type MooringSummaryOut = components["schemas"]["MooringSummaryOut"];

/** One in-line element in the mooring being built. Carries the resolved physical
 *  values (copied from the catalogue at add-time) plus a per-instance length. */
export interface BuilderElement {
	uid: string;
	componentRef: string | null; // catalogue slug, or null for a custom element
	name: string;
	shortName: string; // schematic/analysis-table label
	longName: string; // fuller description, not yet surfaced anywhere
	kind: Kind;
	buoyancyKg: number; // net, +up; per-metre when kind === "line"
	lengthM: number; // deployed length for a line; the component's own height otherwise
	widthM: number;
	diameterM: number;
	drag: number;
	material: number | null;
	breakingLoadKg: number | null;
	// anchor-only: the dry/air mass people actually order and lift, and the
	// material it's derived from — buoyancyKg (above) is always the solver's
	// wet weight, computed from these via ANCHOR_MATERIALS; null when
	// buoyancyKg was entered directly instead (e.g. a non-anchor, or an
	// anchor whose wet weight you already know).
	anchorAirMassKg: number | null;
	anchorMaterial: AnchorMaterial | null;
}

export type AnchorMaterial = "lead" | "railway_iron";

/** A device clamped onto the line at a fixed height above the sea bed. */
export interface BuilderClampOn extends BuilderElement {
	heightM: number;
}

export interface CurrentPoint {
	uid: string;
	// depth below the sea surface — fixed regardless of water depth, so
	// changing waterDepthM doesn't silently move every current point's
	// physical position. Converted to the solver's height-above-bed (z_m)
	// convention at the API/save boundary (toAnalyseRequest, toMooringIn).
	depthM: number;
	uMs: number;
	vMs: number;
}

export interface BuilderState {
	name: string;
	waterDepthM: number;
	seabedType: SeabedType;
	elements: BuilderElement[]; // index 0 = top, last = anchor
	clampons: BuilderClampOn[];
	current: CurrentPoint[];
	anchorSafetyFactor: number | null; // null = server default (1.5, WHOI/MDD)
}
