const STEPS = [
  {
    number: '01',
    title: 'Discover or publish',
    description:
      'Browse available properties or list your own. Every property gets a unique, shareable page.',
  },
  {
    number: '02',
    title: 'Share your referral link',
    description:
      'Generate a personal referral link for any property. Share it with your network — we track the origin.',
  },
  {
    number: '03',
    title: 'Earn when the deal closes',
    description:
      'When your referral leads to a closed deal, your commission is automatically calculated and assigned.',
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 px-6 bg-zinc-50">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16">
          <span className="text-xs font-medium tracking-widest uppercase text-zinc-400">
            Process
          </span>
          <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
            How it works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-8">
          {STEPS.map((step) => (
            <div key={step.number} className="flex flex-col gap-4">
              <span className="text-4xl font-light text-zinc-200 select-none">
                {step.number}
              </span>
              <h3 className="text-lg font-semibold text-zinc-900">{step.title}</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
