"use client";

import type { BuilderAction } from "@/lib/builder/state";
import type { BuilderState, SeabedType } from "@/lib/builder/types";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
	Box,
	Button,
	IconButton,
	MenuItem,
	Stack,
	TextField,
	Typography,
} from "@mui/material";

const SEABEDS: SeabedType[] = ["unknown", "mud", "sand", "gravel", "rock"];

export function EnvironmentPanel({
	state,
	dispatch,
}: {
	state: BuilderState;
	dispatch: (a: BuilderAction) => void;
}) {
	return (
		<Stack spacing={2}>
			<Typography variant="overline" color="text.secondary">
				Environment
			</Typography>

			<Stack direction="row" spacing={1}>
				<TextField
					label="Water depth"
					size="small"
					type="number"
					value={state.waterDepthM}
					onChange={(e) =>
						dispatch({ type: "setWaterDepth", value: Number(e.target.value) })
					}
					sx={{ flex: 1 }}
				/>
				<TextField
					select
					label="Sea bed"
					size="small"
					value={state.seabedType}
					onChange={(e) =>
						dispatch({
							type: "setSeabed",
							value: e.target.value as SeabedType,
						})
					}
					sx={{ flex: 1 }}
				>
					{SEABEDS.map((s) => (
						<MenuItem key={s} value={s}>
							{s}
						</MenuItem>
					))}
				</TextField>
			</Stack>

			<Box>
				<Typography variant="subtitle2" gutterBottom>
					Current profile
				</Typography>
				<Typography variant="caption" color="text.secondary">
					Depth below the sea surface and the current there, listed top
					(near-surface, 0 m) to bottom (near-seabed, {state.waterDepthM} m) —
					not the order you added them in, so the row you're editing is always
					the one you think it is. Entering depth this way means changing the
					water depth below doesn't change where your surface current sits —
					only the seabed-end point needs to track it. Always include a point at
					the seabed (depth = water depth); without one the solver linearly
					extrapolates past your deepest point, which can give an unrealistic
					bottom current.
				</Typography>
				<Stack spacing={1} sx={{ mt: 1 }}>
					{[...state.current]
						.sort((a, b) => a.depthM - b.depthM)
						.map((p, i, sorted) => {
							const mag = Math.hypot(p.uMs, p.vMs);
							const edge =
								i === 0 ? "top" : i === sorted.length - 1 ? "bottom" : null;
							return (
								<Stack
									key={p.uid}
									direction="row"
									spacing={1}
									alignItems="center"
								>
									<TextField
										label="Depth (m)"
										size="small"
										type="number"
										value={p.depthM}
										onChange={(e) =>
											dispatch({
												type: "updateCurrentPoint",
												uid: p.uid,
												patch: { depthM: Number(e.target.value) },
											})
										}
									/>
									<TextField
										label="u (m/s)"
										size="small"
										type="number"
										value={p.uMs}
										onChange={(e) =>
											dispatch({
												type: "updateCurrentPoint",
												uid: p.uid,
												patch: { uMs: Number(e.target.value) },
											})
										}
									/>
									<TextField
										label="v (m/s)"
										size="small"
										type="number"
										value={p.vMs}
										onChange={(e) =>
											dispatch({
												type: "updateCurrentPoint",
												uid: p.uid,
												patch: { vMs: Number(e.target.value) },
											})
										}
									/>
									<Typography
										variant="caption"
										color="text.secondary"
										sx={{ minWidth: 92 }}
									>
										{mag.toFixed(2)} m/s
										{edge ? ` · ${edge}` : ""}
									</Typography>
									<IconButton
										size="small"
										aria-label="remove point"
										disabled={state.current.length <= 2}
										onClick={() =>
											dispatch({ type: "removeCurrentPoint", uid: p.uid })
										}
									>
										<DeleteOutlineIcon fontSize="small" />
									</IconButton>
								</Stack>
							);
						})}
					<Button
						size="small"
						startIcon={<AddIcon />}
						onClick={() => dispatch({ type: "addCurrentPoint" })}
						sx={{ alignSelf: "flex-start" }}
					>
						Add depth
					</Button>
				</Stack>
			</Box>

			<Box>
				<Typography variant="subtitle2" gutterBottom>
					Anchor holding
				</Typography>
				<Typography variant="caption" color="text.secondary">
					Multiplier applied to the solved line pull when sizing the anchor
					(WHOI/MDD default 1.5) — raise it for margin against currents or
					weather beyond what's modelled above, without changing blow-down.
				</Typography>
				<TextField
					label="Anchor safety factor"
					size="small"
					type="number"
					placeholder="1.5 (default)"
					value={state.anchorSafetyFactor ?? ""}
					onChange={(e) =>
						dispatch({
							type: "setAnchorSafetyFactor",
							value: e.target.value === "" ? null : Number(e.target.value),
						})
					}
					sx={{ mt: 1, maxWidth: 220 }}
				/>
			</Box>
		</Stack>
	);
}
