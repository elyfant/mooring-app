import { arrayMove } from "@dnd-kit/sortable";
import type {
	AnalyseRequest,
	AnalyseResponse,
	AnchorMaterial,
	BuilderClampOn,
	BuilderElement,
	BuilderState,
	ComponentOut,
	CurrentPoint,
	Kind,
	MooringIn,
	MooringOut,
} from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

export const initialState: BuilderState = {
	name: "Untitled mooring",
	waterDepthM: 200,
	seabedType: "unknown",
	elements: [],
	clampons: [],
	current: [
		{ uid: uid(), depthM: 0, uMs: 0.5, vMs: 0 },
		{ uid: uid(), depthM: 200, uMs: 0, vMs: 0 },
	],
	anchorSafetyFactor: null,
};

function baseFromCatalogue(c: ComponentOut): Omit<BuilderElement, "uid"> {
	const isLine = c.kind === "line";
	return {
		componentRef: c.slug,
		name: c.name,
		shortName: c.short_name || c.name,
		longName: c.long_name || c.short_name || c.name,
		kind: c.kind as Kind,
		buoyancyKg: c.buoyancy_kg,
		lengthM: c.length_m ?? (isLine ? 10 : 0.1),
		widthM: c.width_m ?? 0,
		diameterM: c.diameter_m ?? 0,
		drag: c.drag,
		material: c.material,
		breakingLoadKg: c.breaking_load_kg,
		anchorAirMassKg: null,
		anchorMaterial: null,
	};
}

export function elementFromCatalogue(c: ComponentOut): BuilderElement {
	return { uid: uid(), ...baseFromCatalogue(c) };
}

export function clampOnFromCatalogue(
	c: ComponentOut,
	heightM: number,
): BuilderClampOn {
	return { uid: uid(), heightM, ...baseFromCatalogue(c) };
}

// --------------------------------------------------------------------------- //
// reducer
// --------------------------------------------------------------------------- //

export type BuilderAction =
	| { type: "setName"; value: string }
	| { type: "setSeabed"; value: BuilderState["seabedType"] }
	| { type: "setWaterDepth"; value: number }
	| { type: "setAnchorSafetyFactor"; value: number | null }
	| { type: "addElement"; element: BuilderElement }
	| { type: "addClampon"; clampon: BuilderClampOn }
	| { type: "updateElement"; uid: string; patch: Partial<BuilderElement> }
	| { type: "updateClampon"; uid: string; patch: Partial<BuilderClampOn> }
	| { type: "removeElement"; uid: string }
	| { type: "removeClampon"; uid: string }
	| { type: "moveElement"; fromUid: string; toUid: string }
	| { type: "addCurrentPoint" }
	| { type: "updateCurrentPoint"; uid: string; patch: Partial<CurrentPoint> }
	| { type: "removeCurrentPoint"; uid: string }
	| { type: "load"; state: BuilderState }
	| { type: "reset" };

export function reducer(
	state: BuilderState,
	action: BuilderAction,
): BuilderState {
	switch (action.type) {
		case "setName":
			return { ...state, name: action.value };
		case "setSeabed":
			return { ...state, seabedType: action.value };
		case "setWaterDepth":
			return { ...state, waterDepthM: action.value };
		case "setAnchorSafetyFactor":
			return { ...state, anchorSafetyFactor: action.value };
		case "addElement":
			return { ...state, elements: [...state.elements, action.element] };
		case "addClampon":
			return { ...state, clampons: [...state.clampons, action.clampon] };
		case "updateElement":
			return {
				...state,
				elements: state.elements.map((e) =>
					e.uid === action.uid ? { ...e, ...action.patch } : e,
				),
			};
		case "updateClampon":
			return {
				...state,
				clampons: state.clampons.map((c) =>
					c.uid === action.uid ? { ...c, ...action.patch } : c,
				),
			};
		case "removeElement":
			return {
				...state,
				elements: state.elements.filter((e) => e.uid !== action.uid),
			};
		case "removeClampon":
			return {
				...state,
				clampons: state.clampons.filter((c) => c.uid !== action.uid),
			};
		case "moveElement": {
			const from = state.elements.findIndex((e) => e.uid === action.fromUid);
			const to = state.elements.findIndex((e) => e.uid === action.toUid);
			if (from === -1 || to === -1 || from === to) return state;
			return { ...state, elements: arrayMove(state.elements, from, to) };
		}
		case "addCurrentPoint":
			return {
				...state,
				current: [
					...state.current,
					{ uid: uid(), depthM: state.waterDepthM / 2, uMs: 0, vMs: 0 },
				],
			};
		case "updateCurrentPoint":
			return {
				...state,
				current: state.current.map((p) =>
					p.uid === action.uid ? { ...p, ...action.patch } : p,
				),
			};
		case "removeCurrentPoint":
			return {
				...state,
				current: state.current.filter((p) => p.uid !== action.uid),
			};
		case "load":
			return action.state;
		case "reset":
			return {
				...initialState,
				current: [
					{ uid: uid(), depthM: 0, uMs: 0.5, vMs: 0 },
					{ uid: uid(), depthM: initialState.waterDepthM, uMs: 0, vMs: 0 },
				],
				anchorSafetyFactor: null,
			};
	}
}

