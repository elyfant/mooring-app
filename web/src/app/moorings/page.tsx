"use client";

import { AccountMenu } from "@/components/auth/AccountMenu";
import { useDeleteMooring, useMoorings } from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth/hooks";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/Delete";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import {
	Alert,
	AppBar,
	Box,
	Button,
	Chip,
	CircularProgress,
	Container,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	IconButton,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Toolbar,
	Tooltip,
	Typography,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

function fmtDate(iso: string): string {
	return new Date(iso).toLocaleString();
}

export default function MyMooringsPage() {
	const router = useRouter();
	const { ready, user } = useAuth();
	const moorings = useMoorings();
	const deleteMooring = useDeleteMooring();
	const [confirmId, setConfirmId] = useState<number | null>(null);

	return (
		<>
			<AppBar position="static">
				<Toolbar>
					<IconButton edge="start" component={Link} href="/" aria-label="back">
						<ArrowBackIcon />
					</IconButton>
					<Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 600 }}>
						My moorings
					</Typography>
					<AccountMenu />
					<Tooltip title="Mooring theory & design guide">
						<IconButton
							component={Link}
							href="/theory"
							aria-label="theory and guide"
						>
							<MenuBookIcon />
						</IconButton>
					</Tooltip>
				</Toolbar>
			</AppBar>

			<Container maxWidth="md" sx={{ py: 4 }}>
				{!ready && (
					<Box sx={{ display: "flex", justifyContent: "center", pt: 6 }}>
						<CircularProgress />
					</Box>
				)}

				{ready && !user && (
					<Alert severity="info" sx={{ mb: 2 }}>
						Sign in to save and load mooring designs.{" "}
						<Link href="/login">Sign in</Link>
					</Alert>
				)}

				{ready && user && user.status !== "active" && (
					<Alert severity="warning" sx={{ mb: 2 }}>
						Verify your email to save and load mooring designs.
					</Alert>
				)}

				{ready && user && (
					<>
						<Box
							sx={{
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center",
								mb: 2,
							}}
						>
							<Typography color="text.secondary">
								{moorings.data?.length
									? `${moorings.data.length} saved design${moorings.data.length === 1 ? "" : "s"}`
									: ""}
							</Typography>
							<Button
								variant="contained"
								startIcon={<AddIcon />}
								component={Link}
								href="/design/new"
							>
								New design
							</Button>
						</Box>

						{moorings.isLoading && (
							<Box sx={{ display: "flex", justifyContent: "center", pt: 4 }}>
								<CircularProgress />
							</Box>
						)}

						{moorings.isError && (
							<Alert severity="error">Could not load your moorings.</Alert>
						)}

						{moorings.data?.length === 0 && (
							<Alert severity="info" variant="outlined">
								No saved designs yet — start one and hit Save.
							</Alert>
						)}

						{!!moorings.data?.length && (
							<Paper variant="outlined">
								<Table>
									<TableHead>
										<TableRow>
											<TableCell>Name</TableCell>
											<TableCell align="right">Water depth</TableCell>
											<TableCell align="right">Elements</TableCell>
											<TableCell>Last analysis</TableCell>
											<TableCell>Updated</TableCell>
											<TableCell align="right" />
										</TableRow>
									</TableHead>
									<TableBody>
										{moorings.data.map((m) => (
											<TableRow
												key={m.id}
												hover
												sx={{ cursor: "pointer" }}
												onClick={() => router.push(`/design/${m.id}`)}
											>
												<TableCell>
													<Typography variant="body2" fontWeight={600}>
														{m.name}
													</Typography>
													{m.description && (
														<Typography
															variant="caption"
															color="text.secondary"
														>
															{m.description}
														</Typography>
													)}
												</TableCell>
												<TableCell align="right">
													{m.water_depth_m.toFixed(0)} m
												</TableCell>
												<TableCell align="right">{m.element_count}</TableCell>
												<TableCell>
													{m.last_analysis_at == null ? (
														<Typography
															variant="caption"
															color="text.secondary"
														>
															not run
														</Typography>
													) : (
														<Chip
															size="small"
															color={
																m.last_analysis_passed ? "success" : "warning"
															}
															variant={
																m.last_analysis_passed ? "outlined" : "filled"
															}
															label={
																m.last_analysis_passed ? "passed" : "check"
															}
														/>
													)}
												</TableCell>
												<TableCell>
													<Typography variant="caption" color="text.secondary">
														{fmtDate(m.updated_at)}
													</Typography>
												</TableCell>
												<TableCell align="right">
													<Tooltip title="Delete">
														<IconButton
															size="small"
															aria-label={`delete ${m.name}`}
															onClick={(e) => {
																e.stopPropagation();
																setConfirmId(m.id);
															}}
														>
															<DeleteIcon fontSize="small" />
														</IconButton>
													</Tooltip>
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</Paper>
						)}
					</>
				)}
			</Container>

			<Dialog open={confirmId !== null} onClose={() => setConfirmId(null)}>
				<DialogTitle>Delete this mooring?</DialogTitle>
				<DialogContent>
					<DialogContentText>
						This permanently deletes the saved design and its analysis history.
						This cannot be undone.
					</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setConfirmId(null)}>Cancel</Button>
					<Button
						color="error"
						disabled={deleteMooring.isPending}
						onClick={() => {
							if (confirmId !== null) {
								deleteMooring.mutate(confirmId, {
									onSettled: () => setConfirmId(null),
								});
							}
						}}
					>
						Delete
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
}
