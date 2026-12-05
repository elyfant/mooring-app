"use client";

import { MooringBuilder } from "@/components/builder/MooringBuilder";
import { Alert, Box } from "@mui/material";
import { useParams } from "next/navigation";

export default function EditDesignPage() {
	const params = useParams<{ id: string }>();
	const mooringId = Number(params.id);

	if (!Number.isFinite(mooringId)) {
		return (
			<Box sx={{ maxWidth: 480, mx: "auto", pt: 10 }}>
				<Alert severity="error">Not a valid mooring id.</Alert>
			</Box>
		);
	}

	return <MooringBuilder mooringId={mooringId} />;
}
