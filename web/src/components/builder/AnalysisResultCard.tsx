"use client";

import type { AnalyseResponse } from "@/lib/builder/types";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
	Accordion,
	AccordionDetails,
	AccordionSummary,
	Alert,
	Box,
	Chip,
	Divider,
	Paper,
	Stack,
	Typography,
} from "@mui/material";

const kg = (n: number) => `${n.toFixed(0)} kg`;
const m = (n: number) => `${n.toFixed(2)} m`;

function Stat({ label, value }: { label: string; value: string }) {
	return (
		<Box>
			<Typography variant="caption" color="text.secondary" display="block">
				{label}
			</Typography>
			<Typography variant="body2" fontWeight={600}>
				{value}
			</Typography>
		</Box>
	);
}

export function AnalysisResultCard({ result }: { result: AnalyseResponse }) {
	const errors = result.errors ?? [];
	const warnings = result.warnings ?? [];
	const checks = result.criteria_checks ?? [];
	const failed = checks.filter((c) => !c.passed);

	return (
		<Paper variant="outlined" sx={{ p: 2 }}>
			<Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
				<Typography variant="h6" sx={{ flex: 1 }}>
					Analysis
				</Typography>
				<Chip
					size="small"
					icon={result.converged ? <CheckCircleIcon /> : <ErrorIcon />}
					color={result.converged ? "success" : "error"}
					label={result.converged ? "converged" : "not converged"}
				/>
				<Chip
					size="small"
					variant="outlined"
					label={`submoor ${result.submoor_version}`}
				/>
			</Stack>

			{errors.map((d) => (
				<Alert key={d.code + d.message} severity="error" sx={{ mb: 1 }}>
					<strong>{d.code}</strong> — {d.message}
				</Alert>
			))}
			{warnings.map((d) => (
				<Alert key={d.code + d.message} severity="warning" sx={{ mb: 1 }}>
					<strong>{d.code}</strong> — {d.message}
				</Alert>
			))}

			{result.summary && result.anchor && (
				<>
					<Box
						sx={{
							display: "grid",
							gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
							gap: 1.5,
							my: 1.5,
						}}
					>
						<Stat
							label="Mooring length"
							value={m(result.summary.mooring_length_m)}
						/>
						<Stat
							label="Top-float blow-down"
							value={m(result.summary.top_float_blowdown_m)}
						/>
						<Stat
							label="Anchor tension"
							value={kg(result.anchor.total_tension_kg)}
						/>
						<Stat
							label="Weight on bottom"
							value={kg(result.anchor.weight_on_bottom_kg)}
						/>
						<Stat
							label="Safe anchor (wet)"
							value={kg(result.anchor.safe_wet_mass_kg)}
						/>
						<Stat
							label="Reserve buoyancy"
							value={kg(result.summary.net_buoyancy_kg)}
						/>
					</Box>
					<Divider sx={{ my: 1 }} />
				</>
			)}

			<Typography variant="subtitle2" gutterBottom>
				Design criteria {failed.length > 0 && `— ${failed.length} not met`}
			</Typography>
			<Stack spacing={0.5}>
				{checks.map((c) => (
					<Stack
						key={c.code}
						direction="row"
						spacing={1}
						alignItems="center"
						sx={{ fontSize: 14 }}
					>
						<Chip
							size="small"
							color={c.passed ? "success" : "warning"}
							variant={c.passed ? "outlined" : "filled"}
							label={c.passed ? "ok" : "check"}
							sx={{ width: 64 }}
						/>
						<Typography variant="body2" sx={{ flex: 1 }}>
							{c.label}
						</Typography>
						<Typography variant="body2" color="text.secondary">
							{c.value} / {c.threshold} {c.unit}
						</Typography>
					</Stack>
				))}
			</Stack>

			<Accordion
				elevation={0}
				disableGutters
				sx={{ mt: 1, "&::before": { display: "none" } }}
			>
				<AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 0 }}>
					<Typography variant="caption" color="text.secondary">
						Raw response (the five results tabs land in build phase 6)
					</Typography>
				</AccordionSummary>
				<AccordionDetails sx={{ px: 0 }}>
					<Box
						component="pre"
						sx={{
							m: 0,
							p: 1.5,
							bgcolor: "action.hover",
							borderRadius: 1,
							fontSize: 11,
							overflowX: "auto",
							maxHeight: 320,
						}}
					>
						{JSON.stringify(result, null, 2)}
					</Box>
				</AccordionDetails>
			</Accordion>
		</Paper>
	);
}
