"use client";

import { useComponents } from "@/lib/api/hooks";
import { KIND_ORDER, kindMeta } from "@/lib/builder/kinds";
import type { ComponentOut } from "@/lib/builder/types";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import {
	Alert,
	Box,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	InputAdornment,
	List,
	ListItemButton,
	ListSubheader,
	Stack,
	TextField,
	Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import { ElementGlyph } from "./ElementGlyph";

/**
 * Catalogue picker for "Add clamp-on" on a specific line. Every catalogue
 * item is offered here, not just ones flagged `is_clampon` — that flag is
 * about a component's usual role in the generic palette, but in this
 * dialog everything you pick is being added as a clamp-on regardless. The
 * "Add a custom element" escape hatch hands off to the same form used
 * elsewhere, pre-set to clamp-on and this line's height.
 */
export function ClampOnPickerDialog({
	open,
	onClose,
	onPick,
	onCustom,
}: {
	open: boolean;
	onClose: () => void;
	onPick: (c: ComponentOut) => void;
	onCustom: () => void;
}) {
	const [q, setQ] = useState("");
	const { data, isLoading, isError } = useComponents();

	const grouped = useMemo(() => {
		const needle = q.trim().toLowerCase();
		const list = (data ?? []).filter((c) =>
			needle ? c.name.toLowerCase().includes(needle) : true,
		);
		return KIND_ORDER.map((kind) => ({
			kind,
			items: list
				.filter(
					(c) =>
						(KIND_ORDER.includes(c.kind as never) ? c.kind : "misc") === kind,
				)
				.sort((a, b) => a.name.localeCompare(b.name)),
		})).filter((group) => group.items.length > 0);
	}, [data, q]);

	return (
		<Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
			<DialogTitle>Add clamp-on</DialogTitle>
			<DialogContent dividers sx={{ p: 0 }}>
				<Stack spacing={1.5} sx={{ p: 2, pb: 1 }}>
					<TextField
						size="small"
						fullWidth
						autoFocus
						placeholder="Search components…"
						value={q}
						onChange={(e) => setQ(e.target.value)}
						slotProps={{
							input: {
								startAdornment: (
									<InputAdornment position="start">
										<SearchIcon fontSize="small" />
									</InputAdornment>
								),
							},
						}}
					/>
					<Button
						variant="outlined"
						size="small"
						fullWidth
						startIcon={<AddIcon />}
						onClick={onCustom}
						sx={{ justifyContent: "flex-start" }}
					>
						Add a custom element
					</Button>
				</Stack>

				<Box sx={{ maxHeight: 420, overflowY: "auto", px: 1, pb: 1 }}>
					{isLoading && (
						<Typography sx={{ px: 1 }} color="text.secondary">
							Loading…
						</Typography>
					)}
					{isError && (
						<Alert severity="warning" sx={{ mx: 1 }}>
							Catalogue unavailable — add a custom element instead.
						</Alert>
					)}
					{data?.length === 0 && (
						<Alert severity="info" sx={{ mx: 1 }}>
							No components yet — add a custom element.
						</Alert>
					)}

					{grouped.map(({ kind, items }) => (
						<List
							key={kind}
							dense
							subheader={
								<ListSubheader disableSticky sx={{ lineHeight: "28px" }}>
									{kindMeta(kind).label}
								</ListSubheader>
							}
						>
							{items.map((c) => (
								<ListItemButton
									key={c.id}
									onClick={() => onPick(c)}
									sx={{ gap: 1, borderRadius: 1 }}
								>
									<ElementGlyph kind={c.kind} name={c.name} size={22} />
									<Box sx={{ minWidth: 0, flex: 1 }}>
										<Typography variant="body2" noWrap>
											{c.short_name || c.name}
										</Typography>
										<Typography variant="caption" color="text.secondary" noWrap>
											{c.long_name || c.name}
										</Typography>
										<Typography
											variant="caption"
											color="text.secondary"
											display="block"
										>
											{c.buoyancy_kg > 0 ? "+" : ""}
											{c.buoyancy_kg} kg
											{c.kind === "line" ? "/m" : ""}
											{c.owner_id ? " · private" : ""}
										</Typography>
									</Box>
								</ListItemButton>
							))}
						</List>
					))}
				</Box>
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose}>Cancel</Button>
			</DialogActions>
		</Dialog>
	);
}
