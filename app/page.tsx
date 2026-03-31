import Navbar from '@/components/landing/navbar'
import Hero from '@/components/landing/hero'
import HowItWorks from '@/components/landing/how-it-works'
import Benefits from '@/components/landing/benefits'
import Trust from '@/components/landing/trust'
import FinalCta from '@/components/landing/final-cta'
import Footer from '@/components/landing/footer'

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <HowItWorks />
        <Benefits />
        <Trust />
        <FinalCta />
      </main>
      <Footer />
    </>
  )
}