// --------------------------------------------------------------------------- //
// derived
// --------------------------------------------------------------------------- //

export function canAnalyse(s: BuilderState): boolean {
	return s.elements.length >= 2 && s.waterDepthM > 0 && s.current.length >= 2;
}

export function toAnalyseRequest(s: BuilderState): AnalyseRequest {
	const el = (e: BuilderElement) => ({
		component_ref: e.componentRef,
		name: e.name,
		kind: e.kind,
		buoyancy_kg: e.buoyancyKg,
		length_m: e.lengthM,
		width_m: e.widthM,
		diameter_m: e.diameterM,
		drag: e.drag,
		material: e.material,
		breaking_load_kg: e.breakingLoadKg,
	});
	return {
		schema_version: "1",
		mooring: {
			name: s.name,
			water_depth_m: s.waterDepthM,
			seabed_type: s.seabedType,
			elements: s.elements.map(el),
			clampons: s.clampons.map((c) => ({ ...el(c), height_m: c.heightM })),
		},
		flow: {
			kind: "static",
			profiles: [
				{
					// convert depth-below-surface (the editing/storage convention)
					// to the solver's height-above-bed convention here, at the
					// request boundary
					points: [...s.current]
						.sort((a, b) => a.depthM - b.depthM)
						.map((p) => ({
							z_m: s.waterDepthM - p.depthM,
							u_ms: p.uMs,
							v_ms: p.vMs,
							w_ms: 0,
						})),
				},
			],
		},
		criteria:
			s.anchorSafetyFactor != null
				? { anchor_safety_factor: s.anchorSafetyFactor }
				: undefined,
	};
}

// --------------------------------------------------------------------------- //
// saved-mooring (server) round-trip
// --------------------------------------------------------------------------- //

function elToMooringIn(e: BuilderElement) {
	return {
		component_ref: e.componentRef,
		name: e.name,
		short_name: e.shortName || null,
		long_name: e.longName || null,
		kind: e.kind,
		buoyancy_kg: e.buoyancyKg,
		length_m: e.lengthM,
		width_m: e.widthM,
		diameter_m: e.diameterM,
		drag: e.drag,
		material: e.material,
		breaking_load_kg: e.breakingLoadKg,
		anchor_air_mass_kg: e.anchorAirMassKg,
		anchor_material: e.anchorMaterial,
	};
}

/** Builds the save payload; `analysis` snapshots the last result alongside the
 *  design when it still matches (so the moorings list can show pass/fail). */
export function toMooringIn(
	s: BuilderState,
	analysis?: { request: AnalyseRequest; response: AnalyseResponse } | null,
): MooringIn {
	return {
		name: s.name,
		water_depth_m: s.waterDepthM,
		seabed_type: s.seabedType,
		elements: s.elements.map(elToMooringIn),
		clampons: s.clampons.map((c) => ({
			...elToMooringIn(c),
			height_m: c.heightM,
		})),
		// server storage is height-above-bed (z_m); convert here, same as
		// toAnalyseRequest
		current: s.current.map((p) => ({
			z_m: s.waterDepthM - p.depthM,
			u_ms: p.uMs,
			v_ms: p.vMs,
			w_ms: 0,
		})),
		analysis: analysis
			? {
					request: analysis.request as unknown as Record<string, unknown>,
					response: analysis.response as unknown as Record<string, unknown>,
				}
			: undefined,
	};
}

