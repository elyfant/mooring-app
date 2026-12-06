"use client";

import {
	type ElementSpan,
	computeElementSpans,
	findHostLineIndex,
} from "@/lib/builder/geometry";
import { functionalColor, kindMeta } from "@/lib/builder/kinds";
import type { BuilderAction } from "@/lib/builder/state";
import type { BuilderClampOn, BuilderElement } from "@/lib/builder/types";
import {
	DndContext,
	type DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	closestCenter,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import {
	Box,
	Button,
	Chip,
	IconButton,
	InputAdornment,
	Paper,
	Stack,
	TextField,
	Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ClampOnRow } from "./ClampOnRow";
import { ElementGlyph } from "./ElementGlyph";

const n1 = (x: number) => x.toFixed(1);

function Row({
	element,
	span,
	waterDepthM,
	position,
	total,
	dispatch,
	onEdit,
	onAddClampon,
}: {
	element: BuilderElement;
	span: ElementSpan;
	waterDepthM: number;
	position: number;
	total: number;
	dispatch: (a: BuilderAction) => void;
	onEdit: (element: BuilderElement) => void;
	onAddClampon?: () => void;
}) {
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: element.uid });

	const anchorHint =
		position === 0 ? "top" : position === total - 1 ? "anchor" : null;
	const shade = functionalColor(element.kind, element.buoyancyKg);
	const depthBottom = waterDepthM - span.bottom;

	return (
		<Paper
			ref={setNodeRef}
			variant="outlined"
			style={{
				transform: CSS.Transform.toString(transform),
				transition,
				opacity: isDragging ? 0.5 : 1,
			}}
			sx={{
				p: 1,
				display: "flex",
				alignItems: "center",
				gap: 1,
				bgcolor: shade ? alpha(shade, 0.12) : undefined,
			}}
		>
			<IconButton
				size="small"
				sx={{ cursor: "grab", touchAction: "none" }}
				{...attributes}
				{...listeners}
				aria-label="drag to reorder"
			>
				<DragIndicatorIcon fontSize="small" />
			</IconButton>

			<ElementGlyph kind={element.kind} name={element.name} />

			<Box sx={{ minWidth: 0, flex: 1 }}>
				<Stack direction="row" spacing={0.5} alignItems="center">
					<Typography variant="body2" noWrap fontWeight={500}>
						{element.name}
					</Typography>
					{anchorHint && (
						<Chip
							label={anchorHint}
							size="small"
							color="primary"
							variant="outlined"
						/>
					)}
				</Stack>
				<Typography variant="caption" color="text.secondary">
					{kindMeta(element.kind).label} ·{" "}
					{element.anchorAirMassKg != null
						? `${element.anchorAirMassKg} kg air (${element.buoyancyKg.toFixed(1)} kg wet)`
						: `${element.buoyancyKg > 0 ? "+" : ""}${element.buoyancyKg} kg${
								element.kind === "line" ? "/m" : ""
							}`}
				</Typography>
				<Typography variant="caption" color="text.secondary" display="block">
					HAB {n1(span.bottom)} m · Depth {n1(depthBottom)} m
				</Typography>
			</Box>

			{element.kind === "line" ? (
				<TextField
					size="small"
					type="number"
					value={element.lengthM}
					onChange={(e) =>
						dispatch({
							type: "updateElement",
							uid: element.uid,
							patch: { lengthM: Number(e.target.value) },
						})
					}
					sx={{ width: 108 }}
					label="length"
					slotProps={{
						input: {
							endAdornment: <InputAdornment position="end">m</InputAdornment>,
						},
					}}
				/>
			) : (
				// a non-line component's "length" is its own fixed height, a
				// catalogue property — not something you deploy at a chosen length
				<Typography
					variant="body2"
					color="text.secondary"
					sx={{ width: 108, textAlign: "right", pr: 1 }}
				>
					{element.lengthM.toFixed(2)} m
				</Typography>
			)}

			{onAddClampon && (
				<Button
					size="small"
					variant="outlined"
					startIcon={<AddIcon fontSize="small" />}
					onClick={onAddClampon}
					sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
				>
					Clamp-on
				</Button>
			)}

			<IconButton
				size="small"
				aria-label="edit"
				onClick={() => onEdit(element)}
			>
				<EditOutlinedIcon fontSize="small" />
			</IconButton>

			<IconButton
				size="small"
				aria-label="remove"
				onClick={() => dispatch({ type: "removeElement", uid: element.uid })}
			>
				<DeleteOutlineIcon fontSize="small" />
			</IconButton>
		</Paper>
	);
}

