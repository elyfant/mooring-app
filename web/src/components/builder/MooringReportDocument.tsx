import { computeElementSpans, findHostLineIndex } from "@/lib/builder/geometry";
import type {
	AnalyseResponse,
	BuilderClampOn,
	BuilderElement,
	CurrentPoint,
	SeabedType,
} from "@/lib/builder/types";
import {
	Document,
	Image,
	Page,
	StyleSheet,
	Text,
	View,
} from "@react-pdf/renderer";

const styles = StyleSheet.create({
	page: { padding: 32, fontSize: 9, fontFamily: "Helvetica", color: "#1a1a1a" },
	h1: { fontSize: 16, fontWeight: 700, marginBottom: 2 },
	h2: { fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 6 },
	sub: { fontSize: 9, color: "#555", marginBottom: 10 },
	row: { flexDirection: "row" },
	statGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 4 },
	stat: { width: "25%", marginBottom: 8, paddingRight: 6 },
	statLabel: { fontSize: 7.5, color: "#666" },
	statValue: { fontSize: 10, fontWeight: 700 },
	table: { borderTop: "1 solid #ccc", borderLeft: "1 solid #ccc" },
	tr: { flexDirection: "row" },
	th: {
		flex: 1,
		padding: 3,
		fontSize: 7.5,
		fontWeight: 700,
		backgroundColor: "#f0f0f0",
		borderRight: "1 solid #ccc",
		borderBottom: "1 solid #ccc",
	},
	td: {
		flex: 1,
		padding: 3,
		fontSize: 8,
		borderRight: "1 solid #ccc",
		borderBottom: "1 solid #ccc",
	},
	tdRight: { textAlign: "right" },
	passOk: { color: "#1b7a1b" },
	passFail: { color: "#b23c17" },
	footer: {
		position: "absolute",
		bottom: 16,
		left: 32,
		right: 32,
		fontSize: 7,
		color: "#888",
		flexDirection: "row",
		justifyContent: "space-between",
	},
});

function n1(x: number | null | undefined): string {
	return x == null ? "—" : x.toFixed(1);
}

function buoyancyLabel(b: number | undefined, isLine: boolean): string {
	if (b == null) return "—";
	return `${b > 0 ? "+" : ""}${b} kg${isLine ? "/m" : ""}`;
}

/** An anchor entered via air weight + material reports its air weight here —
 * the number a field crew actually recognizes and orders — with the solver's
 * derived wet weight alongside for the curious; buoyancyKg stays the number
 * shown for every other element. */
function elementBuoyancyLabel(el: BuilderElement): string {
	if (el.anchorAirMassKg != null) {
		return `${el.anchorAirMassKg} kg air (${el.buoyancyKg.toFixed(1)} kg wet)`;
	}
	return buoyancyLabel(el.buoyancyKg, el.kind === "line");
}

/** Same grouping as the builder's own "Assembly list" (AssemblyList.tsx): a
 * deck-ready build sheet, each line's clamp-ons measured from both ends of
 * the reel, not just by height above the bed. */
function assemblyGroups(
	elements: BuilderElement[],
	clampons: BuilderClampOn[],
) {
	const spans = computeElementSpans(elements);
	return elements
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
}

function Stat({ label, value }: { label: string; value: string }) {
	return (
		<View style={styles.stat}>
			<Text style={styles.statLabel}>{label}</Text>
			<Text style={styles.statValue}>{value}</Text>
		</View>
	);
}

function Th({ children, w }: { children: string; w?: number }) {
	return <Text style={[styles.th, w ? { flex: w } : {}]}>{children}</Text>;
}

function Td({
	children,
	w,
	right,
}: {
	children: string;
	w?: number;
	right?: boolean;
}) {
	return (
		<Text
			style={[styles.td, w ? { flex: w } : {}, right ? styles.tdRight : {}]}
		>
			{children}
		</Text>
	);
}

function Footer({ generatedAt }: { generatedAt: Date }) {
	return (
		<View style={styles.footer} fixed>
			<Text>Generated {generatedAt.toLocaleString()} — Mooring Designer</Text>
			<Text
				render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
			/>
		</View>
	);
}

