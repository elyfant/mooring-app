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
} from "@mui/material";
import { useState } from "react";

type Role = "inline" | "clampon";

const num = (v: string) => (v === "" ? 0 : Number(v));

export function AddCustomElementDialog({
	open,
	onClose,
	onAdd,
}: {
	open: boolean;
	onClose: () => void;
	onAdd: (item: BuilderElement | BuilderClampOn, role: Role) => void;
}) {
	const [role, setRole] = useState<Role>("inline");
	const [name, setName] = useState("");
	const [kind, setKind] = useState<Kind>("instrument");
	const [buoyancyKg, setBuoyancyKg] = useState("0");
	const [lengthM, setLengthM] = useState("1");
	const [heightM, setHeightM] = useState("50");
	const [widthM, setWidthM] = useState("0");
	const [diameterM, setDiameterM] = useState("0");
	const [drag, setDrag] = useState("1.3");
	const [breakingLoadKg, setBreakingLoadKg] = useState("");

	const submit = () => {
		const base: BuilderElement = {
			uid: uid(),
			componentRef: null,
			name: name.trim() || `custom ${kindMeta(kind).label.toLowerCase()}`,
			kind,
			buoyancyKg: num(buoyancyKg),
			lengthM: num(lengthM),
			widthM: num(widthM),
			diameterM: num(diameterM),
			drag: num(drag),
			material: null,
			breakingLoadKg: breakingLoadKg === "" ? null : num(breakingLoadKg),
		};
		onAdd(role === "clampon" ? { ...base, heightM: num(heightM) } : base, role);
		onClose();
	};

	return (
		<Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
			<DialogTitle>Add a custom element</DialogTitle>
			<DialogContent>
				<Stack spacing={2} sx={{ pt: 1 }}>
					<ToggleButtonGroup
						exclusive
						size="small"
						value={role}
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
						{role === "clampon" ? (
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
					Add
				</Button>
			</DialogActions>
		</Dialog>
	);
}
