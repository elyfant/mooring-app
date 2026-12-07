import type { SensitivityScanResult } from "@/components/builder/CurrentSensitivity";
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

function n2(x: number | null | undefined): string {
	return x == null ? "—" : x.toFixed(2);
}

/** Resultant speed of an (u, v) current vector. */
function currentMagnitude(uMs: number, vMs: number): number {
	return Math.hypot(uMs, vMs);
}

/** Compass bearing (°T, clockwise from North) the current is flowing
 *  *towards* — u is east, v is north, so this is the standard oceanographic
 *  "current direction" convention (as opposed to wind's "coming from"). */
function currentDirectionDeg(uMs: number, vMs: number): number {
	return (Math.atan2(uMs, vMs) * (180 / Math.PI) + 360) % 360;
}

/** Worst (largest) instrument tilt across every in-line element in a result —
 *  mirrors the same figure the current-sensitivity scan uses on screen. */
function worstTiltDeg(resp: AnalyseResponse): number {
	return Math.max(0, ...(resp.elements ?? []).map((e) => e.tilt_deg));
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
	sensitivityScan,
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
	sensitivityScan?: SensitivityScanResult | null;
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
				<Text style={styles.h2}>Elements — analysis results</Text>
				<Text style={styles.sub}>
					Every in-line element, as solved under the current profile below —
					static (zero-current) height and the blown-down height/excursion it
					settles to under load.
				</Text>
				<View style={styles.table}>
					<View style={styles.tr}>
						<Th w={0.4}>#</Th>
						<Th w={1.8}>Element</Th>
						<Th w={0.9}>Static (m)</Th>
						<Th w={0.9}>Height (m)</Th>
						<Th w={1}>Weight/buoy</Th>
						<Th w={0.9}>Blow-down (m)</Th>
						<Th w={0.9}>Excursion (m)</Th>
						<Th w={0.7}>Tilt (°)</Th>
						<Th w={0.8}>T top (kg)</Th>
						<Th w={0.8}>T bot (kg)</Th>
					</View>
					{elements.map((el, i) => {
						const e = els.find((x) => x.index === i);
						return (
							<View key={el.uid} style={styles.tr}>
								<Td w={0.4}>{String(i + 1)}</Td>
								<Td w={1.8}>{el.shortName || el.name}</Td>
								<Td w={0.9} right>
									{e ? n1(e.height_neutral_m) : "—"}
								</Td>
								<Td w={0.9} right>
									{e ? n1(e.height_mid_m) : "—"}
								</Td>
								<Td w={1}>{elementBuoyancyLabel(el)}</Td>
								<Td w={0.9} right>
									{e ? n2(e.blowdown_m) : "—"}
								</Td>
								<Td w={0.9} right>
									{e ? n1(e.excursion_m) : "—"}
								</Td>
								<Td w={0.7} right>
									{e ? n1(e.tilt_deg) : "—"}
								</Td>
								<Td w={0.8} right>
									{e ? n1(e.tension_top_kg) : "—"}
								</Td>
								<Td w={0.8} right>
									{e ? n1(e.tension_bottom_kg) : "—"}
								</Td>
							</View>
						);
					})}
				</View>

				{clampons.length > 0 && (
					<>
						<Text style={styles.h2}>Clamp-ons — analysis results</Text>
						<View style={styles.table}>
							<View style={styles.tr}>
								<Th w={1.8}>Device</Th>
								<Th w={0.9}>Static (m)</Th>
								<Th w={0.9}>Height (m)</Th>
								<Th w={1}>Weight/buoy</Th>
								<Th w={0.9}>Blow-down (m)</Th>
								<Th w={0.9}>Excursion (m)</Th>
								<Th w={0.7}>Tilt (°)</Th>
								<Th w={1.3}>On element</Th>
							</View>
							{clampons.map((c, i) => {
								const r = cos.find((x) => x.index === i);
								const hostIdx = r?.host_element_index;
								const host =
									hostIdx != null ? elements[hostIdx]?.shortName : undefined;
								return (
									<View key={c.uid} style={styles.tr}>
										<Td w={1.8}>{c.shortName || c.name}</Td>
										<Td w={0.9} right>
											{r ? n1(r.height_neutral_m) : "—"}
										</Td>
										<Td w={0.9} right>
											{c.heightM.toFixed(1)}
										</Td>
										<Td w={1}>{buoyancyLabel(c.buoyancyKg, false)}</Td>
										<Td w={0.9} right>
											{r ? n2(r.blowdown_m) : "—"}
										</Td>
										<Td w={0.9} right>
											{r ? n1(r.excursion_m) : "—"}
										</Td>
										<Td w={0.7} right>
											{r ? n1(r.tilt_deg) : "—"}
										</Td>
										<Td w={1.3}>{host ?? "—"}</Td>
									</View>
								);
							})}
						</View>
					</>
				)}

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
				<Text style={styles.sub}>
					Direction is the compass bearing (°T) the current flows towards,
					clockwise from North — not the meteorological "from" convention.
				</Text>
				<View style={styles.table}>
					<View style={styles.tr}>
						<Th>Depth below surface (m)</Th>
						<Th>u (m/s, E)</Th>
						<Th>v (m/s, N)</Th>
						<Th>Magnitude (m/s)</Th>
						<Th>Direction (°T)</Th>
					</View>
					{[...current]
						.sort((a, b) => a.depthM - b.depthM)
						.map((c) => (
							<View key={c.uid} style={styles.tr}>
								<Td right>{c.depthM.toFixed(1)}</Td>
								<Td right>{c.uMs.toFixed(3)}</Td>
								<Td right>{c.vMs.toFixed(3)}</Td>
								<Td right>{n2(currentMagnitude(c.uMs, c.vMs))}</Td>
								<Td right>{n1(currentDirectionDeg(c.uMs, c.vMs))}</Td>
							</View>
						))}
					{current.length === 0 && (
						<View style={styles.tr}>
							<Td>No current profile set — zero current assumed.</Td>
						</View>
					)}
				</View>

				{sensitivityScan && sensitivityScan.points.length > 0 && (
					<>
						<Text style={styles.h2}>Current sensitivity (scanned)</Text>
						<Text style={styles.sub}>
							{sensitivityScan.thresholdK != null
								? `Estimated current at which the anchor stops holding: ×${sensitivityScan.thresholdK.toFixed(2)} the configured profile — a top-of-profile (near-surface) current of ${n2(sensitivityScan.baseMag * sensitivityScan.thresholdK)} m/s (configured baseline: ${n2(sensitivityScan.baseMag)} m/s).`
								: `The anchor kept holding across the whole tested range (up to ×${Math.max(...sensitivityScan.points.map((p) => p.k)).toFixed(1)}, a top-of-profile current of ${n2(sensitivityScan.baseMag * Math.max(...sensitivityScan.points.map((p) => p.k)))} m/s) — something else (blow-down or tilt) will limit this design before the anchor does.`}
						</Text>
						<View style={styles.table}>
							<View style={styles.tr}>
								<Th>×</Th>
								<Th>Top-of-profile (m/s)</Th>
								<Th>Blow-down (m)</Th>
								<Th>Tilt (° worst)</Th>
								<Th>Weight on bottom (kg)</Th>
								<Th>Holding?</Th>
							</View>
							{sensitivityScan.points.map((p) => {
								const isThreshold =
									sensitivityScan.thresholdK != null &&
									Math.abs(p.k - sensitivityScan.thresholdK) < 1e-6;
								const wob = p.resp.anchor?.weight_on_bottom_kg ?? null;
								return (
									<View key={p.k} style={styles.tr}>
										<Text
											style={[styles.td, isThreshold ? styles.passFail : {}]}
										>
											{`×${p.k.toFixed(2)}`}
										</Text>
										<Td right>{n2(sensitivityScan.baseMag * p.k)}</Td>
										<Td right>
											{p.resp.summary
												? n2(p.resp.summary.top_float_blowdown_m)
												: "—"}
										</Td>
										<Td right>{n1(worstTiltDeg(p.resp))}</Td>
										<Td right>{wob != null ? n1(wob) : "—"}</Td>
										<Text
											style={[
												styles.td,
												wob != null && wob >= 0
													? styles.passFail
													: styles.passOk,
											]}
										>
											{wob != null && wob < 0 ? "yes" : "NO — dragging"}
										</Text>
									</View>
								);
							})}
						</View>
					</>
				)}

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
