import Link from 'next/link'

export default function Hero() {
  return (
    <section className="pt-40 pb-28 px-6">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block text-xs font-medium tracking-widest uppercase text-emerald-600 mb-6">
          Community Real Estate
        </span>
        <h1 className="text-5xl md:text-6xl font-semibold tracking-tight text-zinc-200 leading-tight mb-6">
          Your network is your greatest asset.
        </h1>
        <p className="text-lg text-zinc-500 max-w-xl mx-auto leading-relaxed mb-10">
          A platform where every referral is tracked, every lead has an origin,
          and every deal earns its rightful commission.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="#how-it-works"
            className="w-full sm:w-auto text-sm font-medium border border-zinc-200 text-zinc-400 px-6 py-3 rounded-full hover:border-emerald-600 transition-colors"
          >
            See how it works
          </Link>
          <Link
            href="/register"
            className="w-full sm:w-auto text-sm font-medium bg-zinc-900 text-white px-6 py-3 rounded-full hover:bg-zinc-700 hover:text-emerald-600 transition-colors"
          >
            Join the community →
          </Link>
        </div>
      </div>
    </section>
  )
}
