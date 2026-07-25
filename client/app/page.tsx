import Link from "next/link";

export default async function Home() {
	return (
		<main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
			<div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(70,157,255,0.32),_transparent_34%),radial-gradient(circle_at_80%_20%,_rgba(34,197,94,0.18),_transparent_28%),linear-gradient(180deg,_#07111f_0%,_#09182d_45%,_#050a12_100%)]" />
			<div className="absolute inset-x-0 top-0 h-px bg-white/10" />
			<div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-6 sm:px-8 lg:px-12">
				<header className="flex items-center justify-between rounded-full border border-white/10 bg-white/5 px-5 py-3 backdrop-blur-md">
					<div>
						<p className="text-sm font-semibold tracking-[0.28em] text-cyan-200 uppercase">
							GridFlow
						</p>
						<p className="text-xs text-white/55">
							Plan EV growth before demand becomes a constraint.
						</p>
					</div>
					<a
						href="#contact"
						className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-300/20"
					>
						Talk to us
					</a>
				</header>

				<section className="grid flex-1 items-center gap-14 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
					<div className="max-w-3xl">
						<div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-sm text-emerald-100">
							<span className="h-2 w-2 rounded-full bg-emerald-300" />
							Complimentary to dynamic charging platforms like ChargePilot
						</div>
						<h1 className="mt-8 text-5xl font-semibold tracking-tight text-balance sm:text-6xl lg:text-7xl">
							See where EV demand will break first, then act before it does.
						</h1>
						<p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
							An intelligence layer for planners, utilities, fleets, and drivers that combines real-time user signals with grid data to recommend the right charging strategy, the right location, and the right price window.
						</p>

						<div className="mt-10 flex flex-wrap gap-4">
							<Link
								href="/planner"
								className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
							>
								Planner dashboard
							</Link>
							<a
								href="#use-cases"
								className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100"
							>
								Explore use cases
							</a>
							<a
								href="#contact"
								className="rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
							>
								Request a demo
							</a>
						</div>

						<div className="mt-10 grid gap-4 sm:grid-cols-3">
							{[
								{
									value: "Real-time",
									label: "User and grid data fused into one planning layer",
								},
								{
									value: "Fewer queues",
									label: "Charging plans that reduce waits and throttling surprises",
								},
								{
									value: "Better siting",
									label: "Identify where new stations or grid upgrades matter most",
								},
							].map((item) => (
								<div
									key={item.value}
									className="rounded-3xl border border-white/10 bg-white/6 p-5 backdrop-blur-sm"
								>
									<p className="text-2xl font-semibold text-white">{item.value}</p>
									<p className="mt-2 text-sm leading-6 text-slate-300">{item.label}</p>
								</div>
							))}
						</div>
					</div>

					<div className="relative">
						<div className="absolute inset-0 -z-10 rounded-[2rem] bg-cyan-400/10 blur-3xl" />
						<div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl">
							<div className="rounded-[1.5rem] border border-white/10 bg-gradient-to-b from-white/10 to-transparent p-5">
								<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">
									Decision console
								</p>
								<div className="mt-5 space-y-4">
									<div className="rounded-2xl bg-white/5 p-4">
										<p className="text-sm text-white/55">Urban planning</p>
										<p className="mt-1 text-lg font-medium text-white">
											Recommend new charging stations or local grid upgrades.
										</p>
									</div>
									<div className="rounded-2xl bg-white/5 p-4">
										<p className="text-sm text-white/55">Driver and fleet routing</p>
										<p className="mt-1 text-lg font-medium text-white">
											Plan where to charge, when to charge, and what it may cost.
										</p>
									</div>
									<div className="rounded-2xl bg-white/5 p-4">
										<p className="text-sm text-white/55">Grid-aware operations</p>
										<p className="mt-1 text-lg font-medium text-white">
											Reduce demand spikes, queues, and throttling-driven delays.
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>
				</section>

				<section id="use-cases" className="grid gap-6 border-t border-white/10 py-16 lg:grid-cols-2">
					<div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-8">
						<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">For planners</p>
						<h2 className="mt-4 text-3xl font-semibold text-white">Use real-world demand signals to decide where infrastructure should grow.</h2>
						<p className="mt-4 text-base leading-7 text-slate-300">
							Support urban planning with evidence: identify whether a district needs additional charging stations, grid reinforcement, or both. The goal is to expand capacity where it creates the most relief for drivers and operators.
						</p>
					</div>

					<div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-8">
						<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">For drivers and fleets</p>
						<h2 className="mt-4 text-3xl font-semibold text-white">Plan charging with more freedom and fewer surprises.</h2>
						<p className="mt-4 text-base leading-7 text-slate-300">
							Route around congestion, anticipate dynamic throttling, avoid long queues, and compare charging options before arriving. That means better trip planning, lower operational risk, and a clearer view of expected cost.
						</p>
					</div>
				</section>

				<section className="grid gap-6 border-t border-white/10 py-16 lg:grid-cols-[0.9fr_1.1fr]">
					<div>
						<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">Why it matters</p>
						<h2 className="mt-4 text-3xl font-semibold text-white">A planning layer on top of dynamic charging.</h2>
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						{[
							"Complements dynamic charging systems by giving users visibility before they plug in.",
							"Helps operators balance utility constraints with driver convenience and price sensitivity.",
							"Turns live grid and demand data into actionable recommendations instead of raw telemetry.",
							"Supports both strategic infrastructure planning and day-to-day charging decisions.",
						].map((item) => (
							<div key={item} className="rounded-2xl border border-white/10 bg-black/20 p-5 text-slate-200">
								{item}
							</div>
						))}
					</div>
				</section>

				<section
					id="contact"
					className="mb-4 rounded-[2rem] border border-cyan-300/15 bg-cyan-300/10 px-8 py-10"
				>
					<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-100">Ready for a pilot</p>
					<div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
						<div className="max-w-2xl">
							<h2 className="text-3xl font-semibold text-white">Show planners and drivers what the grid can actually support.</h2>
							<p className="mt-3 text-base leading-7 text-slate-300">
								Use the platform as a complementary layer to ChargePilot-style dynamic charging, so users can plan ahead, choose better, and reduce disruption.
							</p>
						</div>
						<a
							href="#use-cases"
							className="inline-flex w-fit items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100"
						>
							Review the use cases
						</a>
					</div>
				</section>
			</div>
		</main>
	);
}
