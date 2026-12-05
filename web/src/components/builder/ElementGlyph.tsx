"use client";

import { KIND_META, kindMeta } from "@/lib/builder/kinds";
import type { Kind } from "@/lib/builder/types";
import { useTheme } from "@mui/material/styles";
import { ComponentGlyph, lineLook } from "./ComponentGlyph";

// a fixed internal coordinate box, big enough for the widest schematic glyph
// (the anchor trapezoid); the svg's viewBox scales it to whatever `size` asks for
const BOX = 36;
const MID = BOX / 2;

/** The catalogue/list-row icon — the exact same shape `StaticSchematic` draws
 * for this component, not a separate simplified icon set. */
export function ElementGlyph({
	kind,
	name = "",
	size = 28,
}: {
	kind: string;
	name?: string;
	size?: number;
}) {
	const theme = useTheme();
	const meta = kindMeta(kind);
	const safeKind: Kind = (KIND_META[kind as Kind] ? kind : "misc") as Kind;
	const outline = theme.palette.background.paper;

	return (
		<svg
			width={size}
			height={size}
			viewBox={`0 0 ${BOX} ${BOX}`}
			role="img"
			aria-label={meta.label}
			style={{ flexShrink: 0 }}
		>
			<title>{meta.label}</title>
			{safeKind === "line" ? (
				<line
					x1={MID}
					y1={3}
					x2={MID}
					y2={BOX - 3}
					stroke={lineLook(name).stroke}
					strokeWidth={lineLook(name).width}
					strokeLinecap="round"
				/>
			) : (
				<ComponentGlyph
					kind={safeKind}
					name={name}
					cx={MID}
					cy={MID}
					color={meta.color}
					outline={outline}
				/>
			)}
		</svg>
	);
}
