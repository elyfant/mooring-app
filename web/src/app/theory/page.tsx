"use client";

import { AccountMenu } from "@/components/auth/AccountMenu";
import { useColorMode } from "@/theme/ThemeRegistry";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import {
	AppBar,
	Box,
	Container,
	Divider,
	IconButton,
	List,
	ListItem,
	Link as MLink,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableRow,
	Toolbar,
	Typography,
} from "@mui/material";
import Link from "next/link";

const TOC = [
	{ id: "physics", label: "1. The physics, in one page" },
	{ id: "clarifications", label: "2. Conventions & clarifications" },
	{
		id: "worked-example",
		label: "3. Worked example — trading anchor margin for blow-down",
	},
	{ id: "starting-info", label: "4. What you need before you start a design" },
	{ id: "how-to", label: "5. How to use this app" },
	{ id: "limitations", label: "6. Limitations — this is a model" },
	{ id: "designing-for-limits", label: "7. Designing for the limiting factor" },
	{ id: "references", label: "References" },
];

function H2({ id, children }: { id: string; children: React.ReactNode }) {
	return (
		<Typography
			id={id}
			variant="h5"
			component="h2"
			sx={{ mt: 6, mb: 2, fontWeight: 700, scrollMarginTop: "80px" }}
		>
			{children}
		</Typography>
	);
}

function H3({ children }: { children: React.ReactNode }) {
	return (
		<Typography
			variant="h6"
			component="h3"
			sx={{ mt: 3, mb: 1, fontWeight: 600 }}
		>
			{children}
		</Typography>
	);
}

function P({ children }: { children: React.ReactNode }) {
	return (
		<Typography sx={{ mb: 1.5 }} color="text.secondary">
			{children}
		</Typography>
	);
}