export function MooringReportDocument({
	name,
	waterDepthM,
	seabedType,
	anchorSafetyFactor,
	current,
	elements,
	clampons,
	result,
	schematic,
	generatedAt,
}: {
	name: string;
	waterDepthM: number;
	seabedType: SeabedType;
	anchorSafetyFactor: number | null;
	current: CurrentPoint[];
	elements: BuilderElement[];
	clampons: BuilderClampOn[];
	result: AnalyseResponse;
	schematic: { dataUrl: string; width: number; height: number } | null;
	generatedAt: Date;
}) {
	const s = result.summary;
	const a = result.anchor;
	const checks = result.criteria_checks ?? [];
	const els = result.elements ?? [];
	const cos = result.clampons ?? [];
	const warnings = result.warnings ?? [];
	const errors = result.errors ?? [];

	return (
		<Document title={`${name || "Mooring"} — report`}>
			<Page size="A4" style={styles.page}>
				<Text style={styles.h1}>{name || "Untitled mooring"}</Text>
				<Text style={styles.sub}>
					{waterDepthM} m water depth
					{seabedType !== "unknown" ? ` · ${seabedType} seabed` : ""} · anchor
					safety factor {anchorSafetyFactor ?? "1.5 (default)"} ·{" "}
					{result.converged
						? `converged in ${result.iterations} iterations`
						: "DID NOT CONVERGE"}
				</Text>

				<Text style={styles.h2}>Criteria</Text>
				<View style={styles.table}>
					{checks.map((c) => (
						<View key={c.code} style={styles.tr}>
							<Td w={3}>{c.label}</Td>
							<Td w={2} right>
								{`${c.value} / ${c.threshold} ${c.unit}`}
							</Td>
							<Text
								style={[styles.td, c.passed ? styles.passOk : styles.passFail]}
							>
								{c.passed ? "PASS" : "CHECK"}
							</Text>
						</View>
					))}
					{checks.length === 0 && (
						<View style={styles.tr}>
							<Td>No criteria evaluated.</Td>
						</View>
					)}
				</View>

				<Text style={styles.h2}>Summary</Text>
				{s && a ? (
					<View style={styles.statGrid}>
						<Stat
							label="Mooring length"
							value={`${n1(s.mooring_length_m)} m`}
						/>
						<Stat
							label="Top-float blow-down"
							value={`${n1(s.top_float_blowdown_m)} m`}
						/>
						<Stat
							label="Reserve buoyancy (above anchor)"
							value={`${n1(s.net_buoyancy_kg)} kg`}
						/>
						<Stat
							label="Anchor tension (V / H)"
							value={`${n1(a.total_tension_kg)} (${n1(a.vertical_load_kg)} / ${n1(a.horizontal_load_kg)}) kg`}
						/>
						<Stat
							label="Weight on the bottom"
							value={`${n1(a.weight_on_bottom_kg)} kg`}
						/>
						<Stat
							label="Safe anchor mass (wet)"
							value={`${n1(a.safe_wet_mass_kg)} kg`}
						/>
						<Stat
							label="Safe anchor mass (dry lead)"
							value={`${n1(a.safe_dry_lead_mass_kg)} kg`}
						/>
						<Stat
							label="Safe anchor mass (dry railway iron)"
							value={`${n1(a.safe_dry_railway_iron_mass_kg)} kg`}
						/>
					</View>
				) : (
					<Text>No equilibrium was found — see warnings/errors below.</Text>
				)}

				{(warnings.length > 0 || errors.length > 0) && (
					<>
						<Text style={styles.h2}>Warnings &amp; errors</Text>
						{errors.map((d, i) => (
							<Text key={`e-${d.code}-${i}`} style={styles.passFail}>
								ERROR [{d.code}
								{d.element_index != null
									? ` · element ${d.element_index + 1}`
									: ""}
								]: {d.message}
							</Text>
						))}
						{warnings.map((d, i) => (
							<Text key={`w-${d.code}-${i}`}>
								WARNING [{d.code}
								{d.element_index != null
									? ` · element ${d.element_index + 1}`
									: ""}
								]: {d.message}
							</Text>
						))}
					</>
				)}

				<Footer generatedAt={generatedAt} />
			</Page>

			<Page size="A4" style={styles.page}>
				<Text style={styles.h2}>Bill of materials — in-line elements</Text>
				<View style={styles.table}>
					<View style={styles.tr}>
						<Th w={0.5}>#</Th>
						<Th w={2.5}>Element</Th>
						<Th w={1}>Kind</Th>
						<Th w={1.2}>Weight/buoy</Th>
						<Th w={1}>Length (m)</Th>
						<Th w={1.2}>Tension top/bot (kg)</Th>
						<Th w={1}>Tilt (°)</Th>
					</View>
					{elements.map((el, i) => {
						const e = els.find((x) => x.index === i);
						return (
							<View key={el.uid} style={styles.tr}>
								<Td w={0.5}>{String(i + 1)}</Td>
								<Td w={2.5}>{el.shortName || el.name}</Td>
								<Td w={1}>{el.kind}</Td>
								<Td w={1.2}>{elementBuoyancyLabel(el)}</Td>
								<Td w={1} right>
									{el.lengthM.toFixed(2)}
								</Td>
								<Td w={1.2} right>
									{e
										? `${n1(e.tension_top_kg)} / ${n1(e.tension_bottom_kg)}`
										: "—"}
								</Td>
								<Td w={1} right>
									{e ? n1(e.tilt_deg) : "—"}
								</Td>
							</View>
						);
					})}
				</View>

				{clampons.length > 0 && (
					<>
						<Text style={styles.h2}>Bill of materials — clamp-ons</Text>
						<View style={styles.table}>
							<View style={styles.tr}>
								<Th w={2.5}>Device</Th>
								<Th w={1.2}>Weight/buoy</Th>
								<Th w={1}>Height HAB (m)</Th>
								<Th w={1.3}>On element</Th>
								<Th w={1}>Tilt (°)</Th>
							</View>
							{clampons.map((c, i) => {
								const r = cos.find((x) => x.index === i);
								const hostIdx = r?.host_element_index;
								const host =
									hostIdx != null ? elements[hostIdx]?.shortName : undefined;
								return (
									<View key={c.uid} style={styles.tr}>
										<Td w={2.5}>{c.shortName || c.name}</Td>
										<Td w={1.2}>{buoyancyLabel(c.buoyancyKg, false)}</Td>
										<Td w={1} right>
											{c.heightM.toFixed(1)}
										</Td>
										<Td w={1.3}>{host ?? "—"}</Td>
										<Td w={1} right>
											{r ? n1(r.tilt_deg) : "—"}
										</Td>
									</View>
								);
							})}
						</View>
					</>
				)}

				{(() => {
					const groups = assemblyGroups(elements, clampons);
					if (groups.length === 0) return null;
					return (
						<>
							<Text style={styles.h2}>Assembly list</Text>
							<Text style={styles.sub}>
								Clamp-ons grouped onto the line whose span their height falls on
								— distances measured from each end of the reel.
							</Text>
							{groups.map(({ el, i, span, items }) => (
								<View key={el.uid} style={{ marginBottom: 10 }}>
									<Text
										style={{ fontSize: 8.5, fontWeight: 700, marginBottom: 3 }}
									>
										{el.name} · #{i + 1} ({span.top.toFixed(1)} m HAB at the
										top, {el.lengthM.toFixed(1)} m long)
									</Text>
									<View style={styles.table}>
										<View style={styles.tr}>
											<Th w={2}>Item</Th>
											<Th>from top (m)</Th>
											<Th>from bottom (m)</Th>
											<Th>depth (m)</Th>
											<Th>HAB (m)</Th>
										</View>
										{items.map(({ c, fromTop, fromBottom }) => (
											<View key={c.uid} style={styles.tr}>
												<Td w={2}>{c.shortName || c.name}</Td>
												<Td right>{fromTop.toFixed(1)}</Td>
												<Td right>{fromBottom.toFixed(1)}</Td>
												<Td right>{(waterDepthM - c.heightM).toFixed(1)}</Td>
												<Td right>{c.heightM.toFixed(1)}</Td>
											</View>
										))}
									</View>
								</View>
							))}
						</>
					);
				})()}

				<Text style={styles.h2}>Environment — current profile</Text>
				<View style={styles.table}>
					<View style={styles.tr}>
						<Th>Height above bed (m)</Th>
						<Th>u (m/s, E)</Th>
						<Th>v (m/s, N)</Th>
					</View>
					{current.map((c) => (
						<View key={c.uid} style={styles.tr}>
							<Td right>{c.zM.toFixed(1)}</Td>
							<Td right>{c.uMs.toFixed(3)}</Td>
							<Td right>{c.vMs.toFixed(3)}</Td>
						</View>
					))}
					{current.length === 0 && (
						<View style={styles.tr}>
							<Td>No current profile set — zero current assumed.</Td>
						</View>
					)}
				</View>

				<Footer generatedAt={generatedAt} />
			</Page>

			{schematic && (
				<Page size="A4" style={styles.page}>
					<Text style={styles.h2}>Static schematic</Text>
					<Text style={styles.sub}>
						As-designed, build-sheet order — not to depth scale.
					</Text>
					<Image
						src={schematic.dataUrl}
						style={{
							width: "100%",
							height: undefined,
							aspectRatio: schematic.width / schematic.height,
						}}
					/>
					<Footer generatedAt={generatedAt} />
				</Page>
			)}
		</Document>
	);
}
