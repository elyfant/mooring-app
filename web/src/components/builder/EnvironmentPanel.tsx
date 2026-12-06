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
					Height above the sea bed and the current there. Static analysis for
					now; time series comes later.
				</Typography>
				<Stack spacing={1} sx={{ mt: 1 }}>
					{state.current.map((p) => (
						<Stack key={p.uid} direction="row" spacing={1} alignItems="center">
							<TextField
								label="z (m)"
								size="small"
								type="number"
								value={p.zM}
								onChange={(e) =>
									dispatch({
										type: "updateCurrentPoint",
										uid: p.uid,
										patch: { zM: Number(e.target.value) },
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
					))}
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
