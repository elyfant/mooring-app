"use client";

import { AccountMenu } from "@/components/auth/AccountMenu";
import { AnalysisResults } from "@/components/builder/AnalysisResults";
import { AssemblyList } from "@/components/builder/AssemblyList";
import { ClampOnPickerDialog } from "@/components/builder/ClampOnPickerDialog";
import { ComponentPalette } from "@/components/builder/ComponentPalette";
import { ElementFormDialog } from "@/components/builder/ElementFormDialog";
import { EnvironmentPanel } from "@/components/builder/EnvironmentPanel";
import { MooringElementList } from "@/components/builder/MooringElementList";
import { SolvedSchematic } from "@/components/builder/SolvedSchematic";
import { StaticSchematic } from "@/components/builder/StaticSchematic";
import {
	useAnalysis,
	useCreateMooring,
	useMooring,
	useUpdateMooring,
} from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth/hooks";
import {
	canAnalyse,
	clampOnFromCatalogue,
	clearDraft,
	elementFromCatalogue,
	fromMooringOut,
	initialState,
	loadDraft,
	reducer,
	saveDraft,
	toAnalyseRequest,
	toMooringIn,
} from "@/lib/builder/state";
import type {
	AnalyseRequest,
	BuilderClampOn,
	BuilderElement,
} from "@/lib/builder/types";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SaveIcon from "@mui/icons-material/Save";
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
	Snackbar,
	Stack,
	TextField,
	Toolbar,
	Tooltip,
	Typography,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useReducer, useState } from "react";

type Editing = {
	item: BuilderElement | BuilderClampOn;
	role: "inline" | "clampon";
};

