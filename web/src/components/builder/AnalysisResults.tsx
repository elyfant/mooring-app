"use client";

import type { components } from "@/lib/api/client";
import type {
	AnalyseResponse,
	BuilderClampOn,
	BuilderElement,
} from "@/lib/builder/types";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import {
	Alert,
	Box,
	Chip,
	Paper,
	Stack,
	Tab,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Tabs,
	Tooltip,
	Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { BackupPlot } from "./BackupPlot";

type Diagnostic = components["schemas"]["Diagnostic"];
type CriterionCheck = components["schemas"]["CriterionCheck"];

const n1 = (x: number) => x.toFixed(1);
const n2 = (x: number) => x.toFixed(2);

function Stat({
	label,
	value,
	hint,
}: {
	label: string;
	value: string;
	hint?: string;
}) {
	const body = (
		<Box>
			<Typography variant="caption" color="text.secondary" display="block">
				{label}
			</Typography>
			<Typography variant="body2" fontWeight={600}>
				{value}
			</Typography>
		</Box>
	);
	return hint ? (
		<Tooltip title={hint} arrow>
			{body}
		</Tooltip>
	) : (
		body
	);
}

function SummaryPane({ result }: { result: AnalyseResponse }) {
	const s = result.summary;
	const a = result.anchor;
	if (!s || !a) {
		return (
			<Alert severity="error">
				No equilibrium was found — see the Errors tab.
			</Alert>
		);
	}
	return (
		<Box
			sx={{
				display: "grid",
				gap: 2,
				gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
			}}
		>
			<Stat
				label="Mooring length"
				value={`${n2(s.mooring_length_m)} m`}
				hint="every in-line element's own nominal length added up"
			/>
			<Stat
				label="Top-float rest height"
				value={`${n2(s.top_float_height_neutral_m)} m`}
				hint="the solver's static/zero-current result — it runs the full quasi-static solve with the current set to zero."
			/>
			<Stat
				label="Top-float height with currents"
				value={`${n2(s.top_float_height_m)} m`}
				hint="the solver run with your actual current profile"
			/>
			<Stat
				label="Top-float blow-down"
				value={`${n2(s.top_float_blowdown_m)} m`}
			/>
			<Stat
				label="Reserve buoyancy (above anchor)"
				value={`${n1(s.net_buoyancy_kg)} kg`}
			/>
			<Stat
				label="Anchor tension"
				value={`${n1(a.total_tension_kg)} kg  (V ${n1(a.vertical_load_kg)}, H ${n1(
					a.horizontal_load_kg,
				)})`}
			/>
			<Stat
				label="Weight on the bottom"
				value={`${n1(a.weight_on_bottom_kg)} kg`}
			/>
			<Stat
				label="Safe anchor mass"
				value={`${n1(a.safe_wet_mass_kg)} kg wet · ${n1(
					a.safe_dry_lead_mass_kg,
				)} lead · ${n1(a.safe_dry_railway_iron_mass_kg)} railway iron`}
			/>
		</Box>
	);
}

/** "+433" or "-0.33/m" for a line — matches the builder list's own convention. */
function buoyancyLabel(b: number | undefined, isLine: boolean): string {
	if (b == null) return "—";
	return `${b > 0 ? "+" : ""}${b}${isLine ? "/m" : ""}`;
}

function ElementsPane({
	result,
	elements,
	clampons: builderClampons,
}: {
	result: AnalyseResponse;
	elements: BuilderElement[];
	clampons: BuilderClampOn[];
}) {
	const els = result.elements ?? [];
	const clampons = result.clampons ?? [];
	if (els.length === 0) {
		return (
			<Typography color="text.secondary">No per-element results.</Typography>
		);
	}
	return (
		<Stack spacing={2}>
			<Box sx={{ overflowX: "auto" }}>
				<Table size="small">
					<TableHead>
						<TableRow>
							<TableCell>#</TableCell>
							<TableCell>Element</TableCell>
							<TableCell align="right">static (m)</TableCell>
							<TableCell align="right">height (m)</TableCell>
							<TableCell align="right">weight/buoy (kg)</TableCell>
							<TableCell align="right">blow-down (m)</TableCell>
							<TableCell align="right">excursion (m)</TableCell>
							<TableCell align="right">tilt (°)</TableCell>
							<TableCell align="right">T top (kg)</TableCell>
							<TableCell align="right">T bot (kg)</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{els.map((e) => {
							const src = elements[e.index];
							return (
								<TableRow key={e.index}>
									<TableCell>{e.index + 1}</TableCell>
									<TableCell>{src?.shortName ?? e.name}</TableCell>
									<TableCell align="right">{n1(e.height_neutral_m)}</TableCell>
									<TableCell align="right">{n1(e.height_mid_m)}</TableCell>
									<TableCell align="right">
										{buoyancyLabel(src?.buoyancyKg, src?.kind === "line")}
									</TableCell>
									<TableCell align="right">{n2(e.blowdown_m)}</TableCell>
									<TableCell align="right">{n1(e.excursion_m)}</TableCell>
									<TableCell align="right">{n1(e.tilt_deg)}</TableCell>
									<TableCell align="right">{n1(e.tension_top_kg)}</TableCell>
									<TableCell align="right">{n1(e.tension_bottom_kg)}</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			</Box>

			{clampons.length > 0 && (
				<Box sx={{ overflowX: "auto" }}>
					<Typography variant="subtitle2" gutterBottom>
						Clamp-on devices
					</Typography>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell>Device</TableCell>
								<TableCell align="right">static (m)</TableCell>
								<TableCell align="right">height (m)</TableCell>
								<TableCell align="right">weight/buoy (kg)</TableCell>
								<TableCell align="right">blow-down (m)</TableCell>
								<TableCell align="right">excursion (m)</TableCell>
								<TableCell align="right">tilt (°)</TableCell>
								<TableCell align="right">on element</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{clampons.map((c) => {
								const src = builderClampons[c.index];
								return (
									<TableRow key={c.index}>
										<TableCell>{src?.shortName ?? c.name}</TableCell>
										<TableCell align="right">
											{n1(c.height_neutral_m)}
										</TableCell>
										<TableCell align="right">{n1(c.height_m)}</TableCell>
										<TableCell align="right">
											{buoyancyLabel(src?.buoyancyKg, false)}
										</TableCell>
										<TableCell align="right">{n2(c.blowdown_m)}</TableCell>
										<TableCell align="right">{n1(c.excursion_m)}</TableCell>
										<TableCell align="right">{n1(c.tilt_deg)}</TableCell>
										<TableCell align="right">
											{elements[c.host_element_index]?.shortName ??
												els[c.host_element_index]?.name ??
												c.host_element_index + 1}
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</Box>
			)}
		</Stack>
	);
}

function CriteriaPane({ checks }: { checks: CriterionCheck[] }) {
	if (checks.length === 0) {
		return (
			<Typography color="text.secondary">No criteria evaluated.</Typography>
		);
	}
	return (
		<Stack spacing={1}>
			{checks.map((c) => (
				<Stack key={c.code} direction="row" spacing={1.5} alignItems="center">
					<Chip
						size="small"
						color={c.passed ? "success" : "warning"}
						variant={c.passed ? "outlined" : "filled"}
						label={c.passed ? "ok" : "check"}
						sx={{ width: 66 }}
					/>
					<Typography variant="body2" sx={{ flex: 1 }}>
						{c.label}
					</Typography>
					<Typography variant="body2" color="text.secondary">
						{c.value} / {c.threshold} {c.unit}
					</Typography>
				</Stack>
			))}
		</Stack>
	);
}

function DiagnosticsPane({
	items,
	kind,
}: {
	items: Diagnostic[];
	kind: "warning" | "error";
}) {
	if (items.length === 0) {
		return (
			<Alert severity="success" variant="outlined">
				No {kind === "warning" ? "warnings" : "errors"}.
			</Alert>
		);
	}
	return (
		<Stack spacing={1}>
			{items.map((d, i) => (
				<Alert key={`${d.code}-${i}`} severity={kind}>
					<strong>{d.code}</strong>
					{d.element_index != null && ` · element ${d.element_index + 1}`} —{" "}
					{d.message}
				</Alert>
			))}
		</Stack>
	);
}

export function AnalysisResults({
	result,
	stale,
	elements,
	clampons,
	waterDepthM,
	neutral,
}: {
	result: AnalyseResponse;
	stale: boolean;
	elements: BuilderElement[];
	clampons: BuilderClampOn[];
	waterDepthM: number;
	neutral?: { elements: number[]; clampons: number[] };
}) {
	const warnings = result.warnings ?? [];
	const errors = result.errors ?? [];
	const checks = result.criteria_checks ?? [];
	const failed = checks.filter((c) => !c.passed).length;

	const panes = [
		{ label: "Summary", node: <SummaryPane result={result} /> },
		{
			label: "Elements",
			node: (
				<ElementsPane result={result} elements={elements} clampons={clampons} />
			),
		},
		{
			label: "Backup",
			node: (
				<BackupPlot
					elements={elements}
					clampons={clampons}
					waterDepthM={waterDepthM}
					neutral={neutral}
				/>
			),
		},
		{
			label: `Criteria${failed ? ` (${failed})` : ""}`,
			node: <CriteriaPane checks={checks} />,
		},
		{
			label: `Warnings${warnings.length ? ` (${warnings.length})` : ""}`,
			node: <DiagnosticsPane items={warnings} kind="warning" />,
		},
		{
			label: `Errors${errors.length ? ` (${errors.length})` : ""}`,
			node: <DiagnosticsPane items={errors} kind="error" />,
			danger: errors.length > 0,
		},
	];

	const [tab, setTab] = useState(0);
	const errorsTabIndex = panes.findIndex((p) => p.danger !== undefined);
	// jump to Errors on a failed analysis
	useEffect(() => {
		if (errors.length > 0) setTab(errorsTabIndex);
	}, [errors.length, errorsTabIndex]);

	return (
		<Paper variant="outlined">
			<Stack
				direction="row"
				spacing={1}
				alignItems="center"
				sx={{ px: 2, pt: 2, flexWrap: "wrap" }}
			>
				<Typography variant="h6" sx={{ flex: 1 }}>
					Analysis
				</Typography>
				<Chip
					size="small"
					icon={result.converged ? <CheckCircleIcon /> : <ErrorIcon />}
					color={result.converged ? "success" : "error"}
					label={
						result.converged
							? `converged · ${result.iterations} iter`
							: "not converged"
					}
				/>
				<Chip
					size="small"
					variant="outlined"
					label={`submoor ${result.submoor_version}`}
				/>
			</Stack>

			{stale && (
				<Alert severity="info" sx={{ mx: 2, mt: 1.5 }}>
					The design has changed since this analysis — run it again to refresh.
				</Alert>
			)}

			<Tabs
				value={tab}
				onChange={(_, v) => setTab(v)}
				variant="scrollable"
				scrollButtons="auto"
				sx={{ px: 1, mt: 1, borderBottom: 1, borderColor: "divider" }}
			>
				{panes.map((p) => (
					<Tab
						key={p.label}
						label={p.label}
						sx={p.danger ? { color: "error.main" } : undefined}
					/>
				))}
			</Tabs>

			<Box sx={{ p: 2 }}>{panes[tab].node}</Box>
		</Paper>
	);
}
