"use client";

import { api } from "@/lib/api/client";
import type { AnalyseRequest, AnalyseResponse } from "@/lib/builder/types";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import {
	Alert,
	Box,
	Button,
	CircularProgress,
	LinearProgress,
	Paper,
	Stack,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useRef, useState } from "react";

const n1 = (x: number) => x.toFixed(1);
const n2 = (x: number) => x.toFixed(2);

// the API caps /v1/analyse at 30 requests/minute (see ratelimit.py) — this
// keeps a scan's back-to-back calls comfortably under that.
const CALL_SPACING_MS = 2200;

function sleep(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A "nice" axis step (1/2/2.5/5 ×10^n) giving roughly `targetTicks` divisions. */
function niceStep(range: number, targetTicks: number): number {
	if (range <= 0) return 1;
	const raw = range / targetTicks;
	const mag = 10 ** Math.floor(Math.log10(raw));
	for (const c of [1, 2, 2.5, 5, 10]) {
		if (raw <= c * mag) return c * mag;
	}
	return 10 * mag;
}

function scaleCurrent(req: AnalyseRequest, k: number): AnalyseRequest {
	const clone: AnalyseRequest = JSON.parse(JSON.stringify(req));
	for (const profile of clone.flow.profiles) {
		for (const p of profile.points) {
			p.u_ms *= k;
			p.v_ms *= k;
		}
	}
	return clone;
}

/** Magnitude of the profile's highest point — with the profile in
 *  height-above-bottom order and the strongest current at the top, this is
 *  the near-surface current driving the scan's headline number. */
function topOfProfileMagnitude(req: AnalyseRequest): number {
	const pts = req.flow.profiles[0]?.points ?? [];
	if (pts.length === 0) return 0;
	const top = pts.reduce((a, b) => (b.z_m > a.z_m ? b : a));
	return Math.hypot(top.u_ms, top.v_ms);
}

export interface ScanPoint {
	k: number;
	resp: AnalyseResponse;
}

/** A finished scan, handed up to the caller (e.g. to attach to the PDF
 *  report) — mirrors exactly what's on screen once a scan completes. */
export interface SensitivityScanResult {
	points: ScanPoint[];
	thresholdK: number | null;
	baseMag: number;
}

async function callAnalyse(
	baseRequest: AnalyseRequest,
	k: number,
): Promise<AnalyseResponse> {
	const req = scaleCurrent(baseRequest, k);
	const { data, error } = await api.POST("/v1/analyse", { body: req });
	if (error || !data) {
		const detail = (error as { detail?: unknown } | undefined)?.detail;
		throw new Error(
			typeof detail === "string" ? detail : "analysis failed during the scan",
		);
	}
	return data;
}

export function CurrentSensitivityPane({
	baseRequest,
	waterDepthM,
	onResult,
}: {
	baseRequest: AnalyseRequest;
	waterDepthM: number;
	/** called with the finished scan (for the PDF report to pick up), and
	 *  with `null` as soon as a new scan starts so a stale one isn't attached */
	onResult?: (result: SensitivityScanResult | null) => void;
}) {
	const [scanning, setScanning] = useState(false);
	const [progress, setProgress] = useState("");
	const [points, setPoints] = useState<ScanPoint[] | null>(null);
	const [thresholdK, setThresholdK] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const cancelled = useRef(false);

	const baseMag = topOfProfileMagnitude(baseRequest);

	const runScan = async () => {
		setScanning(true);
		setError(null);
		setPoints(null);
		setThresholdK(null);
		onResult?.(null);
		cancelled.current = false;
		try {
			const multipliers = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6];
			const collected: ScanPoint[] = [];
			let failK: number | null = null;
			let lastPassK = 0;
			let finalThresholdK: number | null = null;

			for (let i = 0; i < multipliers.length; i++) {
				if (cancelled.current) return;
				const k = multipliers[i];
				setProgress(`running ×${k.toFixed(1)} of your current profile…`);
				if (i > 0) await sleep(CALL_SPACING_MS);
				const resp = await callAnalyse(baseRequest, k);
				collected.push({ k, resp });
				const wob = resp.anchor?.weight_on_bottom_kg ?? -1;
				if (wob > 0) {
					failK = k;
					break;
				}
				lastPassK = k;
			}

			if (failK != null) {
				let lo = lastPassK;
				let hi = failK;
				for (let i = 0; i < 10; i++) {
					if (cancelled.current) return;
					await sleep(CALL_SPACING_MS);
					const mid = (lo + hi) / 2;
					setProgress(`narrowing the drag threshold — ×${mid.toFixed(2)}…`);
					const resp = await callAnalyse(baseRequest, mid);
					const wob = resp.anchor?.weight_on_bottom_kg ?? -1;
					if (wob > 0) {
						hi = mid;
					} else {
						lo = mid;
					}
				}
				const kThresh = (lo + hi) / 2;
				await sleep(CALL_SPACING_MS);
				const finalResp = await callAnalyse(baseRequest, kThresh);
				collected.push({ k: kThresh, resp: finalResp });
				collected.sort((a, b) => a.k - b.k);
				setThresholdK(kThresh);
				finalThresholdK = kThresh;
			}

			setPoints(collected);
			onResult?.({ points: collected, thresholdK: finalThresholdK, baseMag });
		} catch (e) {
			setError(e instanceof Error ? e.message : "the scan failed");
		} finally {
			setScanning(false);
			setProgress("");
		}
	};

	const maxTested = points ? Math.max(...points.map((p) => p.k)) : 0;

	return (
		<Stack spacing={2}>
			<Alert severity="info" variant="outlined">
				Scales your whole configured current profile up by a multiplier and
				re-runs the solver at each step, to find how much current it actually
				takes for the anchor to stop holding (weight on the bottom crossing
				zero). This calls the analysis endpoint repeatedly, paced to stay under
				its rate limit — a full scan takes 20-40 seconds.
			</Alert>

			<Stack direction="row" spacing={2} alignItems="center">
				<Button
					variant="contained"
					startIcon={
						scanning ? (
							<CircularProgress size={16} color="inherit" />
						) : (
							<PlayArrowIcon />
						)
					}
					disabled={scanning}
					onClick={runScan}
				>
					{scanning ? "Scanning…" : "Scan current sensitivity"}
				</Button>
				{scanning && (
					<Typography variant="body2" color="text.secondary">
						{progress}
					</Typography>
				)}
			</Stack>

			{scanning && <LinearProgress />}

			{error && <Alert severity="error">{error}</Alert>}

			{points && (
				<>
					<Alert
						severity={thresholdK != null ? "warning" : "success"}
						variant="outlined"
					>
						{thresholdK != null ? (
							<>
								Estimated current at which the anchor stops holding:{" "}
								<strong>×{thresholdK.toFixed(2)}</strong> your configured
								profile — a top-of-profile (near-surface) current of{" "}
								<strong>{n2(baseMag * thresholdK)} m/s</strong> (your configured
								baseline: {n2(baseMag)} m/s).
							</>
						) : (
							<>
								The anchor kept holding across the whole tested range (up to ×
								{maxTested.toFixed(1)}, a top-of-profile current of{" "}
								{n2(baseMag * maxTested)} m/s) — something else (blow-down or
								tilt) will limit this design before the anchor does.
							</>
						)}
					</Alert>

					<Box sx={{ overflowX: "auto" }}>
						<Table size="small">
							<TableHead>
								<TableRow>
									<TableCell>×</TableCell>
									<TableCell align="right">top-of-profile (m/s)</TableCell>
									<TableCell align="right">blow-down (m)</TableCell>
									<TableCell align="right">tilt (° worst)</TableCell>
									<TableCell align="right">weight on bottom (kg)</TableCell>
									<TableCell align="right">holding?</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{points.map((p) => {
									const wob = p.resp.anchor?.weight_on_bottom_kg ?? null;
									const tiltWorst = Math.max(
										0,
										...(p.resp.elements ?? []).map((e) => e.tilt_deg),
									);
									const isThreshold =
										thresholdK != null && Math.abs(p.k - thresholdK) < 1e-6;
									return (
										<TableRow
											key={p.k}
											sx={
												isThreshold
													? {
															bgcolor: (theme) => theme.palette.warning.main,
															"& .MuiTableCell-root": {
																color: (theme) =>
																	theme.palette.warning.contrastText,
															},
														}
													: undefined
											}
										>
											<TableCell>×{p.k.toFixed(2)}</TableCell>
											<TableCell align="right">{n2(baseMag * p.k)}</TableCell>
											<TableCell align="right">
												{p.resp.summary
													? n2(p.resp.summary.top_float_blowdown_m)
													: "—"}
											</TableCell>
											<TableCell align="right">{n1(tiltWorst)}</TableCell>
											<TableCell align="right">
												{wob != null ? n1(wob) : "—"}
											</TableCell>
											<TableCell align="right">
												{wob != null && wob < 0 ? "yes" : "NO — dragging"}
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</Box>

					<MultiCurrentShapePlot
						points={points}
						waterDepthM={waterDepthM}
						thresholdK={thresholdK}
					/>
				</>
			)}
		</Stack>
	);
}

const PW = 560;
const PH = 520;
const AXIS_W = 40;
const PAD_X = 20;
const PAD_TOP = 20;
const PAD_BOT = 50;

function MultiCurrentShapePlot({
	points,
	waterDepthM,
	thresholdK,
}: {
	points: ScanPoint[];
	waterDepthM: number;
	thresholdK: number | null;
}) {
	const theme = useTheme();
	const valid = points.filter((p) => p.resp.geometry && p.resp.summary);
	if (valid.length === 0 || waterDepthM <= 0) return null;

	const xMax =
		Math.max(
			0.5,
			...valid.flatMap((p) => p.resp.geometry?.node_x.map(Math.abs) ?? []),
		) * 1.1;

	const plotW = PW - AXIS_W - PAD_X;
	const plotH = PH - PAD_TOP - PAD_BOT;
	const centerX = AXIS_W + plotW / 2;
	const sx = (x: number) => centerX + (x / xMax) * (plotW / 2);
	const sz = (z: number) => PAD_TOP + (1 - z / waterDepthM) * plotH;

	const surfaceY = sz(waterDepthM);
	const bedY = sz(0);

	const colors = [
		theme.palette.primary.main,
		theme.palette.success.main,
		theme.palette.info.main,
		theme.palette.secondary.main,
		theme.palette.text.secondary,
	];

	const depthTickStep = niceStep(waterDepthM, 7);
	const depthTicks: number[] = [];
	for (let d = 0; d <= waterDepthM + 1e-6; d += depthTickStep)
		depthTicks.push(d);
	if (depthTicks[depthTicks.length - 1] < waterDepthM - 1e-6) {
		depthTicks.push(waterDepthM);
	}

	const xTickStep = niceStep(xMax, 4);
	const xTicks: number[] = [];
	for (
		let v = -Math.floor(xMax / xTickStep) * xTickStep;
		v <= xMax + 1e-6;
		v += xTickStep
	) {
		xTicks.push(Math.round(v * 10) / 10);
	}

	return (
		<Paper variant="outlined" sx={{ p: 1.5 }}>
			<Typography variant="overline" color="text.secondary">
				Mooring shape across tested currents
			</Typography>
			<Typography
				variant="caption"
				color="text.secondary"
				display="block"
				sx={{ mb: 0.5 }}
			>
				solved shape at each scanned current multiplier, overlaid — the dashed
				red curve is the estimated drag threshold
			</Typography>

			<Box
				component="svg"
				viewBox={`0 0 ${PW} ${PH}`}
				sx={{ width: "100%", maxWidth: 560, display: "block" }}
				role="img"
				aria-label="mooring shape at several current multipliers"
			>
				<title>Mooring shape at several current multipliers</title>

				{depthTicks.map((d) => (
					<g key={d}>
						<line
							x1={AXIS_W}
							y1={sz(d)}
							x2={PW}
							y2={sz(d)}
							stroke={theme.palette.divider}
							strokeWidth={0.5}
						/>
						<text
							x={AXIS_W - 4}
							y={sz(d) + 3}
							fontSize={8}
							textAnchor="end"
							fill={theme.palette.text.secondary}
						>
							{Math.round(waterDepthM - d)}
						</text>
					</g>
				))}
				<text
					x={2}
					y={PAD_TOP - 6}
					fontSize={8}
					fill={theme.palette.text.secondary}
				>
					depth(m)
				</text>

				<rect
					x={AXIS_W}
					y={surfaceY}
					width={PW - AXIS_W}
					height={bedY - surfaceY}
					fill={theme.palette.info.main}
					opacity={0.06}
				/>
				<line
					x1={AXIS_W}
					y1={surfaceY}
					x2={PW}
					y2={surfaceY}
					stroke={theme.palette.info.main}
					strokeWidth={1.5}
					strokeDasharray="4 3"
				/>
				<line
					x1={AXIS_W}
					y1={bedY}
					x2={PW}
					y2={bedY}
					stroke={theme.palette.text.secondary}
					strokeWidth={1.5}
				/>
				<text
					x={AXIS_W + 4}
					y={bedY + 12}
					fontSize={9}
					fill={theme.palette.text.secondary}
				>
					sea bed
				</text>

				{xTicks.map((v) => (
					<g key={v}>
						<line
							x1={sx(v)}
							y1={bedY}
							x2={sx(v)}
							y2={bedY + 4}
							stroke={theme.palette.text.secondary}
							strokeWidth={1}
						/>
						<text
							x={sx(v)}
							y={bedY + 16}
							fontSize={8}
							textAnchor="middle"
							fill={theme.palette.text.secondary}
						>
							{v}
						</text>
					</g>
				))}
				<text
					x={PW}
					y={PH - 4}
					fontSize={8}
					textAnchor="end"
					fill={theme.palette.text.secondary}
				>
					displacement [m]
				</text>

				{valid.map((p, i) => {
					const g = p.resp.geometry;
					if (!g) return null;
					const isThreshold =
						thresholdK != null && Math.abs(p.k - thresholdK) < 1e-6;
					const path = g.node_z
						.map(
							(z, j) =>
								`${j === 0 ? "M" : "L"} ${sx(g.node_x[j]).toFixed(1)} ${sz(z).toFixed(1)}`,
						)
						.join(" ");
					const color = isThreshold
						? theme.palette.error.main
						: colors[i % colors.length];
					return (
						<path
							key={p.k}
							d={path}
							fill="none"
							stroke={color}
							strokeWidth={isThreshold ? 2.75 : 1.75}
							strokeDasharray={isThreshold ? "5 3" : undefined}
							opacity={isThreshold ? 1 : 0.85}
							strokeLinejoin="round"
						/>
					);
				})}
			</Box>

			<Stack
				direction="row"
				spacing={1.5}
				flexWrap="wrap"
				useFlexGap
				sx={{ mt: 1 }}
			>
				{valid.map((p, i) => {
					const isThreshold =
						thresholdK != null && Math.abs(p.k - thresholdK) < 1e-6;
					const color = isThreshold
						? theme.palette.error.main
						: colors[i % colors.length];
					return (
						<Stack key={p.k} direction="row" spacing={0.5} alignItems="center">
							<Box
								sx={{
									width: 10,
									height: 10,
									borderRadius: "50%",
									bgcolor: color,
								}}
							/>
							<Typography variant="caption">
								×{p.k.toFixed(2)}
								{isThreshold ? " (drag threshold)" : ""}
							</Typography>
						</Stack>
					);
				})}
			</Stack>
		</Paper>
	);
}
