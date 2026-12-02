import Navbar from '@/components/landing/navbar'
import Hero from '@/components/landing/hero'
import FeaturedListings from '@/components/landing/featured-listings'
import TwoWays from '@/components/landing/two-ways'
import AiFlow from '@/components/landing/ai-flow'
import Transparency from '@/components/landing/transparency'
import ForBrokers from '@/components/landing/for-brokers'
import Privacy from '@/components/landing/privacy'
import Footer from '@/components/landing/footer'

// Las propiedades recientes se renderizan en servidor y se refrescan cada 5 min.
export const revalidate = 300

export default function Home() {
  return (
    <>
      <Navbar />
      <main id="contenido">
        <Hero />
        <FeaturedListings />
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
