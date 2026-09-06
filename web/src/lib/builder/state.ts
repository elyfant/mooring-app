import { arrayMove } from "@dnd-kit/sortable";
import type {
	AnalyseRequest,
	BuilderClampOn,
	BuilderElement,
	BuilderState,
	ComponentOut,
	CurrentPoint,
	Kind,
} from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

export const initialState: BuilderState = {
	name: "Untitled mooring",
	waterDepthM: 200,
	seabedType: "unknown",
	elements: [],
	clampons: [],
	current: [
		{ uid: uid(), zM: 200, uMs: 0.5, vMs: 0 },
		{ uid: uid(), zM: 0, uMs: 0, vMs: 0 },
	],
};

function baseFromCatalogue(c: ComponentOut): Omit<BuilderElement, "uid"> {
	const isLine = c.kind === "line";
	return {
		componentRef: c.slug,
		name: c.name,
		kind: c.kind as Kind,
		buoyancyKg: c.buoyancy_kg,
		lengthM: c.length_m ?? (isLine ? 10 : 0.1),
		widthM: c.width_m ?? 0,
		diameterM: c.diameter_m ?? 0,
		drag: c.drag,
		material: c.material,
		breakingLoadKg: c.breaking_load_kg,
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
					{ uid: uid(), zM: state.waterDepthM / 2, uMs: 0, vMs: 0 },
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
					{ uid: uid(), zM: initialState.waterDepthM, uMs: 0.5, vMs: 0 },
					{ uid: uid(), zM: 0, uMs: 0, vMs: 0 },
				],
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
					points: [...s.current]
						.sort((a, b) => b.zM - a.zM)
						.map((p) => ({ z_m: p.zM, u_ms: p.uMs, v_ms: p.vMs, w_ms: 0 })),
				},
			],
		},
	};
}

// --------------------------------------------------------------------------- //
// draft persistence (per-browser convenience only)
// --------------------------------------------------------------------------- //

const DRAFT_KEY = "mooring.draft";

export function loadDraft(): BuilderState | null {
	try {
		const raw = window.localStorage.getItem(DRAFT_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as BuilderState;
		if (!Array.isArray(parsed.elements) || !Array.isArray(parsed.current))
			return null;
		return parsed;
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