export default function TheoryPage() {
	const { mode, toggle } = useColorMode();

	return (
		<>
			<AppBar position="sticky">
				<Toolbar>
					<IconButton edge="start" component={Link} href="/" aria-label="back">
						<ArrowBackIcon />
					</IconButton>
					<Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 600 }}>
						Mooring theory & design guide
					</Typography>
					<AccountMenu />
					<IconButton onClick={toggle} aria-label="toggle colour mode">
						{mode === "light" ? <DarkModeIcon /> : <LightModeIcon />}
					</IconButton>
				</Toolbar>
			</AppBar>

			<Container maxWidth="md" sx={{ py: 5 }}>
				<Typography variant="h4" gutterBottom sx={{ fontWeight: 700 }}>
					Mooring design & dynamics — theory and guide
				</Typography>
				<P>
					This page covers the physics behind the solver this app uses, the
					conventions it expects you to enter data in, a worked trade-off
					example, what to collect before you start a design, how to drive the
					app itself, and — just as important — what the model{" "}
					<em>doesn&apos;t</em> capture. It focuses on the questions that have
					come up in practice while using the tool, not a full textbook
					treatment.
				</P>
				<P>
					<strong>Scope note:</strong> this app currently designs and analyses{" "}
					<strong>single-point, subsurface, taut-line</strong> moorings — the
					top of the mooring sits at some height below the surface and the line
					stays in tension top to bottom, same as mooring 18 (WAP2612-CT1) in
					the worked example below. Slack/catenary moorings and surface buoys
					(which rest on the surface and go slack near the bottom in low
					current) are a different problem and aren&apos;t modelled here yet.
				</P>

				<Paper variant="outlined" sx={{ p: 2, my: 3 }}>
					<Typography variant="overline" color="text.secondary">
						On this page
					</Typography>
					<List dense disablePadding>
						{TOC.map((t) => (
							<ListItem key={t.id} disableGutters sx={{ py: 0.25 }}>
								<MLink href={`#${t.id}`} underline="hover">
									{t.label}
								</MLink>
							</ListItem>
						))}
					</List>
				</Paper>

				{/* ----------------------------------------------------------- */}
				<H2 id="physics">1. The physics, in one page</H2>
				<P>
					A single-point subsurface mooring is, mechanically, a string of
					elements in tension between an anchor on the seabed and a float (or
					floats) near the top. Four forces decide its shape:
				</P>
				<List sx={{ listStyleType: "disc", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Buoyancy</strong> — net, per element, positive (floats) or
						negative (anchors, chain, dense instruments). Summed from the top
						down this is what keeps the line taut.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Current drag</strong> — horizontal force on every element,
						roughly F ∝ ½·ρ·C<sub>d</sub>·A·U², where U is the local current
						speed, A the element&apos;s frontal area and C<sub>d</sub> its drag
						coefficient. It grows with the <em>square</em> of current speed —
						doubling the current quadruples the drag.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Weight</strong> — gravity on the anchor (and any other
						negatively-buoyant element) holding the bottom end down.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Tension</strong> — what every line segment carries to
						balance the three forces above at each node.
					</ListItem>
				</List>
				<P>
					With zero current, buoyancy pulls the line straight up and every float
					sits at its <em>neutral height</em> — the app shows this as the grey
					"as-designed" shape. Turn the current on and drag tips the whole
					assembly over, pulling every element down and sideways — this vertical
					drop is <strong>blow-down</strong> (or "excursion"). It is exactly the
					same mechanism as a tethered balloon leaning over in the wind: more
					buoyancy (more tension in the tether) resists the lean for a given
					force; more drag area or a stronger current increases the lean for a
					given buoyancy.
				</P>
				<P>
					The solver (<code>submoor</code>, an open-source port of Richard
					Dewey&apos;s <em>Mooring Design & Dynamics</em>, MD&D — see{" "}
					<MLink href="#references">References</MLink>) finds the equilibrium
					shape by iterating node-by-node from the anchor upward until every
					element&apos;s forces balance, the same static force-balance approach
					MD&D and NIWA&apos;s <code>moordyn4.m</code> use. It is{" "}
					<strong>quasi-static</strong>: it solves one current snapshot at a
					time to find the equilibrium shape under that current, not a
					time-domain simulation of waves or vessel motion (see{" "}
					<MLink href="#limitations">Limitations</MLink>).
				</P>
				<P>
					The anchor has to resist being dragged or lifted by the line&apos;s
					pull on it. That pull resolves into a vertical component (trying to
					lift the anchor) and a horizontal component (trying to drag it along
					the seabed, resisted by friction). The model totals these and checks
					the anchor&apos;s installed weight against both — see{" "}
					<MLink href="#clarifications">wet vs. dry weight</MLink> below.
				</P>

				{/* ----------------------------------------------------------- */}
				<H2 id="clarifications">2. Conventions & clarifications</H2>
				<P>
					These are the points that have actually tripped people up using the
					app — worth reading closely.
				</P>

				<H3>Current magnitude is a resultant, not an average</H3>
				<P>
					Every current point has an east component (u) and a north component
					(v), in m/s. The magnitude shown anywhere in the app —{" "}
					<code>√(u² + v²)</code> — is the instantaneous resultant speed{" "}
					<em>at that one depth</em>. It is never a depth average or a time
					average: the current profile is a single static snapshot (one speed
					and direction per depth), and the sensitivity scan and blow-down
					calculations always use the near-surface (top-of-profile) point's
					magnitude, because that point sees the clearest water and usually
					drives the worst blow-down. Direction is reported as a compass bearing
					in °T — the direction the current flows <em>towards</em>, clockwise
					from North — which is the oceanographic "current" convention, the
					opposite of meteorology&apos;s "wind from" convention. Keep that in
					mind if you're used to wind roses.
				</P>

				<H3>Depth below surface vs. height above bed</H3>
				<P>
					The Environment panel asks for each current point&apos;s{" "}
					<strong>depth below the sea surface</strong> (0 m = surface). The
					solver and the saved database record, underneath, both use{" "}
					<strong>height above the sea bed</strong> (HAB) — that is the physical
					quantity the force balance is computed against. The app converts
					automatically (HAB = water depth − depth), at the moment it builds a
					request or saves. The practical effect: a current point you set at "0
					m depth" stays pinned to the surface if you later change the water
					depth; a point you set to represent the seabed does <em>not</em>{" "}
					automatically follow a changed water depth — you need to update its
					depth to match. Always include a point at the seabed (the deepest
					depth value, equal to the water depth): the solver's own documentation
					for the underlying model states the profile "must reach the bed," and
					without a bottom point the interpolation linearly{" "}
					<em>extrapolates</em> past your deepest entry, which can quietly hand
					the anchor an unrealistic bottom current.
				</P>

				<H3>Anchor weight: wet vs. dry</H3>
				<P>
					<strong>Dry (air) weight</strong> is what you'd put on a scale or
					order — the number on the spec sheet.{" "}
					<strong>Wet (submerged) weight</strong> is what the anchor actually
					weighs underwater, after buoyant displacement — always less than dry
					weight, by a material-dependent fraction (lead: ~91% of dry; scrap
					railway iron: ~87%, both at seawater density). The force balance only
					ever cares about wet weight, because that's the force actually
					resisting the line's pull. The app reports both so you can both order
					the right mass and understand the margin.
				</P>
				<P>
					There are also two distinct anchor pass/fail numbers, easy to
					conflate:
				</P>
				<List sx={{ listStyleType: "disc", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Weight on bottom</strong> — a binary, physical threshold. It
						must stay negative; zero or positive means the anchor physically
						lifts or drags at that current. This is the real failure point.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Safe wet/dry mass</strong> — a <em>recommended</em> mass,
						scaled up from the actual load by a safety factor (WHOI/MDD default
						×1.5), meant to leave margin for currents or conditions beyond what
						you modelled. Changing the safety factor changes this recommended
						number and the pass/fail line in the Anchor tab — it does not change
						the physical current at which weight-on-bottom actually crosses
						zero. It's a reporting knob, not a physical lever.
					</ListItem>
				</List>

				{/* ----------------------------------------------------------- */}
				<H2 id="worked-example">
					3. Worked example — trading anchor margin for blow-down
				</H2>
				<P>
					Mooring 18 (WAP2612-CT1): 800 m water depth, three 20 kg "200 m
					working depth" trawl floats clamped near the top, a 150 kg dry (136.5
					kg wet) lead anchor, current profile peaking at 0.283 m/s near the
					surface. Scaling the whole profile up to find where each failure mode
					actually triggers:
				</P>
				<Table size="small" sx={{ mb: 2 }}>
					<TableHead>
						<TableRow>
							<TableCell>Configuration</TableCell>
							<TableCell align="right">Floats exceed 200 m depth at</TableCell>
							<TableCell align="right">Anchor drags at</TableCell>
							<TableCell align="right">Headroom (anchor ÷ float)</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						<TableRow>
							<TableCell>as designed</TableCell>
							<TableCell align="right">0.57 m/s</TableCell>
							<TableCell align="right">1.66 m/s</TableCell>
							<TableCell align="right">2.9×</TableCell>
						</TableRow>
						<TableRow>
							<TableCell>+2 floats (+40 kg buoyancy)</TableCell>
							<TableCell align="right">0.72 m/s</TableCell>
							<TableCell align="right">1.20 m/s</TableCell>
							<TableCell align="right">1.67×</TableCell>
						</TableRow>
						<TableRow>
							<TableCell>+3 floats (+60 kg buoyancy)</TableCell>
							<TableCell align="right">0.78 m/s</TableCell>
							<TableCell align="right">1.05 m/s</TableCell>
							<TableCell align="right">1.35×</TableCell>
						</TableRow>
					</TableBody>
				</Table>
				<P>
					As designed, the floats pass their depth rating at only a third of the
					current needed to drag the anchor — the anchor has far more unused
					margin than the thing that actually fails first. Adding buoyancy near
					the top raises the current needed to over-run the float's depth
					rating, at the direct cost of the anchor's margin (more net buoyancy
					means more vertical load the anchor has to hold down). This is exactly
					the "sacrifice anchor holding to help the float" trade described in{" "}
					<MLink href="#designing-for-limits">§7</MLink> — and it's only visible
					if you check <em>both</em> thresholds, not just the one the app flags
					by default.
				</P>

				{/* ----------------------------------------------------------- */}
				<H2 id="starting-info">4. What you need before you start a design</H2>
				<H3>Water depth</H3>
				<P>The total water column depth at the deployment site, in metres.</P>
				<H3>Current profile — how many points, at what depths</H3>
				<List sx={{ listStyleType: "disc", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Minimum two points</strong>: one near the surface, one at
						the seabed. Always include the seabed point (see{" "}
						<MLink href="#clarifications">§2</MLink>) — omitting it means the
						solver extrapolates, which is worse than a rough guess.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>More points where the current shears</strong> — add a
						breakpoint anywhere the speed or direction changes noticeably with
						depth (a strong wind-driven surface layer over a weaker/rotated deep
						current, for example). A roughly uniform water column needs only the
						two end points; a strongly sheared one needs enough points to
						capture each layer.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Use your design/extreme condition, not the mean</strong> —
						this is a pass/fail safety check against a chosen current, not an
						operational forecast. Feed it the current you need the mooring to
						survive (a return-period extreme, the strongest tidal phase, a storm
						current from an ADCP or current-meter record for the site), then use
						the Current Sensitivity scan to see how much further margin you
						actually have beyond that.
					</ListItem>
				</List>
				<H3>Seabed type</H3>
				<P>
					Recorded against the design (mud / sand / gravel / rock / unknown) for
					your own records and reporting.{" "}
					<strong>It is not yet used by the anchor-holding calculation</strong>{" "}
					— the model currently applies a single fixed WHOI/MDD bed-friction
					coefficient (0.6) regardless of which seabed type you pick. If your
					site is unusually soft (mud) or unusually hard (rock), sanity-check
					the anchor holding against published values for that substrate
					yourself; don't rely on the seabed-type field to have adjusted
					anything yet.
				</P>
				<H3>Component data</H3>
				<P>
					Buoyancy, dimensions and drag coefficient for every element — normally
					pulled straight from the shared catalogue. If you add a custom
					component, those four numbers (buoyancy, length/diameter, drag
					coefficient, and breaking load for anything load-bearing) are what the
					solver actually uses; get them right or the whole analysis inherits
					the error.
				</P>

				{/* ----------------------------------------------------------- */}
				<H2 id="how-to">5. How to use this app</H2>
				<List sx={{ listStyleType: "decimal", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.5 }}>
						<strong>Start a design</strong> from the home page, or open an
						existing one from "My moorings."
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.5 }}>
						<strong>Build the assembly</strong>: drag components from the
						catalogue into the line (top to bottom), or clamp instruments onto a
						line segment at a chosen height. Custom elements are available from
						the catalogue picker too.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.5 }}>
						<strong>Set the environment</strong> (toolbar → Environment): water
						depth, seabed type, the current profile (depth below surface + u/v
						per point — see <MLink href="#starting-info">§4</MLink>), and
						optionally an anchor safety factor override.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.5 }}>
						<strong>Run analysis</strong>, then read the result tabs:
						<List sx={{ listStyleType: "circle", pl: 4 }}>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Summary</strong> — mooring length, top-float height at
								rest vs. under the current, blow-down, reserve buoyancy.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Anchor</strong> — material, dry/wet weight installed,
								holding/drag loads, safe mass with margin (see{" "}
								<MLink href="#clarifications">§2</MLink>).
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Elements</strong> — every element's solved height,
								blow-down, tilt and tension.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Backup</strong> — reserve buoyancy above the release,
								plotted against depth.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Criteria</strong> — the four built-in pass/fail checks
								(blow-down &lt; 10% of mooring length, instrument tilt &lt; 27°,
								line tension &lt; its material's working-load fraction, anchor
								holding negative) — see Hamilton (1989) in{" "}
								<MLink href="#references">References</MLink>. None of these are
								a depth-rating check on any specific component — see{" "}
								<MLink href="#limitations">§6</MLink>.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Current sensitivity</strong> — scans the whole profile
								up in scale and reports the multiple of your configured current
								at which the anchor stops holding. Use this on every design, and
								cross-check it against any component's own depth/pressure rating
								by hand — see <MLink href="#worked-example">§3</MLink>.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Warnings / Errors</strong> — anything the solver itself
								flagged (non-convergence, buoyancy going negative partway down
								the line, an overweight/underweight anchor, tilt exceeding the
								limit).
							</ListItem>
						</List>
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.5 }}>
						<strong>Save</strong> (requires a verified account) to keep the
						design and its last analysis snapshot, or{" "}
						<strong>download the PDF report</strong> for sharing — it includes
						every element's analysis, the full current profile, and the
						sensitivity scan if you've run one.
					</ListItem>
				</List>

				{/* ----------------------------------------------------------- */}
				<H2 id="limitations">6. Limitations — this is a model</H2>
				<P>No model is the real ocean. Specifically, this one:</P>
				<List sx={{ listStyleType: "disc", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Is quasi-static</strong>: it solves one fixed current
						snapshot to equilibrium. It does not simulate waves, surface vessel
						motion, tides changing in time, or dynamic snap loads from a line
						going momentarily slack then retensioning.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Assumes a taut line throughout</strong>: every segment
						carries tension; there's no seabed-contact or catenary physics
						beyond the single anchor node. Slack/catenary and surface-buoy
						moorings aren't modelled (see the scope note at the top of this
						page).
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>
							Doesn't use seabed type in the anchor calculation yet
						</strong>{" "}
						— see <MLink href="#starting-info">§4</MLink>.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>
							Has no automatic check against a component's own depth/pressure
							rating.
						</strong>{" "}
						The built-in "blow-down" criterion is a generic
						10%-of-mooring-length guideline (Hamilton 1989), not a pass/fail
						against any particular float or instrument's rated depth. If a
						component has a hard depth limit, you have to track its solved depth
						against that limit yourself, as in{" "}
						<MLink href="#worked-example">§3</MLink>.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>
							Doesn't model biofouling, corrosion, creep or fatigue
						</strong>{" "}
						— drag and buoyancy are fixed at the values you enter for the whole
						deployment; a heavily-fouled mooring six months in will have more
						drag than day one.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						<strong>Is only as good as the current you give it.</strong> It
						doesn't pick a "design current" for you or run a statistical
						extreme-value analysis — that's your site knowledge and data to
						bring in (see <MLink href="#starting-info">§4</MLink>).
					</ListItem>
				</List>
				<P>
					Treat every number out of this tool as an engineering estimate to
					apply judgement to, not a certified capacity.
				</P>

				{/* ----------------------------------------------------------- */}
				<H2 id="designing-for-limits">7. Designing for the limiting factor</H2>
				<P>
					The failure mode the app highlights by default (anchor holding) is not
					always the one that actually bites first — the worked example above is
					a real case where it wasn't. Before accepting a design:
				</P>
				<List sx={{ listStyleType: "decimal", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Run the Current Sensitivity scan, and separately check the solved
						depth of anything with a hard depth/pressure rating as the current
						scales up (manually, as in <MLink href="#worked-example">§3</MLink>{" "}
						— the app won't flag this for you yet).
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Identify whichever threshold is reached at the <em>lower</em>{" "}
						current — that's your real limiting factor, regardless of which one
						the Criteria tab happens to flag.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Pick the lever that matches the constraint you actually have:
						<List sx={{ listStyleType: "disc", pl: 4 }}>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Add buoyancy near the top</strong> — reduces blow-down,
								but increases the vertical load the anchor must hold. Worth it
								when you have anchor margin to spend and can't add more anchor
								mass.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Reduce drag</strong> (fewer or smaller clamp-ons,
								lower-C<sub>d</sub> housings, less frontal area) — reduces
								blow-down <em>and</em> anchor load together. Check this before
								spending any buoyancy/anchor trade-off, since it's the one
								genuinely free win.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Add anchor mass</strong> — more holding margin, no
								effect on blow-down. The direct fix when resources allow it.
							</ListItem>
							<ListItem sx={{ display: "list-item", py: 0.1 }}>
								<strong>Relocate or re-spec depth-sensitive gear</strong> — if
								the science allows it, moving a depth-rated component deeper
								(where blow-down has less room to push it further) or swapping
								it for a higher-rated housing changes its exposure directly.
							</ListItem>
						</List>
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Don't use the anchor safety factor to "fix" a marginal design — it
						only changes the reported recommended mass and pass/fail line, not
						the physical current at which the anchor actually drags (see{" "}
						<MLink href="#clarifications">§2</MLink>). Set it based on how
						confident you are in your current data and how bad the consequences
						of a failure would be, not to make a number turn green.
					</ListItem>
				</List>

				{/* ----------------------------------------------------------- */}
				<H2 id="references">References</H2>
				<List sx={{ listStyleType: "disc", pl: 4, mb: 1.5 }}>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Dewey, R.K. (1999).{" "}
						<em>
							Mooring Design & Dynamics — a MATLAB®-based program for the design
							and analysis of oceanographic moorings.
						</em>{" "}
						Marine Models, 1, 103–157. Software & docs:{" "}
						<MLink
							href="https://rkdewey.github.io/Mooring-Design-and-Dynamics/"
							target="_blank"
							rel="noopener"
						>
							rkdewey.github.io/Mooring-Design-and-Dynamics
						</MLink>{" "}
						— the origin of the <code>submoor</code> solver this app runs.
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Hamilton, J.M. (1989).{" "}
						<em>
							Validation and Practical Applications of a Sub-Surface Mooring
							Model.
						</em>{" "}
						Canadian Technical Report of Hydrography and Ocean Sciences No. 119.
						Fisheries and Oceans Canada.{" "}
						<MLink
							href="https://waves-vagues.dfo-mpo.gc.ca/Library/112322.pdf"
							target="_blank"
							rel="noopener"
						>
							PDF
						</MLink>{" "}
						— source of the built-in design criteria (excursion &lt; 10% of
						mooring length, line tension &lt; 50% of breaking load for wire /
						33% for Kevlar).
					</ListItem>
					<ListItem sx={{ display: "list-item", py: 0.25 }}>
						Hoerner, S.F. (1965). <em>Fluid-Dynamic Drag.</em> — source of the
						tilted-cylinder drag and lift terms used for elements that tilt
						under load.
					</ListItem>
				</List>
			</Container>
		</>
	);
}
