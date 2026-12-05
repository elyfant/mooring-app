"use client";

import { functionalColor, kindMeta } from "@/lib/builder/kinds";
import type { BuilderAction } from "@/lib/builder/state";
import type { BuilderClampOn } from "@/lib/builder/types";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import {
	Box,
	IconButton,
	InputAdornment,
	Paper,
	Stack,
	TextField,
	ToggleButton,
	ToggleButtonGroup,
	Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState } from "react";
import { ElementGlyph } from "./ElementGlyph";

type HeightMode = "depth" | "hab";

function clamp(v: number, lo: number, hi: number): number {
	return Math.min(hi, Math.max(lo, v));
}

/**
 * One clamp-on device, rendered as a row indented under the line it's
 * hosted on (inferred from its height, same as everywhere else in the
 * builder — there's no explicit "attach to" assignment). Carries its own
 * depth/HAB display toggle, a UI preference rather than part of the saved
 * design. Used both nested under a line in `MooringElementList` and, with
 * `indent={false}`, in that list's "not on any line" fallback.
 */
export function ClampOnRow({
	clampon: c,
	waterDepthM,
	indent = true,
	dispatch,
	onEdit,
}: {
	clampon: BuilderClampOn;
	waterDepthM: number;
	indent?: boolean;
	dispatch: (a: BuilderAction) => void;
	onEdit: () => void;
}) {
	const [mode, setMode] = useState<HeightMode>("depth");
	const displayValue = mode === "depth" ? waterDepthM - c.heightM : c.heightM;

	const setHeightFromDisplay = (raw: number) => {
		const heightM =
			mode === "depth"
				? clamp(waterDepthM - raw, 0, waterDepthM)
				: clamp(raw, 0, waterDepthM);
		dispatch({ type: "updateClampon", uid: c.uid, patch: { heightM } });
	};

	const shade = functionalColor(c.kind, c.buoyancyKg);

	return (
		<Paper
			variant="outlined"
			sx={{
				p: 1,
				ml: indent ? 4 : 0,
				borderStyle: "dashed",
				bgcolor: shade ? alpha(shade, 0.12) : undefined,
			}}
		>
			<Stack spacing={0.75}>
				<Stack direction="row" spacing={1} alignItems="center">
					<ElementGlyph kind={c.kind} name={c.name} />
					<Box sx={{ minWidth: 0, flex: 1 }}>
						<Typography variant="body2" noWrap fontWeight={500}>
							{c.name}
						</Typography>
						<Typography variant="caption" color="text.secondary">
							{kindMeta(c.kind).label} · {c.buoyancyKg > 0 ? "+" : ""}
							{c.buoyancyKg} kg
						</Typography>
					</Box>
					<IconButton size="small" aria-label="edit" onClick={onEdit}>
						<EditOutlinedIcon fontSize="small" />
					</IconButton>
					<IconButton
						size="small"
						aria-label="remove"
						onClick={() => dispatch({ type: "removeClampon", uid: c.uid })}
					>
						<DeleteOutlineIcon fontSize="small" />
					</IconButton>
				</Stack>

				<Stack direction="row" spacing={1} alignItems="center">
					<ToggleButtonGroup
						exclusive
						size="small"
						value={mode}
						onChange={(_, v: HeightMode | null) => v && setMode(v)}
					>
						<ToggleButton value="depth">Depth</ToggleButton>
						<ToggleButton value="hab">HAB</ToggleButton>
					</ToggleButtonGroup>

					<TextField
						size="small"
						type="number"
						label={mode === "depth" ? "depth" : "height above seabed"}
						value={displayValue}
						onChange={(e) => setHeightFromDisplay(Number(e.target.value))}
						sx={{ width: 170 }}
						slotProps={{
							input: {
								endAdornment: <InputAdornment position="end">m</InputAdornment>,
							},
							htmlInput: { min: 0, max: waterDepthM, step: 0.1 },
						}}
					/>
				</Stack>
			</Stack>
		</Paper>
	);
}
