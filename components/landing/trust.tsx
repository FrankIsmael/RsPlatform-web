const PILLARS = [
  {
    title: 'Referral traceability',
    description:
      'Every referral is permanently linked to its source. The first referrer always gets the credit — no disputes.',
  },
  {
    title: 'Lead tracking',
    description:
      'Know exactly where each lead came from and follow its status through the entire pipeline.',
  },
  {
    title: 'Commission visibility',
    description:
      'See your projected and confirmed earnings in real time. No surprises when the deal closes.',
  },
]

export default function Trust() {
  return (
    <section className="py-24 px-6 bg-zinc-50">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16">
          <span className="text-xs font-medium tracking-widest uppercase text-zinc-400">
            Transparency
          </span>
          <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
            Built on trust, backed by data
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-zinc-200">
          {PILLARS.map((pillar) => (
            <div key={pillar.title} className="flex flex-col gap-3 py-8 md:py-0 md:px-10 first:md:pl-0 last:md:pr-0">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <h3 className="text-base font-semibold text-zinc-900">{pillar.title}</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">{pillar.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
