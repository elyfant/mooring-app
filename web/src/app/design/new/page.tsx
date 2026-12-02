"use client";

import { AccountMenu } from "@/components/auth/AccountMenu";
import { AnalysisResults } from "@/components/builder/AnalysisResults";
import { AssemblyList } from "@/components/builder/AssemblyList";
import { ClampOnList } from "@/components/builder/ClampOnList";
import { ComponentPalette } from "@/components/builder/ComponentPalette";
import { ElementFormDialog } from "@/components/builder/ElementFormDialog";
import { EnvironmentPanel } from "@/components/builder/EnvironmentPanel";
import { MooringElementList } from "@/components/builder/MooringElementList";
import { SolvedSchematic } from "@/components/builder/SolvedSchematic";
import { StaticSchematic } from "@/components/builder/StaticSchematic";
import { useAnalysis } from "@/lib/api/hooks";
import {
	canAnalyse,
	clampOnFromCatalogue,
	clearDraft,
	elementFromCatalogue,
	initialState,
	loadDraft,
	reducer,
	saveDraft,
	toAnalyseRequest,
} from "@/lib/builder/state";
import type {
	AnalyseRequest,
	BuilderClampOn,
	BuilderElement,
} from "@/lib/builder/types";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import TuneIcon from "@mui/icons-material/Tune";
import {
	Alert,
	AppBar,
	Box,
	Button,
	CircularProgress,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	IconButton,
	Stack,
	TextField,
	Toolbar,
	Tooltip,
	Typography,
} from "@mui/material";
import Link from "next/link";
import { useEffect, useMemo, useReducer, useState } from "react";

type Editing = {
	item: BuilderElement | BuilderClampOn;
	role: "inline" | "clampon";
};

