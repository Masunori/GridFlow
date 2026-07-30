import LoadLevelHeatmap from "@/app/components/LoadLevelHeatmap";

export default function Page() {
    return (
        <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(70,157,255,0.28),_transparent_34%),radial-gradient(circle_at_80%_20%,_rgba(34,197,94,0.15),_transparent_30%),linear-gradient(180deg,_#07111f_0%,_#081525_45%,_#050a12_100%)]" />
            <div className="absolute inset-x-0 top-0 h-px bg-white/10" />

            <div className="relative flex min-h-screen flex-col">
                <header className="flex items-center justify-between gap-4 border-b border-white/10 bg-white/5 px-4 py-4 backdrop-blur-md sm:px-6 lg:px-8">
                    <div>
                        <p className="text-sm font-semibold tracking-[0.28em] text-cyan-200 uppercase">
                            GridFlow
                        </p>
                        <p className="mt-1 text-xs text-white/55">
                            Live routing and charging planning for drivers, fleets, and planners.
                        </p>
                    </div>

                    <ul className="flex gap-4 text-sm font-medium text-white/75 h-full">
                        <li>
                            <a href="/planner/load-level" className="bg-white/30 h-full p-4 rounded-full hover:bg-white/40 transition">
                                Load Level
                            </a>
                        </li>
                        <li>
                            <a href="/planner/load-level" className="h-full p-4 rounded-full hover:bg-white/40 transition">
                                Infrastructure
                            </a>
                        </li>
                        <li>
                            <a href="/planner/grid-stress" className="h-full p-4 rounded-full hover:bg-white/40 transition">
                                Grid Stress
                            </a>
                        </li>
                        <li>
                            <a href="/planner/load-level" className="h-full p-4 rounded-full hover:bg-white/40 transition">
                                Recommendation
                            </a>
                        </li>
                    </ul>

                    <div className="hidden items-center gap-3 rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-slate-300 md:flex">
                        <span className="h-2 w-2 rounded-full bg-emerald-300" />
                        Singapore coverage preview
                    </div>
                </header>

                <LoadLevelHeatmap />
                {/* <StubHeatmap /> */}
            </div>
        </main>
    )
}