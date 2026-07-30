import Image from "next/image";
import Link from "next/link";

const dashboardCards = [
	{
		title: "Coverage",
		value: "--",
		description: "Planned areas and active charging clusters will appear here.",
	},
	{
		title: "Demand pressure",
		value: "--",
		description: "Hotspots will surface once live grid and usage signals are connected.",
	},
	{
		title: "Recommended actions",
		value: "--",
		description: "Suggestions for new stations, upgrades, or routing changes.",
	},
	{
		title: "Cost sensitivity",
		value: "--",
		description: "Expected charging cost windows and price volatility.",
	},
];

const planningSignals = [
	"Locate neighborhoods where charging demand is likely to outgrow supply.",
	"Compare infrastructure investment versus grid reinforcement.",
	"See where fleet charging could create avoidable peaks.",
	"Track where drivers may face queues, throttling, or higher rates.",
];

export default function PlannerPage() {
	return (
		<main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
			<div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(70,157,255,0.28),_transparent_34%),radial-gradient(circle_at_80%_20%,_rgba(34,197,94,0.15),_transparent_30%),linear-gradient(180deg,_#07111f_0%,_#081525_45%,_#050a12_100%)]" />
			<div className="absolute inset-x-0 top-0 h-px bg-white/10" />

			<div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-6 sm:px-8 lg:px-12">
				<header className="flex items-center justify-between rounded-full border border-white/10 bg-white/5 px-5 py-3 backdrop-blur-md">
					<div>
						<p className="text-sm font-semibold tracking-[0.28em] text-cyan-200 uppercase">
							Planner dashboard
						</p>
						<p className="text-xs text-white/55">
							A planning view for infrastructure, grid stress, and charging strategy.
						</p>
					</div>

					<div className="flex items-center gap-3">
						<Link
							href="/"
							className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
						>
							Home
						</Link>
						<Link
							href="/user"
							className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-300/20"
						>
							User view
						</Link>
					</div>
				</header>

				<section className="grid gap-6 py-8 lg:grid-cols-[1.2fr_0.8fr] lg:py-10">
					<div className="rounded-[2rem] border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/20 backdrop-blur-xl">
						<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">
							Planner overview
						</p>
						<h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
							Build the network where it matters most.
						</h1>
						<p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
							This dashboard will eventually combine live demand, grid stress, and charging behavior into a planning workspace.
							For now, it serves as a clean landing area for planners to scan empty metrics, prioritize regions, and compare action types.
						</p>

						<div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
							{dashboardCards.map((card) => (
								<div key={card.title} className="rounded-3xl border border-white/10 bg-slate-950/60 p-5">
									<p className="text-xs uppercase tracking-[0.2em] text-white/45">{card.title}</p>
									<p className="mt-3 text-3xl font-semibold text-white">{card.value}</p>
									<p className="mt-3 text-sm leading-6 text-slate-300">{card.description}</p>
								</div>
							))}
						</div>
					</div>

					<div className="rounded-[2rem] border border-white/10 bg-slate-950/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl">
						<div className="flex items-center justify-between">
							<div>
								<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">
									Action queue
								</p>
								<p className="mt-2 text-sm text-slate-300">
									No live recommendations yet.
								</p>
							</div>
							<div className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-emerald-100">
								Placeholder
							</div>
						</div>

						<div className="mt-6 space-y-3">
							{planningSignals.map((signal, index) => (
								<div key={signal} className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
									<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-300/10 text-sm font-semibold text-cyan-100">
										0{index + 1}
									</div>
									<p className="pt-1 text-sm leading-6 text-slate-200">{signal}</p>
								</div>
							))}
						</div>
					</div>
				</section>

				<section className="grid gap-6 pb-4 lg:grid-cols-[0.95fr_1.05fr]">
					<div className="rounded-[2rem] border border-white/10 bg-white/5 p-8">
						<p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">
							Planning focus
						</p>
						<h2 className="mt-4 text-2xl font-semibold text-white">
							What this dashboard will eventually help planners do.
						</h2>
						<p className="mt-4 text-base leading-7 text-slate-300">
							Use the same underlying data to support long-term infrastructure decisions and day-to-day charging strategy.
							The empty state is intentionally calm so future charts and recommendations can land without redesigning the page.
						</p>
					</div>

					<div className="grid gap-4 sm:grid-cols-2">
						<a 
							className="rounded-[1.5rem] border border-white/10 bg-slate-950/60 p-5"
							href="/planner/load-level"
						>
							<div className="h-36 w-full rounded-2xl border border-dashed border-white/10 bg-[linear-gradient(135deg,_rgba(255,255,255,0.04),_rgba(255,255,255,0.01))] relative">
								<Image src={"/images/heatmap.jpg"} alt="Hotspot Map" className="object-cover rounded-2xl" fill/>
							</div>
							<p className="mt-4 text-sm font-medium uppercase tracking-[0.18em] text-white/55">
								Charger load level
							</p>
						</a>
						<div className="rounded-[1.5rem] border border-white/10 bg-slate-950/60 p-5">
							<div className="h-36 rounded-2xl border border-dashed border-white/10 bg-[linear-gradient(135deg,_rgba(255,255,255,0.04),_rgba(255,255,255,0.01))]" />
							<p className="mt-4 text-sm font-medium uppercase tracking-[0.18em] text-white/55">
								Infrastructure priority list
							</p>
						</div>
						<a 
							className="rounded-[1.5rem] border border-white/10 bg-slate-950/60 p-5"
							href="/planner/grid-stress"
						>
							<div className="h-36 rounded-2xl border border-dashed border-white/10 bg-[linear-gradient(135deg,_rgba(255,255,255,0.04),_rgba(255,255,255,0.01))] relative"> 
								<Image src={"/images/grid-stress.png"} alt="Grid Stress Map" className="object-cover rounded-2xl" fill/>
							</div>
							<p className="mt-4 text-sm font-medium uppercase tracking-[0.18em] text-white/55">
								Grid stress timeline
							</p>
						</a>
						<div className="rounded-[1.5rem] border border-white/10 bg-slate-950/60 p-5">
							<div className="h-36 rounded-2xl border border-dashed border-white/10 bg-[linear-gradient(135deg,_rgba(255,255,255,0.04),_rgba(255,255,255,0.01))]" />
							<p className="mt-4 text-sm font-medium uppercase tracking-[0.18em] text-white/55">
								Recommended next actions
							</p>
						</div>
					</div>
				</section>
			</div>
		</main>
	);
}