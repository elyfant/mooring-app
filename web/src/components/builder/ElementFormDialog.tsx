"use client";

import {
	ANCHOR_MATERIALS,
	wetFromAirMass,
} from "@/lib/builder/anchorMaterials";
import { KIND_ORDER, kindMeta } from "@/lib/builder/kinds";
import { uid } from "@/lib/builder/state";
import type {
	AnchorMaterial,
	BuilderClampOn,
	BuilderElement,
	Kind,
} from "@/lib/builder/types";
import {
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	MenuItem,
	Stack,
	TextField,
	ToggleButton,
	ToggleButtonGroup,
	Typography,
} from "@mui/material";
import { useState } from "react";

type Role = "inline" | "clampon";

const num = (v: string) => (v === "" ? 0 : Number(v));

/** Add a new custom element, or edit the physical spec of one already in the
 * mooring (including a catalogue-sourced one — its component_ref is kept). */
export function ElementFormDialog({
	open,
	mode,
	initial,
	initialRole,
	initialHeightM,
	onClose,
	onSubmit,
}: {
	open: boolean;
	mode: "add" | "edit";
	initial?: BuilderElement | BuilderClampOn;
	initialRole?: Role;
	/** preset height for a brand-new clamp-on (e.g. the line it's being
	 *  added onto); ignored once `initial` has its own heightM */
	initialHeightM?: number;
	onClose: () => void;
	onSubmit: (item: BuilderElement | BuilderClampOn, role: Role) => void;
}) {
	// locked whenever the caller hands us a role — editing an existing item,
	// or adding a clamp-on for a specific line — left open only for the
	// generic "add a custom element" entry point
	const fixedRole = initialRole;
	const [role, setRole] = useState<Role>(fixedRole ?? "inline");
	const [name, setName] = useState(initial?.name ?? "");
	const [shortName, setShortName] = useState(initial?.shortName ?? "");
	const [longName, setLongName] = useState(initial?.longName ?? "");
	const [kind, setKind] = useState<Kind>(initial?.kind ?? "instrument");
	const [buoyancyKg, setBuoyancyKg] = useState(
		String(initial?.buoyancyKg ?? 0),
	);
	const [lengthM, setLengthM] = useState(String(initial?.lengthM ?? 1));
	const [heightM, setHeightM] = useState(
		String(
			(initial as BuilderClampOn | undefined)?.heightM ?? initialHeightM ?? 50,
		),
	);
	const [widthM, setWidthM] = useState(String(initial?.widthM ?? 0));
	const [diameterM, setDiameterM] = useState(String(initial?.diameterM ?? 0));
	const [drag, setDrag] = useState(String(initial?.drag ?? 1.3));
	const [breakingLoadKg, setBreakingLoadKg] = useState(
		initial?.breakingLoadKg != null ? String(initial.breakingLoadKg) : "",
	);
	// anchor-only: a material selection derives buoyancyKg from an air-mass
	// entry instead of the generic raw field below — null means "enter the
	// wet weight directly", same as every other kind
	const [anchorMaterial, setAnchorMaterial] = useState<AnchorMaterial | null>(
		initial?.anchorMaterial ?? null,
	);
	const [anchorAirMassKg, setAnchorAirMassKg] = useState(
		initial?.anchorAirMassKg != null ? String(initial.anchorAirMassKg) : "",
	);

	const effectiveRole = fixedRole ?? role;
	const derivingAnchorWeight = kind === "anchor" && anchorMaterial != null;
	const derivedWetKg = derivingAnchorWeight
		? -Math.abs(wetFromAirMass(num(anchorAirMassKg), anchorMaterial))
		: null;

	const submit = () => {
		const resolvedName =
			name.trim() || `custom ${kindMeta(kind).label.toLowerCase()}`;
		const base: BuilderElement = {
			uid: initial?.uid ?? uid(),
			componentRef: initial?.componentRef ?? null,
			name: resolvedName,
			// not filled in yet -> just mirror the name, same as the catalogue's
			// own rows; edit them later once there's something to put there
			shortName: shortName.trim() || resolvedName,
			longName: longName.trim() || shortName.trim() || resolvedName,
			kind,
			buoyancyKg: derivedWetKg ?? num(buoyancyKg),
			lengthM: num(lengthM),
			widthM: num(widthM),
			diameterM: num(diameterM),
			drag: num(drag),
			material: initial?.material ?? null,
			breakingLoadKg: breakingLoadKg === "" ? null : num(breakingLoadKg),
			anchorAirMassKg:
				kind === "anchor" && anchorAirMassKg !== ""
					? num(anchorAirMassKg)
					: null,
			anchorMaterial: kind === "anchor" ? anchorMaterial : null,
		};
		onSubmit(
			effectiveRole === "clampon" ? { ...base, heightM: num(heightM) } : base,
			effectiveRole,
		);
		onClose();
	};

	return (
		<Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
			<DialogTitle>
				{mode === "edit" ? "Edit element" : "Add a custom element"}
			</DialogTitle>
			<DialogContent>
				<Stack spacing={2} sx={{ pt: 1 }}>
					{mode === "edit" && initial?.componentRef && (
						<Typography variant="caption" color="text.secondary">
							From catalogue: {initial.componentRef}
						</Typography>
					)}

					<ToggleButtonGroup
						exclusive
						size="small"
						value={effectiveRole}
						disabled={fixedRole !== undefined}
						onChange={(_, v) => v && setRole(v)}
					>
						<ToggleButton value="inline">In-line</ToggleButton>
						<ToggleButton value="clampon">Clamp-on</ToggleButton>
					</ToggleButtonGroup>

					<TextField
						label="Name"
						size="small"
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
					<Stack direction="row" spacing={1}>
						<TextField
							label="Short name"
							helperText="schematic & table label"
							size="small"
							value={shortName}
							onChange={(e) => setShortName(e.target.value)}
						/>
						<TextField
							label="Long name"
							helperText="description, for later"
							size="small"
							value={longName}
							onChange={(e) => setLongName(e.target.value)}
						/>
					</Stack>
					<TextField
						select
						label="Kind"
						size="small"
						value={kind}
						onChange={(e) => setKind(e.target.value as Kind)}
					>
						{KIND_ORDER.map((k) => (
							<MenuItem key={k} value={k}>
								{kindMeta(k).label}
							</MenuItem>
						))}
					</TextField>

					{kind === "anchor" && (
						<Stack direction="row" spacing={1}>
							<TextField
								select
								label="Weight entry"
								size="small"
								value={anchorMaterial ?? ""}
								onChange={(e) =>
									setAnchorMaterial(
										(e.target.value || null) as AnchorMaterial | null,
									)
								}
								sx={{ minWidth: 170 }}
							>
								<MenuItem value="">Wet weight directly</MenuItem>
								{Object.entries(ANCHOR_MATERIALS).map(([key, m]) => (
									<MenuItem key={key} value={key}>
										{m.label} (air weight)
									</MenuItem>
								))}
							</TextField>
							{anchorMaterial != null && (
								<TextField
									label="Weight in air (kg)"
									helperText={`× ${ANCHOR_MATERIALS[anchorMaterial].wetFraction} = ${derivedWetKg != null ? Math.abs(derivedWetKg).toFixed(1) : "0.0"} kg wet`}
									size="small"
									type="number"
									value={anchorAirMassKg}
									onChange={(e) => setAnchorAirMassKg(e.target.value)}
								/>
							)}
						</Stack>
					)}

					<Stack direction="row" spacing={1}>
						<TextField
							label={kind === "line" ? "Buoyancy (kg/m)" : "Buoyancy (kg)"}
							helperText={
								derivingAnchorWeight ? "derived from air weight above" : "+ up"
							}
							size="small"
							type="number"
							value={
								derivingAnchorWeight
									? (derivedWetKg ?? 0).toFixed(1)
									: buoyancyKg
							}
							onChange={(e) => setBuoyancyKg(e.target.value)}
							disabled={derivingAnchorWeight}
						/>
						{effectiveRole === "clampon" ? (
							<TextField
								label="Height (m)"
								helperText="above sea bed"
								size="small"
								type="number"
								value={heightM}
								onChange={(e) => setHeightM(e.target.value)}
							/>
						) : (
							<TextField
								label={kind === "line" ? "Length (m)" : "Height (m)"}
								size="small"
								type="number"
								value={lengthM}
								onChange={(e) => setLengthM(e.target.value)}
							/>
						)}
					</Stack>

					<Stack direction="row" spacing={1}>
						<TextField
							label="Width (m)"
							size="small"
							type="number"
							value={widthM}
							onChange={(e) => setWidthM(e.target.value)}
						/>
						<TextField
							label="Diameter (m)"
							size="small"
							type="number"
							value={diameterM}
							onChange={(e) => setDiameterM(e.target.value)}
						/>
					</Stack>

					<Stack direction="row" spacing={1}>
						<TextField
							label="Drag Cd"
							size="small"
							type="number"
							value={drag}
							onChange={(e) => setDrag(e.target.value)}
						/>
						<TextField
							label="Breaking load (kg)"
							size="small"
							type="number"
							value={breakingLoadKg}
							onChange={(e) => setBreakingLoadKg(e.target.value)}
						/>
					</Stack>
				</Stack>
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose}>Cancel</Button>
				<Button variant="contained" onClick={submit}>
					{mode === "edit" ? "Save" : "Add"}
				</Button>
			</DialogActions>
		</Dialog>
	);
}
