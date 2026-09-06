"use client";

import { kindMeta } from "@/lib/builder/kinds";
import type { BuilderAction } from "@/lib/builder/state";
import type { BuilderClampOn } from "@/lib/builder/types";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
	Box,
	IconButton,
	InputAdornment,
	Paper,
	Stack,
	TextField,
	Typography,
} from "@mui/material";
import { ElementGlyph } from "./ElementGlyph";

export function ClampOnList({
	clampons,
	dispatch,
}: {
	clampons: BuilderClampOn[];
	dispatch: (a: BuilderAction) => void;
}) {
	if (clampons.length === 0) return null;

	return (
		<Stack spacing={1}>
			<Typography variant="overline" color="text.secondary">
				Clamp-on devices
			</Typography>
			{clampons.map((c) => (
				<Paper
					key={c.uid}
					variant="outlined"
					sx={{ p: 1, display: "flex", alignItems: "center", gap: 1 }}
				>
					<ElementGlyph kind={c.kind} />
					<Box sx={{ minWidth: 0, flex: 1 }}>
						<Typography variant="body2" noWrap fontWeight={500}>
							{c.name}
						</Typography>
						<Typography variant="caption" color="text.secondary">
							{kindMeta(c.kind).label} · {c.buoyancyKg > 0 ? "+" : ""}
							{c.buoyancyKg} kg
						</Typography>
					</Box>
					<TextField
						size="small"
						type="number"
						label="height"
						value={c.heightM}
						onChange={(e) =>
							dispatch({
								type: "updateClampon",
								uid: c.uid,
								patch: { heightM: Number(e.target.value) },
							})
						}
						sx={{ width: 108 }}
						slotProps={{
							input: {
								endAdornment: <InputAdornment position="end">m</InputAdornment>,
							},
						}}
					/>
					<IconButton
						size="small"
						aria-label="remove"
						onClick={() => dispatch({ type: "removeClampon", uid: c.uid })}
					>
						<DeleteOutlineIcon fontSize="small" />
					</IconButton>
				</Paper>
			))}
		</Stack>
	);
}
