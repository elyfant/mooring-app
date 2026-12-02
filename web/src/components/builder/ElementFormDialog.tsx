"use client";

import { KIND_ORDER, kindMeta } from "@/lib/builder/kinds";
import { uid } from "@/lib/builder/state";
import type { BuilderClampOn, BuilderElement, Kind } from "@/lib/builder/types";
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
	onClose,
	onSubmit,
}: {
	open: boolean;
	mode: "add" | "edit";
	initial?: BuilderElement | BuilderClampOn;
	initialRole?: Role;
	onClose: () => void;
	onSubmit: (item: BuilderElement | BuilderClampOn, role: Role) => void;
}) {
	const fixedRole = mode === "edit" ? (initialRole ?? "inline") : undefined;
	const [role, setRole] = useState<Role>(fixedRole ?? "inline");
	const [name, setName] = useState(initial?.name ?? "");
	const [kind, setKind] = useState<Kind>(initial?.kind ?? "instrument");
	const [buoyancyKg, setBuoyancyKg] = useState(
		String(initial?.buoyancyKg ?? 0),
	);
	const [lengthM, setLengthM] = useState(String(initial?.lengthM ?? 1));
	const [heightM, setHeightM] = useState(
		String((initial as BuilderClampOn | undefined)?.heightM ?? 50),
	);
	const [widthM, setWidthM] = useState(String(initial?.widthM ?? 0));
	const [diameterM, setDiameterM] = useState(String(initial?.diameterM ?? 0));
	const [drag, setDrag] = useState(String(initial?.drag ?? 1.3));
	const [breakingLoadKg, setBreakingLoadKg] = useState(
		initial?.breakingLoadKg != null ? String(initial.breakingLoadKg) : "",
	);

	const effectiveRole = fixedRole ?? role;

	const submit = () => {
		const base: BuilderElement = {
			uid: initial?.uid ?? uid(),
			componentRef: initial?.componentRef ?? null,
			name: name.trim() || `custom ${kindMeta(kind).label.toLowerCase()}`,
			kind,
			buoyancyKg: num(buoyancyKg),
			lengthM: num(lengthM),
			widthM: num(widthM),
			diameterM: num(diameterM),
			drag: num(drag),
			material: initial?.material ?? null,
			breakingLoadKg: breakingLoadKg === "" ? null : num(breakingLoadKg),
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
						disabled={mode === "edit"}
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

					<Stack direction="row" spacing={1}>
						<TextField
							label={kind === "line" ? "Buoyancy (kg/m)" : "Buoyancy (kg)"}
							helperText="+ up"
							size="small"
							type="number"
							value={buoyancyKg}
							onChange={(e) => setBuoyancyKg(e.target.value)}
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
