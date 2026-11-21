import Navbar from '@/components/landing/navbar'
import Hero from '@/components/landing/hero'
import TwoWays from '@/components/landing/two-ways'
import AiFlow from '@/components/landing/ai-flow'
import Transparency from '@/components/landing/transparency'
import ForBrokers from '@/components/landing/for-brokers'
import Privacy from '@/components/landing/privacy'
import Footer from '@/components/landing/footer'

export default function Home() {
  return (
    <>
      <Navbar />
      <main id="contenido">
        <Hero />
        <TwoWays />
        <AiFlow />
        <Transparency />
        <ForBrokers />
        <Privacy />
      </main>
      <Footer />
    </>
  )
}
