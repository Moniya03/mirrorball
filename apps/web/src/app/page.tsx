import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-950 to-black text-slate-100">
      <div className="mx-auto flex max-w-5xl flex-col gap-16 px-6 py-24">
        <header className="flex flex-col gap-6">
          <p className="text-sm uppercase tracking-[0.3em] text-emerald-300">
            Mirrorball
          </p>
          <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
            Track everything you watch, map your mood, and let AI surface what
            to play next.
          </h1>
          <p className="max-w-2xl text-lg text-slate-300">
            Built with Next.js + Bun, Prisma, Better Auth, Neo4j, Qdrant, and a
            FastAPI LLM engine. This landing view is temporary until we wire the
            real dashboard and watch tracker.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link
              href="/dashboard"
              className="rounded-full bg-emerald-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
            >
              Open dashboard (soon)
            </Link>
            <Link
              href="/docs"
              className="rounded-full border border-slate-700 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500"
            >
              Read architecture plan
            </Link>
          </div>
        </header>
        <section className="grid gap-6 rounded-3xl border border-slate-800/80 bg-slate-950/50 p-8 sm:grid-cols-3">
          {["Watchlist", "Mood logs", "AI picks"].map((label) => (
            <div key={label} className="space-y-3">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                {label}
              </p>
              <div className="text-2xl font-semibold text-white">
                Coming soon
              </div>
              <p className="text-sm text-slate-400">
                API route + UI planned in architecture doc.
              </p>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
