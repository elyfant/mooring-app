"use client";

import { functionalColor, kindMeta } from "@/lib/builder/kinds";
import type { BuilderAction } from "@/lib/builder/state";
import type { BuilderElement } from "@/lib/builder/types";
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
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import {
	Box,
	Chip,
	IconButton,
	InputAdornment,
	Paper,
	Stack,
	TextField,
	Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ElementGlyph } from "./ElementGlyph";

function Row({
	element,
	position,
	total,
	dispatch,
	onEdit,
}: {
	element: BuilderElement;
	position: number;
	total: number;
	dispatch: (a: BuilderAction) => void;
	onEdit: (element: BuilderElement) => void;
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

			<ElementGlyph kind={element.kind} />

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
					{kindMeta(element.kind).label} · {element.buoyancyKg > 0 ? "+" : ""}
					{element.buoyancyKg} kg{element.kind === "line" ? "/m" : ""}
				</Typography>
			</Box>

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
				label={element.kind === "line" ? "length" : "height"}
				slotProps={{
					input: {
						endAdornment: <InputAdornment position="end">m</InputAdornment>,
					},
				}}
			/>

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
	dispatch,
	onEdit,
}: {
	elements: BuilderElement[];
	dispatch: (a: BuilderAction) => void;
	onEdit: (element: BuilderElement) => void;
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

	return (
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
						<Row
							key={el.uid}
							element={el}
							position={i}
							total={elements.length}
							dispatch={dispatch}
							onEdit={onEdit}
						/>
					))}
				</Stack>
			</SortableContext>
		</DndContext>
	);
}
