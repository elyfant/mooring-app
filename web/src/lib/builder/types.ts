import type { components } from "@/lib/api/client";

export type Kind = components["schemas"]["Kind"];
export type SeabedType = components["schemas"]["SeabedType"];
export type AnalyseRequest = components["schemas"]["AnalyseRequest"];
export type AnalyseResponse = components["schemas"]["AnalyseResponse"];
export type ComponentOut = components["schemas"]["ComponentOut"];

/** One in-line element in the mooring being built. Carries the resolved physical
 *  values (copied from the catalogue at add-time) plus a per-instance length. */
export interface BuilderElement {
	uid: string;
	componentRef: string | null; // catalogue slug, or null for a custom element
	name: string;
	kind: Kind;
	buoyancyKg: number; // net, +up; per-metre when kind === "line"
	lengthM: number; // deployed length for a line; the component's own height otherwise
	widthM: number;
	diameterM: number;
	drag: number;
	material: number | null;
	breakingLoadKg: number | null;
}

/** A device clamped onto the line at a fixed height above the sea bed. */
export interface BuilderClampOn extends BuilderElement {
	heightM: number;
}

export interface CurrentPoint {
	uid: string;
	zM: number; // height above the sea bed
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
}
