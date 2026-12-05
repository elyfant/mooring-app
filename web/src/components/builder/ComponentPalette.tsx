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
	Chip,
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

export function ComponentPalette({
	onAdd,
	onAddCustom,
}: {
	onAdd: (c: ComponentOut) => void;
	onAddCustom: () => void;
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
		<Stack spacing={1.5} sx={{ height: "100%", minWidth: 0, width: "100%" }}>
			<Typography variant="overline" color="text.secondary">
				Component catalogue
			</Typography>

			<TextField
				size="small"
				fullWidth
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
				onClick={onAddCustom}
				sx={{ justifyContent: "flex-start" }}
			>
				Add a custom element
			</Button>

			<Box sx={{ flex: 1, overflowY: "auto", mx: -1 }}>
				{isLoading && (
					<Typography sx={{ px: 1 }} color="text.secondary">
						Loading…
					</Typography>
				)}
				{isError && (
					<Alert severity="warning" sx={{ mx: 1 }}>
						Catalogue unavailable. Seed it with{" "}
						<code>api/scripts/seed_catalogue.py</code>, or add custom elements.
					</Alert>
				)}
				{data?.length === 0 && (
					<Alert severity="info" sx={{ mx: 1 }}>
						No components yet — seed the catalogue or add a custom element.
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
								onClick={() => onAdd(c)}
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
								{c.is_clampon && (
									<Chip label="clamp-on" size="small" variant="outlined" />
								)}
							</ListItemButton>
						))}
					</List>
				))}
			</Box>
		</Stack>
	);
}
