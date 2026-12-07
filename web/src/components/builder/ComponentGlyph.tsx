"use client";

import type { Kind } from "@/lib/builder/types";

const FLOAT_COLOR = "#f97316"; // floats render orange regardless of the kind's default colour
const CANISTER_FILL = "#f5d9b8";
const CANISTER_CAP = "#52525b";
const BREVIO_COLOR = "#7c3aed"; // purple, matches the "instrument" kind colour

/**
 * A tiny library of simple schematic shapes, one per general component
 * "silhouette" (ball float, capsule-shaped instrument/release, small ring
 * fastener, trapezoid anchor) — not photo-realistic, just enough shape to
 * read at a glance on a build-sheet diagram. Picked from `kind`, with a
 * couple of name-based exceptions ("float" alone covers both a ball float
 * and the small pickup-float marker; "release" covers both a plain release
 * and an LRT-style release with its own rope canister sitting beside it).
 *
 * `size="small"` is the clamped-onto-the-line look used for most clamp-ons
 * (everything except a threaded-through float, which sits on the line the
 * same way an in-line element does).
 */
export function ComponentGlyph({
	kind,
	name,
	cx,
	cy,
	color,
	outline,
	size = "normal",
}: {
	kind: Kind;
	name: string;
	cx: number;
	cy: number;
	color: string;
	/** stroke drawn around the filled shape, to separate it from the backbone line underneath */
	outline: string;
	size?: "normal" | "small";
}) {
	const n = name.toLowerCase();
	const small = size === "small";

	if (kind === "fastener") {
		// masterlink and the like: small grey ring, smaller than a pickup float
		const rx = small ? 2 : 2.6;
		const ry = small ? 2.5 : 3.2;
		return (
			<ellipse
				cx={cx}
				cy={cy}
				rx={rx}
				ry={ry}
				fill="#fff"
				stroke={color}
				strokeWidth={1.6}
			/>
		);
	}

	if (kind === "anchor") {
		// trapezoid, wide at the base — sits on the seabed
		const topHalf = 9;
		const botHalf = 15;
		const h = 8;
		const d = [
			`M ${cx - topHalf} ${cy - h}`,
			`L ${cx + topHalf} ${cy - h}`,
			`L ${cx + botHalf} ${cy + h}`,
			`L ${cx - botHalf} ${cy + h}`,
			"Z",
		].join(" ");
		return <path d={d} fill={color} stroke={outline} strokeWidth={1} />;
	}

	if (kind === "release" && n.includes("canister")) {
		// an LRT-style release with its own rope canister: two capsules
		// straddling the line, the release body (taller, with an acoustic
		// head cap) on one side and the canister on the other. A catalogue
		// variant with an RBR brevio3 clamped on between the canisters (name
		// carries "brevio") gets a third, purple capsule touching the
		// canister's outer edge — same spot a real clamp-on would sit.
		const hCanister = 14;
		const hBody = 18;
		const canisterX = cx - 9;
		const hasBrevio = n.includes("brevio");
		const hBrevio = 11;
		const wBrevio = 6;
		return (
			<g>
				{hasBrevio && (
					<rect
						x={canisterX - wBrevio}
						y={cy - hBrevio / 2}
						width={wBrevio}
						height={hBrevio}
						rx={wBrevio / 2}
						fill={BREVIO_COLOR}
						stroke={outline}
						strokeWidth={1}
					/>
				)}
				<rect
					x={canisterX}
					y={cy - hCanister / 2}
					width={8}
					height={hCanister}
					rx={3.5}
					fill={CANISTER_FILL}
					stroke={outline}
					strokeWidth={1}
				/>
				<rect
					x={cx + 1}
					y={cy - hBody / 2}
					width={8}
					height={hBody}
					rx={3.5}
					fill={CANISTER_FILL}
					stroke={outline}
					strokeWidth={1}
				/>
				<rect
					x={cx + 1.5}
					y={cy - hBody / 2 - 4}
					width={7}
					height={5}
					rx={1.5}
					fill={CANISTER_CAP}
				/>
			</g>
		);
	}

	if (kind === "release" || kind === "instrument") {
		// a capsule — the general shape of most instruments/releases
		const w = small ? 6 : 8;
		const h = small ? 11 : 16;
		return (
			<rect
				x={cx - w / 2}
				y={cy - h / 2}
				width={w}
				height={h}
				rx={w / 2}
				fill={color}
				stroke={outline}
				strokeWidth={1}
			/>
		);
	}

	if (kind === "float" && n.includes("lollipop")) {
		// twin marker floats threaded on a pole, with a small cap/flag fitting
		// at the top — the pole is drawn first so it reads as running through
		// the gap between the two balls, same as the real hardware.
		const r = 5;
		const gap = 5.5;
		return (
			<g>
				<line
					x1={cx}
					y1={cy - 9}
					x2={cx}
					y2={cy + r + 3}
					stroke="#3f3f46"
					strokeWidth={2}
				/>
				<rect
					x={cx - 3.5}
					y={cy - 14}
					width={7}
					height={5}
					rx={1}
					fill="#18181b"
				/>
				<circle
					cx={cx - gap}
					cy={cy}
					r={r}
					fill={FLOAT_COLOR}
					stroke={outline}
					strokeWidth={1}
				/>
				<circle
					cx={cx + gap}
					cy={cy}
					r={r}
					fill={FLOAT_COLOR}
					stroke={outline}
					strokeWidth={1}
				/>
			</g>
		);
	}

	if (kind === "float" && n.includes("double") && n.includes("pickup")) {
		// two pickup floats side by side
		const r = 3.5;
		const gap = 3.2;
		return (
			<g>
				<circle
					cx={cx - gap}
					cy={cy}
					r={r}
					fill={FLOAT_COLOR}
					stroke={outline}
					strokeWidth={1}
				/>
				<circle
					cx={cx + gap}
					cy={cy}
					r={r}
					fill={FLOAT_COLOR}
					stroke={outline}
					strokeWidth={1}
				/>
			</g>
		);
	}

	if (kind === "float") {
		const r = n.includes("pickup") ? 3.5 : 6;
		return (
			<circle
				cx={cx}
				cy={cy}
				r={r}
				fill={FLOAT_COLOR}
				stroke={outline}
				strokeWidth={1}
			/>
		);
	}

	// misc / anything else — a plain small box
	return (
		<rect
			x={cx - 6}
			y={cy - 5}
			width={12}
			height={10}
			rx={1.5}
			fill={color}
			stroke={outline}
			strokeWidth={1}
		/>
	);
}

const ROPE_COLOR = "#2563eb"; // one shared colour for every rope material
const CHAIN_COLOR = "#27272a";

/** Rope vs. chain look — chain stays visually distinct (thicker, link-hinted);
 * every other line material shares one rope colour, same as the real build
 * sheet (material is identified by its text label, not by colour). */
export function lineLook(name: string): {
	stroke: string;
	width: number;
	chain: boolean;
} {
	if (name.toLowerCase().includes("chain")) {
		return { stroke: CHAIN_COLOR, width: 5, chain: true };
	}
	return { stroke: ROPE_COLOR, width: 2, chain: false };
}
