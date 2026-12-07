"use client";

import { AccountMenu } from "@/components/auth/AccountMenu";
import { useComponents, useMeta } from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth/hooks";
import { useColorMode } from "@/theme/ThemeRegistry";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import LightModeIcon from "@mui/icons-material/LightMode";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import {
	AppBar,
	Box,
	Button,
	Card,
	CardContent,
	Chip,
	Container,
	IconButton,
	Stack,
	Toolbar,
	Tooltip,
	Typography,
} from "@mui/material";
import Link from "next/link";

export default function HomePage() {
	const { mode, toggle } = useColorMode();
	const { user } = useAuth();
	const meta = useMeta();
	const components = useComponents();

	return (
		<>
			<AppBar position="static">
				<Toolbar>
					<Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 600 }}>
						Mooring Designer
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
					<IconButton onClick={toggle} aria-label="toggle colour mode">
						{mode === "light" ? <DarkModeIcon /> : <LightModeIcon />}
					</IconButton>
				</Toolbar>
			</AppBar>

			<Container maxWidth="sm" sx={{ py: 6 }}>
				<Stack spacing={3}>
					<Box>
						<Typography variant="h4" gutterBottom>
							Design a single-point mooring
						</Typography>
						<Typography color="text.secondary">
							Pick components from the shared catalogue, set the water depth and
							current profile, and run a quasi-static analysis.
						</Typography>
					</Box>

					<Card variant="outlined">
						<CardContent>
							<Typography variant="overline" color="text.secondary">
								API status
							</Typography>
							{meta.isLoading && <Typography>Checking…</Typography>}
							{meta.isError && (
								<Typography color="error">
									Cannot reach the API. Is the FastAPI service running on
									http://localhost:8000?
								</Typography>
							)}
							{meta.data && (
								<Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
									<Chip
										size="small"
										color="success"
										label={`api ${meta.data.api_version}`}
									/>
									<Chip
										size="small"
										label={`contract v${meta.data.contract_version}`}
									/>
									<Chip
										size="small"
										label={`submoor ${meta.data.submoor_version}`}
									/>
									<Chip
										size="small"
										variant="outlined"
										label={
											components.data
												? `${components.data.length} components`
												: components.isError
													? "catalogue unavailable"
													: "loading catalogue…"
										}
									/>
								</Stack>
							)}
						</CardContent>
					</Card>

					<Stack direction="row" spacing={1.5}>
						<Button
							variant="contained"
							size="large"
							component={Link}
							href="/design/new"
							sx={{ flex: 1 }}
						>
							Start a design
						</Button>
						{user && (
							<Button
								variant="outlined"
								size="large"
								startIcon={<FolderOpenIcon />}
								component={Link}
								href="/moorings"
							>
								My moorings
							</Button>
						)}
					</Stack>
				</Stack>
			</Container>
		</>
	);
}
