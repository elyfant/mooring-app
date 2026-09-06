"use client";

import { AccountMenu } from "@/components/auth/AccountMenu";
import { AddCustomElementDialog } from "@/components/builder/AddCustomElementDialog";
import { AnalysisResults } from "@/components/builder/AnalysisResults";
import { ClampOnList } from "@/components/builder/ClampOnList";
import { ComponentPalette } from "@/components/builder/ComponentPalette";
import { EnvironmentPanel } from "@/components/builder/EnvironmentPanel";
import { MooringElementList } from "@/components/builder/MooringElementList";
import { MooringSchematic } from "@/components/builder/MooringSchematic";
import { SolvedSchematic } from "@/components/builder/SolvedSchematic";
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
import {
	Alert,
	AppBar,
	Box,
	Button,
	CircularProgress,
	Container,
	IconButton,
	Stack,
	TextField,
	Toolbar,
	Tooltip,
	Typography,
} from "@mui/material";
import Link from "next/link";
import { useEffect, useMemo, useReducer, useState } from "react";

export default function BuilderPage() {
	const [state, dispatch] = useReducer(reducer, initialState);
	const [customOpen, setCustomOpen] = useState(false);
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

			<Container maxWidth="xl" sx={{ py: 3 }}>
				<Box
					sx={{
						display: "grid",
						gap: 3,
						gridTemplateColumns: {
							xs: "1fr",
							md: "290px minmax(0, 1fr) 340px",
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
						<TextField
							label="Mooring name"
							size="small"
							value={state.name}
							onChange={(e) =>
								dispatch({ type: "setName", value: e.target.value })
							}
							sx={{ maxWidth: 360 }}
						/>

						{!runnable && (
							<Alert severity="info" variant="outlined">
								Add at least two components (the top and the anchor) and a water
								depth to run an analysis.
							</Alert>
						)}

						<MooringElementList elements={state.elements} dispatch={dispatch} />
						<ClampOnList clampons={state.clampons} dispatch={dispatch} />

						{analysis.isError && (
							<Alert severity="error">{String(analysis.error?.message)}</Alert>
						)}
						{analysis.data && (
							<AnalysisResults result={analysis.data} stale={stale} />
						)}
					</Stack>

					{/* right: schematic + environment */}
					<Stack spacing={3}>
						{analysis.data?.geometry ? (
							<SolvedSchematic result={analysis.data} />
						) : (
							<MooringSchematic elements={state.elements} />
						)}
						<EnvironmentPanel state={state} dispatch={dispatch} />
					</Stack>
				</Box>
			</Container>

			<AddCustomElementDialog
				open={customOpen}
				onClose={() => setCustomOpen(false)}
				onAdd={(item, role) =>
					role === "clampon"
						? dispatch({
								type: "addClampon",
								clampon: item as BuilderClampOn,
							})
						: dispatch({
								type: "addElement",
								element: item as BuilderElement,
							})
				}
			/>
		</>
	);
}
