import { kindMeta } from "@/lib/builder/kinds";
import Box from "@mui/material/Box";

export function ElementGlyph({
	kind,
	size = 28,
}: {
	kind: string;
	size?: number;
}) {
	const meta = kindMeta(kind);
	return (
		<Box
			sx={{
				width: size,
				height: size,
				flexShrink: 0,
				color: meta.color,
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
			}}
			title={meta.label}
		>
			{meta.glyph}
		</Box>
	);
}