export default function BuilderPage() {
	const [state, dispatch] = useReducer(reducer, initialState);
	const [customOpen, setCustomOpen] = useState(false);
	const [editing, setEditing] = useState<Editing | null>(null);
	const [envOpen, setEnvOpen] = useState(false);
	const [hydrated, setHydrated] = useState(false);
	const [submitted, setSubmitted] = useState<AnalyseRequest | null>(null);
	const analysis = useAnalysis(submitted);

	// restore an in-progress draft (per-browser convenience)
	useEffect(() => {
		const draft = loadDraft();
		if (draft) dispatch({ type: "load", state: draft });
		setHydrated(true);
	}, []);

	useEffect(() => {
		if (hydrated) saveDraft(state);
	}, [state, hydrated]);

	const runnable = canAnalyse(state);
	const currentRequest = useMemo(() => toAnalyseRequest(state), [state]);
	const stale =
		submitted !== null &&
		JSON.stringify(currentRequest) !== JSON.stringify(submitted);

	// the solver's own zero-current equilibrium, when the last result still
	// matches the current design (see StaticSchematic)
	const neutral =
		analysis.data && !stale
			? {
					elements: (analysis.data.elements ?? []).map(
						(e) => e.height_neutral_m,
					),
					clampons: (analysis.data.clampons ?? []).map(
						(c) => c.height_neutral_m,
					),
				}
			: undefined;

	return (
		<>
			<AppBar position="sticky">
				<Toolbar>
					<IconButton edge="start" component={Link} href="/" aria-label="back">
						<ArrowBackIcon />
					</IconButton>
					<Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 600 }}>
						Mooring Designer
					</Typography>
					<AccountMenu />
					<Tooltip title="Clear the builder">
						<IconButton
							onClick={() => {
								clearDraft();
								dispatch({ type: "reset" });
								setSubmitted(null);
							}}
							aria-label="reset"
						>
							<RestartAltIcon />
						</IconButton>
					</Tooltip>
					<Button
						variant="contained"
						startIcon={
							analysis.isFetching ? (
								<CircularProgress size={16} color="inherit" />
							) : (
								<PlayArrowIcon />
							)
						}
						disabled={!runnable || analysis.isFetching}
						onClick={() => setSubmitted(currentRequest)}
					>
						{analysis.isFetching
							? "Analysing…"
							: stale
								? "Re-run analysis"
								: "Run analysis"}
					</Button>
				</Toolbar>
			</AppBar>

			<Box sx={{ px: { xs: 1.5, sm: 2 }, py: 2 }}>
				<Box
					sx={{
						display: "grid",
						gap: 2,
						gridTemplateColumns: {
							xs: "1fr",
							md: "320px minmax(0, 1fr) 380px",
							lg: "320px minmax(0, 1fr) 780px",
						},
						alignItems: "start",
					}}
				>
					{/* palette */}
					<Box
						sx={{
							position: { md: "sticky" },
							top: 88,
							maxHeight: { md: "calc(100vh - 110px)" },
							display: "flex",
							minWidth: 0,
							width: "100%",
						}}
					>
						<ComponentPalette
							onAdd={(c) =>
								c.is_clampon
									? dispatch({
											type: "addClampon",
											clampon: clampOnFromCatalogue(c, state.waterDepthM / 2),
										})
									: dispatch({
											type: "addElement",
											element: elementFromCatalogue(c),
										})
							}
							onAddCustom={() => setCustomOpen(true)}
						/>
					</Box>

					{/* centre: the mooring + results */}
					<Stack spacing={2} sx={{ minWidth: 0 }}>
						<Stack
							direction="row"
							spacing={1}
							alignItems="center"
							justifyContent="space-between"
						>
							<TextField
								label="Mooring name"
								size="small"
								value={state.name}
								onChange={(e) =>
									dispatch({ type: "setName", value: e.target.value })
								}
								sx={{ maxWidth: 360, flex: 1 }}
							/>
							<Button
								variant="outlined"
								size="small"
								startIcon={<TuneIcon />}
								onClick={() => setEnvOpen(true)}
							>
								Environment
							</Button>
						</Stack>

						{!runnable && (
							<Alert severity="info" variant="outlined">
								Add at least two components (the top and the anchor) and a water
								depth to run an analysis.
							</Alert>
						)}

						<MooringElementList
							elements={state.elements}
							dispatch={dispatch}
							onEdit={(element) =>
								setEditing({ item: element, role: "inline" })
							}
						/>
						<ClampOnList
							clampons={state.clampons}
							waterDepthM={state.waterDepthM}
							dispatch={dispatch}
							onEdit={(clampon) =>
								setEditing({ item: clampon, role: "clampon" })
							}
						/>
						<AssemblyList
							elements={state.elements}
							clampons={state.clampons}
							waterDepthM={state.waterDepthM}
						/>

						{analysis.isError && (
							<Alert severity="error">{String(analysis.error?.message)}</Alert>
						)}
						{analysis.data && (
							<AnalysisResults
								result={analysis.data}
								stale={stale}
								elements={state.elements}
								clampons={state.clampons}
								waterDepthM={state.waterDepthM}
								neutral={neutral}
							/>
						)}
					</Stack>

					{/* right: schematics + environment */}
					<Stack spacing={2} sx={{ minWidth: 0 }}>
						<Box
							sx={{
								display: "flex",
								flexDirection: { xs: "column", lg: "row" },
								gap: 2,
								alignItems: "stretch",
							}}
						>
							<Box sx={{ minWidth: 0, width: "100%", flex: "1 1 0%" }}>
								<StaticSchematic
									elements={state.elements}
									clampons={state.clampons}
									waterDepthM={state.waterDepthM}
									neutral={neutral}
								/>
							</Box>
							{analysis.data?.geometry && (
								<Box sx={{ minWidth: 0, width: "100%", flex: "1 1 0%" }}>
									<SolvedSchematic result={analysis.data} />
								</Box>
							)}
						</Box>
					</Stack>
				</Box>
			</Box>

			<Dialog
				open={envOpen}
				onClose={() => setEnvOpen(false)}
				maxWidth="sm"
				fullWidth
			>
				<DialogTitle>Environment</DialogTitle>
				<DialogContent dividers>
					<EnvironmentPanel state={state} dispatch={dispatch} />
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setEnvOpen(false)}>Close</Button>
				</DialogActions>
			</Dialog>

			<ElementFormDialog
				key={editing ? editing.item.uid : "add"}
				open={customOpen || editing !== null}
				mode={editing ? "edit" : "add"}
				initial={editing?.item}
				initialRole={editing?.role}
				onClose={() => {
					setCustomOpen(false);
					setEditing(null);
				}}
				onSubmit={(item, role) => {
					if (editing) {
						const patch = { ...item, uid: editing.item.uid };
						if (role === "clampon") {
							dispatch({
								type: "updateClampon",
								uid: editing.item.uid,
								patch: patch as Partial<BuilderClampOn>,
							});
						} else {
							dispatch({
								type: "updateElement",
								uid: editing.item.uid,
								patch: patch as Partial<BuilderElement>,
							});
						}
					} else if (role === "clampon") {
						dispatch({ type: "addClampon", clampon: item as BuilderClampOn });
					} else {
						dispatch({ type: "addElement", element: item as BuilderElement });
					}
				}}
			/>
		</>
	);
}
