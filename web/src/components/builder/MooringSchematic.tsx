"use client";

import { kindMeta } from "@/lib/builder/kinds";
import type { BuilderElement } from "@/lib/builder/types";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { ElementGlyph } from "./ElementGlyph";

/** Order-based visual of the mooring as it is being assembled (not to scale —
 *  the solved-shape schematic comes with the analysis, build phase 6). */
export function MooringSchematic({
	elements,
}: {
	elements: BuilderElement[];
}) {
	return (
		<Paper variant="outlined" sx={{ p: 1.5, position: "sticky", top: 16 }}>
			<Typography variant="overline" color="text.secondary">
				Schematic
			</Typography>
			<Stack alignItems="center" spacing={0} sx={{ mt: 1 }}>
				<Typography variant="caption" color="text.secondary">
					sea surface
				</Typography>
				<Box
					sx={{
						width: 60,
						borderTop: "2px dashed",
						borderColor: "info.main",
						mb: 0.5,
					}}
				/>
				{elements.length === 0 && (
					<Typography variant="caption" color="text.disabled" sx={{ py: 2 }}>
						empty
					</Typography>
				)}
				{elements.map((el, i) => (
					<Box
						key={el.uid}
						sx={{
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
						}}
					>
						{i > 0 && (
							<Box
								sx={{
									height: 10,
									borderLeft: "2px solid",
									borderColor: "divider",
								}}
							/>
						)}
						<Box title={`${el.name} (${kindMeta(el.kind).label})`}>
							<ElementGlyph kind={el.kind} size={24} />
						</Box>
					</Box>
				))}
				<Box
					sx={{
						width: 72,
						height: 8,
						mt: 0.5,
						bgcolor: "action.hover",
						backgroundImage:
							"repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.15) 3px, rgba(0,0,0,0.15) 6px)",
					}}
				/>
				<Typography variant="caption" color="text.secondary">
					sea bed
				</Typography>
			</Stack>
		</Paper>
	);
}
