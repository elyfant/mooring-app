import type { Kind } from "./types";

interface KindMeta {
	label: string;
	color: string;
	/** simple schematic glyph, drawn in a 24×24 box, uses currentColor */
	glyph: React.ReactNode;
}

const g = (children: React.ReactNode) => (
	// decorative — the enclosing element carries the label
	<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">
		{children}
	</svg>
);

export const KIND_META: Record<Kind, KindMeta> = {
	float: {
		label: "Float",
		color: "#0891b2",
		glyph: g(<circle cx={12} cy={12} r={8} fill="currentColor" />),
	},
	line: {
		label: "Line",
		color: "#64748b",
		glyph: g(
			<rect x={10} y={2} width={4} height={20} rx={1} fill="currentColor" />,
		),
	},
	fastener: {
		label: "Fastener",
		color: "#94a3b8",
		glyph: g(
			<path
				d="M8 6a4 4 0 0 1 8 0v3M16 18a4 4 0 0 1-8 0v-3"
				fill="none"
				stroke="currentColor"
				strokeWidth={2.5}
			/>,
		),
	},
	instrument: {
		label: "Instrument",
		color: "#7c3aed",
		glyph: g(
			<rect x={4} y={4} width={16} height={16} rx={3} fill="currentColor" />,
		),
	},
	release: {
		label: "Release",
		color: "#ea580c",
		glyph: g(
			<path d="M12 3l7 4v6c0 4-3 6-7 8-4-2-7-4-7-8V7z" fill="currentColor" />,
		),
	},
	anchor: {
		label: "Anchor",
		color: "#334155",
		glyph: g(<path d="M4 20L12 4l8 16z" fill="currentColor" />),
	},
	misc: {
		label: "Other",
		color: "#a3a3a3",
		glyph: g(
			<rect x={7} y={7} width={10} height={10} rx={2} fill="currentColor" />,
		),
	},
};

export function kindMeta(kind: string): KindMeta {
	return KIND_META[kind as Kind] ?? KIND_META.misc;
}

// --------------------------------------------------------------------------- //
// row shading — a different colour channel from the glyphs above: this one
// groups by what the component DOES for the mooring (flotation / sensing /
// anchoring / tension), not by catalogue kind, so it's a plain lookup rather
// than reusing KIND_META's colours.
// --------------------------------------------------------------------------- //

const FUNCTIONAL_COLOR = {
	flotation: "#f59e0b", // orange
	instrument: "#16a34a", // green
	anchor: "#6b7280", // gray
	line: "#3b82f6", // blue
	release: "#dc2626", // red
} as const;

/**
 * The shading colour for a placed element's row, or null for kinds with no
 * assigned colour (fastener / misc, unless they're net buoyant).
 * Positive buoyancy (it's doing flotation's job) wins over kind — e.g. a
 * "float" is always orange, but so is anything else with buoyancyKg > 0,
 * including an acoustic release that happens to be net buoyant.
 */
export function functionalColor(kind: Kind, buoyancyKg: number): string | null {
	if (buoyancyKg > 0 || kind === "float") return FUNCTIONAL_COLOR.flotation;
	if (kind === "instrument") return FUNCTIONAL_COLOR.instrument;
	if (kind === "anchor") return FUNCTIONAL_COLOR.anchor;
	if (kind === "line") return FUNCTIONAL_COLOR.line;
	if (kind === "release") return FUNCTIONAL_COLOR.release;
	return null;
}

export const KIND_ORDER: Kind[] = [
	"float",
	"instrument",
	"line",
	"fastener",
	"release",
	"anchor",
	"misc",
];