export function MooringElementList({
	elements,
	clampons,
	waterDepthM,
	dispatch,
	onEdit,
	onEditClampon,
	onAddClampon,
}: {
	elements: BuilderElement[];
	clampons: BuilderClampOn[];
	waterDepthM: number;
	dispatch: (a: BuilderAction) => void;
	onEdit: (element: BuilderElement) => void;
	onEditClampon: (clampon: BuilderClampOn) => void;
	onAddClampon: (heightM: number) => void;
}) {
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	);

	const onDragEnd = (e: DragEndEvent) => {
		const { active, over } = e;
		if (over && active.id !== over.id) {
			dispatch({
				type: "moveElement",
				fromUid: String(active.id),
				toUid: String(over.id),
			});
		}
	};

	if (elements.length === 0) {
		return (
			<Paper
				variant="outlined"
				sx={{ p: 4, textAlign: "center", borderStyle: "dashed" }}
			>
				<Typography color="text.secondary">
					Add components from the catalogue to start building. The first is the
					top of the mooring; the last is the anchor.
				</Typography>
			</Paper>
		);
	}

	// each clamp-on is hosted by whichever line's own height span it falls
	// within — no explicit "attach to" assignment — so it's rendered as an
	// indented row directly under that line; one that doesn't land on any
	// line's span (height edited off the end of it, or its line removed)
	// falls through to the "not on any line" list below instead of vanishing.
	const spans = computeElementSpans(elements);
	const hostedByLine = new Map<number, BuilderClampOn[]>();
	const unassigned: BuilderClampOn[] = [];
	for (const c of clampons) {
		const idx = findHostLineIndex(c.heightM, elements, spans);
		if (idx === null) {
			unassigned.push(c);
			continue;
		}
		if (!hostedByLine.has(idx)) hostedByLine.set(idx, []);
		hostedByLine.get(idx)?.push(c);
	}
	for (const list of hostedByLine.values())
		list.sort((a, b) => b.heightM - a.heightM);

	return (
		<Stack spacing={1}>
			<DndContext
				sensors={sensors}
				collisionDetection={closestCenter}
				onDragEnd={onDragEnd}
			>
				<SortableContext
					items={elements.map((e) => e.uid)}
					strategy={verticalListSortingStrategy}
				>
					<Stack spacing={1}>
						{elements.map((el, i) => (
							<Stack key={el.uid} spacing={1}>
								<Row
									element={el}
									span={spans[i]}
									waterDepthM={waterDepthM}
									position={i}
									total={elements.length}
									dispatch={dispatch}
									onEdit={onEdit}
									onAddClampon={
										el.kind === "line"
											? () => onAddClampon(spans[i].mid)
											: undefined
									}
								/>
								{(hostedByLine.get(i) ?? []).map((c) => (
									<ClampOnRow
										key={c.uid}
										clampon={c}
										waterDepthM={waterDepthM}
										dispatch={dispatch}
										onEdit={() => onEditClampon(c)}
									/>
								))}
							</Stack>
						))}
					</Stack>
				</SortableContext>
			</DndContext>

			{unassigned.length > 0 && (
				<Stack spacing={1}>
					<Typography variant="caption" color="warning.main">
						Not sitting on any line — edit its depth/HAB, or add a line there:
					</Typography>
					{unassigned.map((c) => (
						<ClampOnRow
							key={c.uid}
							clampon={c}
							waterDepthM={waterDepthM}
							indent={false}
							dispatch={dispatch}
							onEdit={() => onEditClampon(c)}
						/>
					))}
				</Stack>
			)}
		</Stack>
	);
}