function elFromMooringOut(
	e: MooringOut["elements"][number],
): Omit<BuilderElement, "uid"> {
	return {
		componentRef: e.component_ref ?? null,
		name: e.name,
		shortName: e.short_name || e.name,
		longName: e.long_name || e.short_name || e.name,
		kind: e.kind as Kind,
		buoyancyKg: e.buoyancy_kg,
		lengthM: e.length_m,
		widthM: e.width_m,
		diameterM: e.diameter_m,
		drag: e.drag,
		material: e.material ?? null,
		breakingLoadKg: e.breaking_load_kg ?? null,
		anchorAirMassKg: e.anchor_air_mass_kg ?? null,
		anchorMaterial: (e.anchor_material as AnchorMaterial | null) ?? null,
	};
}

/** Rebuilds builder state from a loaded, previously-saved mooring. */
export function fromMooringOut(m: MooringOut): BuilderState {
	// server storage is height-above-bed (z_m); convert to depth-below-surface
	const current =
		m.current.length > 0
			? m.current.map((p) => ({
					uid: uid(),
					depthM: m.water_depth_m - p.z_m,
					uMs: p.u_ms,
					vMs: p.v_ms,
				}))
			: [
					{ uid: uid(), depthM: 0, uMs: 0.5, vMs: 0 },
					{ uid: uid(), depthM: m.water_depth_m, uMs: 0, vMs: 0 },
				];
	return {
		name: m.name,
		waterDepthM: m.water_depth_m,
		seabedType: (m.seabed_type ?? "unknown") as BuilderState["seabedType"],
		elements: m.elements.map((e) => ({ uid: uid(), ...elFromMooringOut(e) })),
		clampons: m.clampons.map((c) => ({
			uid: uid(),
			...elFromMooringOut(c),
			heightM: c.height_m,
		})),
		current,
		anchorSafetyFactor: null, // not persisted server-side yet; reverts to default on load
	};
}

// --------------------------------------------------------------------------- //
// draft persistence (per-browser convenience only)
// --------------------------------------------------------------------------- //

const DRAFT_KEY = "mooring.draft";

// a draft saved before shortName/longName (or the anchor air-mass fields)
// existed won't have them; backfill so older drafts don't crash the
// schematic/results labelling.
function withNameFallbacks<T extends BuilderElement>(el: T): T {
	return {
		...el,
		shortName: el.shortName || el.name,
		longName: el.longName || el.shortName || el.name,
		anchorAirMassKg: el.anchorAirMassKg ?? null,
		anchorMaterial: el.anchorMaterial ?? null,
	};
}

export function loadDraft(): BuilderState | null {
	try {
		const raw = window.localStorage.getItem(DRAFT_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as BuilderState;
		if (!Array.isArray(parsed.elements) || !Array.isArray(parsed.current))
			return null;
		return {
			...parsed,
			elements: parsed.elements.map(withNameFallbacks),
			clampons: (parsed.clampons ?? []).map(withNameFallbacks),
			// older drafts stored height-above-bed as `zM`; convert to the
			// current depth-below-surface convention so they don't silently
			// misinterpret as depth
			current: parsed.current.map((p) => {
				const legacy = p as unknown as { zM?: number };
				return legacy.zM != null && p.depthM == null
					? {
							uid: p.uid,
							depthM: parsed.waterDepthM - legacy.zM,
							uMs: p.uMs,
							vMs: p.vMs,
						}
					: p;
			}),
			anchorSafetyFactor: parsed.anchorSafetyFactor ?? null,
		};
	} catch {
		return null;
	}
}

export function saveDraft(state: BuilderState): void {
	try {
		window.localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
	} catch {}
}

export function clearDraft(): void {
	try {
		window.localStorage.removeItem(DRAFT_KEY);
	} catch {}
}
