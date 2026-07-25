import Map from "../components/Map";
import PlainMap from "../components/PlainMap";

export default async function Page() {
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

                    <div className="hidden items-center gap-3 rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-slate-300 md:flex">
                        <span className="h-2 w-2 rounded-full bg-emerald-300" />
                        Singapore coverage preview
                    </div>
                </header>

                <section className="relative flex flex-1 flex-col lg:flex-row">
                    <aside className="z-10 border-b border-white/10 bg-slate-950/65 p-4 backdrop-blur-xl lg:w-[380px] lg:border-b-0 lg:border-r lg:p-6">
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20">
                            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-200">
                                Ready when data arrives
                            </p>
                            <h1 className="mt-4 text-3xl font-semibold text-white">
                                Plan charging around demand, not after it spikes.
                            </h1>
                            <p className="mt-4 text-sm leading-6 text-slate-300">
                                This screen is designed as the operator and driver workspace. When real-time signals are connected,
                                it can highlight congestion, charging options, route impacts, and where the grid or station network
                                needs attention.
                            </p>

                            <div className="mt-6 space-y-3">
                                {[
                                    "Recommend new charging stations or grid upgrades.",
                                    "Compare charging locations before drivers commit to a stop.",
                                    "Reduce queueing, throttling surprises, and demand spikes.",
                                ].map((item) => (
                                    <div key={item} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200">
                                        {item}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                                <p className="text-xs uppercase tracking-[0.2em] text-white/45">Mode</p>
                                <p className="mt-1 text-base font-medium text-white">Planning overview</p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                                <p className="text-xs uppercase tracking-[0.2em] text-white/45">Coverage</p>
                                <p className="mt-1 text-base font-medium text-white">Urban and fleet routing</p>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:col-span-2 lg:col-span-1">
                                <p className="text-xs uppercase tracking-[0.2em] text-white/45">Status</p>
                                <p className="mt-1 text-base font-medium text-white">Waiting on live charging data</p>
                            </div>
                        </div>
                    </aside>

                    <div className="relative flex min-h-[65vh] flex-1 p-4 sm:p-6 lg:min-h-0">
                        <div className="absolute inset-4 rounded-[2rem] bg-cyan-400/10 blur-3xl" />
                        <div className="relative min-h-[65vh] flex-1 overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/70 shadow-2xl shadow-black/30 backdrop-blur-xl lg:min-h-0">
                            <Map className="absolute inset-0" />

                            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,_rgba(5,10,18,0.15)_0%,_rgba(5,10,18,0.45)_100%)]" />

                            {/* <div className="pointer-events-none absolute left-4 top-4 max-w-sm rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200 shadow-lg backdrop-blur-md">
                                Map view will display charging sites, grid pressure, route suggestions, and price-aware planning once data is connected.
                            </div> */}

                            {/* <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap gap-3 lg:left-auto lg:right-4 lg:max-w-xl lg:justify-end">
                                {[
                                    "Queue risk",
                                    "Grid throttling",
                                    "Best price window",
                                ].map((item) => (
                                    <div key={item} className="rounded-full border border-white/10 bg-slate-950/80 px-4 py-2 text-xs font-medium uppercase tracking-[0.18em] text-cyan-100 backdrop-blur-md">
                                        {item}
                                    </div>
                                ))}
                            </div> */}
                        </div>
                    </div>
                </section>
            </div>
        </main>
    )
}