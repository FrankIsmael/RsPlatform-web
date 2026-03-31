const BENEFITS = [
  {
    role: 'Owners & Agents',
    headline: 'Tap into a motivated referrer network.',
    description:
      'List your properties and let the community do the outreach. Every lead is traceable, every referrer accountable.',
  },
  {
    role: 'Referrers',
    headline: 'Share properties. Track leads. Earn commissions.',
    description:
      'Your unique link is your asset. We handle the tracking — you focus on connecting the right people.',
  },
  {
    role: 'Buyers & Renters',
    headline: 'Properties you can trust.',
    description:
      'Discover properties recommended by real people in your network, not anonymous listings.',
  },
]

export default function Benefits() {
  return (
    <section id="benefits" className="py-24 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16">
          <span className="text-xs font-medium tracking-widest uppercase text-zinc-400">
            Who it&apos;s for
          </span>
          <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-zinc-200">
            Built for every role
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {BENEFITS.map((item) => (
            <div
              key={item.role}
              className="border border-zinc-100 rounded-2xl p-8 hover:border-emerald-600 transition-colors flex flex-col gap-4"
            >
              <span className="text-xs font-medium tracking-widest uppercase text-emerald-600">
                {item.role}
              </span>
              <h3 className="text-lg font-semibold text-zinc-200 leading-snug">
                {item.headline}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