export function MooringBuilder({ mooringId }: { mooringId?: number }) {
	const router = useRouter();
	const { ready: authReady, user } = useAuth();
	const [state, dispatch] = useReducer(reducer, initialState);
	const [customOpen, setCustomOpen] = useState(false);
	const [editing, setEditing] = useState<Editing | null>(null);
	// a clamp-on being added for a specific line (its current height); the
	// token forces the dialog to remount so a stale value from a previous
	// "add clamp-on" doesn't linger in the form
	const [addClampOn, setAddClampOn] = useState<{
		heightM: number;
		token: number;
	} | null>(null);
	// "Add clamp-on" on a line opens this catalogue picker first, carrying
	// that line's current height; picking an item adds it directly, "Add a
	// custom element" inside the picker hands off to `addClampOn` above
	const [clampOnPicker, setClampOnPicker] = useState<number | null>(null);
	const [envOpen, setEnvOpen] = useState(false);
	const [hydrated, setHydrated] = useState(false);
	const [savedId, setSavedId] = useState<number | null>(mooringId ?? null);
	const [snackbar, setSnackbar] = useState<string | null>(null);
	const [submitted, setSubmitted] = useState<AnalyseRequest | null>(null);
	const analysis = useAnalysis(submitted);

	const loaded = useMooring(mooringId ?? null);
	const createMooring = useCreateMooring();
	const updateMooring = useUpdateMooring();
	const saving = createMooring.isPending || updateMooring.isPending;

	// a mooring loaded by id comes from the server, not the local draft
	useEffect(() => {
		if (mooringId == null) {
			const draft = loadDraft();
			if (draft) dispatch({ type: "load", state: draft });
			setHydrated(true);
		}
	}, [mooringId]);

	useEffect(() => {
		if (loaded.data)
			dispatch({ type: "load", state: fromMooringOut(loaded.data) });
	}, [loaded.data]);

	useEffect(() => {
		if (hydrated && mooringId == null) saveDraft(state);
	}, [state, hydrated, mooringId]);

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

	const canSave = authReady && !!user && user.status === "active";
	const saveTooltip = !authReady
		? ""
		: !user
			? "Sign in to save your design"
			: user.status !== "active"
				? "Verify your email to save your design"
				: "";

	const handleSave = () => {
		const body = toMooringIn(
			state,
			submitted && analysis.data && !stale
				? { request: submitted, response: analysis.data }
				: null,
		);
		if (savedId == null) {
			createMooring.mutate(body, {
				onSuccess: (data) => {
					setSavedId(data.id);
					clearDraft();
					setSnackbar("Saved");
					router.replace(`/design/${data.id}`);
				},
				onError: (err) => setSnackbar(err.message),
			});
		} else {
			updateMooring.mutate(
				{ id: savedId, body },
				{
					onSuccess: () => setSnackbar("Saved"),
					onError: (err) => setSnackbar(err.message),
				},
			);
		}
	};

	if (mooringId != null && loaded.isLoading) {
		return (
			<Box sx={{ display: "flex", justifyContent: "center", pt: 10 }}>
				<CircularProgress />
			</Box>
		);
	}

	if (mooringId != null && loaded.isError) {
		return (
			<Box sx={{ maxWidth: 480, mx: "auto", pt: 10 }}>
				<Alert severity="error">
					Could not load that mooring — it may not exist, or you may not have
					access to it.
				</Alert>
				<Button sx={{ mt: 2 }} component={Link} href="/moorings">
					Back to my moorings
				</Button>
			</Box>
		);
	}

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
					<Tooltip title="My moorings">
						<IconButton
							component={Link}
							href="/moorings"
							aria-label="my moorings"
						>
							<FolderOpenIcon />
						</IconButton>
					</Tooltip>
					<Tooltip title="Clear the builder">
						<IconButton
							onClick={() => {
								clearDraft();
								dispatch({ type: "reset" });
								setSavedId(null);
								setSubmitted(null);
							}}
							aria-label="reset"
						>
							<RestartAltIcon />
						</IconButton>
					</Tooltip>
					<Tooltip title={saveTooltip}>
						<span>
							<Button
								variant="outlined"
								startIcon={
									saving ? (
										<CircularProgress size={16} color="inherit" />
									) : (
										<SaveIcon />
									)
								}
								disabled={!canSave || saving}
								onClick={handleSave}
							>
								{savedId == null ? "Save" : "Save changes"}
							</Button>
						</span>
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
							clampons={state.clampons}
							waterDepthM={state.waterDepthM}
							dispatch={dispatch}
							onEdit={(element) =>
								setEditing({ item: element, role: "inline" })
							}
							onEditClampon={(clampon) =>
								setEditing({ item: clampon, role: "clampon" })
							}
							onAddClampon={(heightM) => setClampOnPicker(heightM)}
						/>
						<AssemblyList
							elements={state.elements}
							clampons={state.clampons}
							waterDepthM={state.waterDepthM}
						/>
					</Stack>

					{/* right: schematics + solver, then the analysis results below them */}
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

			<ClampOnPickerDialog
				open={clampOnPicker !== null}
				onClose={() => setClampOnPicker(null)}
				onPick={(c) => {
					if (clampOnPicker !== null) {
						dispatch({
							type: "addClampon",
							clampon: clampOnFromCatalogue(c, clampOnPicker),
						});
					}
					setClampOnPicker(null);
				}}
				onCustom={() => {
					if (clampOnPicker !== null) {
						setAddClampOn({ heightM: clampOnPicker, token: Date.now() });
					}
					setClampOnPicker(null);
				}}
			/>

			<ElementFormDialog
				key={
					editing
						? editing.item.uid
						: addClampOn
							? `clampon-${addClampOn.token}`
							: "add"
				}
				open={customOpen || editing !== null || addClampOn !== null}
				mode={editing ? "edit" : "add"}
				initial={editing?.item}
				initialRole={
					editing ? editing.role : addClampOn ? "clampon" : undefined
				}
				initialHeightM={addClampOn?.heightM}
				onClose={() => {
					setCustomOpen(false);
					setEditing(null);
					setAddClampOn(null);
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

			<Snackbar
				open={snackbar !== null}
				autoHideDuration={3000}
				onClose={() => setSnackbar(null)}
				message={snackbar}
			/>
		</>
	);
}
