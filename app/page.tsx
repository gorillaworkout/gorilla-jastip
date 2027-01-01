"use client"

import { plural } from "@/lib/plural"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ShieldCheck, Clock, Sparkles, ArrowRight, LogIn } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel"
import { TripsService, type DepartureTrip } from "@/lib/trips-service"
import OsakaTripBanner from "@/components/osaka-trip-banner"
import OsakaTripCard from "@/components/osaka-trip-card"
import FeeCalculator from "@/components/fee-calculator"
import OrderForm from "@/components/order-form"
import ProductCatalog from "@/components/product-catalog"
 

export default function HomePage() {
  const router = useRouter()
  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null)
  const autoTimerRef = useRef<NodeJS.Timeout | null>(null)
  const [brandsApi, setBrandsApi] = useState<CarouselApi | null>(null)
  const brandsTimerRef = useRef<NodeJS.Timeout | null>(null)
  const [trips, setTrips] = useState<DepartureTrip[]>([])
  const [tripsLoading, setTripsLoading] = useState(true)
  // Halaman dibuat saat build, jadi tahun diisi di browser supaya tidak tertinggal
  const [year, setYear] = useState<number | null>(null)

  useEffect(() => setYear(new Date().getFullYear()), [])

  // Simple autoplay for gallery
  useEffect(() => {
    if (!carouselApi) return
    autoTimerRef.current && clearInterval(autoTimerRef.current)
    autoTimerRef.current = setInterval(() => {
      carouselApi.scrollNext()
    }, 3000)
    return () => {
      if (autoTimerRef.current) clearInterval(autoTimerRef.current)
    }
  }, [carouselApi])

  // Autoplay for brands carousel
  useEffect(() => {
    if (!brandsApi) return
    brandsTimerRef.current && clearInterval(brandsTimerRef.current)
    brandsTimerRef.current = setInterval(() => {
      brandsApi.scrollNext()
    }, 2500)
    return () => {
      if (brandsTimerRef.current) clearInterval(brandsTimerRef.current)
    }
  }, [brandsApi])

  // Note: Do NOT auto-redirect logged-in users away from home. Users should be able
  // to view the landing page even when authenticated.

  // Load trips for home page
  useEffect(() => {
    const loadTrips = async () => {
      try {
        setTripsLoading(true)
        const tripsData = await TripsService.getHomePageTrips()
        setTrips(tripsData)
      } catch (error) {
        console.error("Error loading trips:", error)
        // Don't show error on home page, just use empty array
      } finally {
        setTripsLoading(false)
      }
    }
    
    loadTrips()
  }, [])

  const galleryImages = [
    "/1.webp",
    "/3.webp",
    "/2.webp",
    "/4.jpeg",
    "/5.jpeg",
  ]

  return (
    <main className="min-h-[100dvh] overflow-x-clip bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-950/60 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 font-bold tracking-tight">
            <Image src="/jastipdigw.png" alt="JastipdiGW" width={48} height={48} className="rounded-sm sm:w-16 sm:h-16" />
            <span className="text-lg sm:text-xl md:text-2xl">JastipdiGW</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/jastip-app" className="whitespace-nowrap rounded px-1 py-3 text-sm font-medium text-slate-200 hover:text-white sm:px-2">For sellers</Link>
            <Button
              size="icon"
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-xl transition-all duration-300 w-10 h-10 sm:w-12 sm:h-12"
              aria-label="Login"
              onClick={() => router.push("/login")}
            >
              <LogIn className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          </div>
        </div>
      </header>
      <OsakaTripBanner />
      {/* Hero with JSON-LD */}
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'LocalBusiness',
            name: 'JastipdiGW',
            url: 'https://jastipdigw.com',
            description:
              'Jastip personal shopping between Indonesia and Japan, plus checkout from Japanese marketplaces. Fast, safe and transparent.',
            areaServed: ['Indonesia', 'Japan'],
            logo: 'https://jastipdigw.gorillaworkout.id/jastipdigw.png',
            image: 'https://jastipdigw.gorillaworkout.id/jastipdigw.png',
            sameAs: [
              'https://www.instagram.com/jastipdigw/',
              'https://wa.me/6287700600208',
              'https://www.facebook.com/bayu.darmawan02/',
            ],
          }),
        }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-40" aria-hidden>
          <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-blue-600 blur-3xl" />
          <div className="absolute top-1/2 -right-24 h-72 w-72 rounded-full bg-indigo-500 blur-3xl" />
        </div>
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-16 sm:py-20 md:py-24 lg:py-32 relative">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">Fast, safe and transparent jastip from Japan</h1>
            <p className="mt-4 text-slate-300 text-sm sm:text-base md:text-lg">We bring your items from Japan to Indonesia and back, or check out from Japanese marketplaces for you. Honest prices, regular WhatsApp updates and careful delivery.</p>
            <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row gap-3">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto mobile-button" asChild>
                <a href="https://wa.me/6287700600208" target="_blank" rel="noopener noreferrer">
                  Order now <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 pb-12 sm:pb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
            <ShieldCheck className="h-6 w-6 text-blue-400" />
            <h3 className="mt-3 font-semibold">Safe & trusted</h3>
            <p className="mt-2 text-slate-300 text-sm">Safe payment, a clear process and open communication at every step.</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
            <Clock className="h-6 w-6 text-blue-400" />
            <h3 className="mt-3 font-semibold">Fast & on time</h3>
            <p className="mt-2 text-slate-300 text-sm">Realistic time estimates and a personal WhatsApp update at each stage.</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
            <Sparkles className="h-6 w-6 text-blue-400" />
            <h3 className="mt-3 font-semibold">Both directions (ID ⇄ JP)</h3>
            <p className="mt-2 text-slate-300 text-sm">Items from Indonesia → Japan and back. Checkout from Japanese marketplaces is available too.</p>
          </div>
        </div>
      </section>

          {/* Brands we can buy */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <h2 className="text-2xl font-bold mb-4">Brands we can buy for you</h2>
        <div
          className="relative rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
          onMouseEnter={() => {
            if (brandsTimerRef.current) clearInterval(brandsTimerRef.current)
          }}
          onMouseLeave={() => {
            if (brandsApi) {
              brandsTimerRef.current = setInterval(() => brandsApi.scrollNext(), 2500)
            }
          }}
        >
          <Carousel
            setApi={setBrandsApi}
            className="px-10 sm:px-12"
            opts={{ loop: true, align: "start", containScroll: "trimSnaps", slidesToScroll: 1, skipSnaps: false }}
          >
            <CarouselContent className="items-center">
              {[
                { name: "Nike", logo: "https://cdn.simpleicons.org/nike/111111" },
                { name: "Adidas", logo: "https://cdn.simpleicons.org/adidas/111111" },
                { name: "Coach", logo: "/coach.jpg" },
                { name: "Uniqlo", logo: "/uniqlo.jpg" },
                { name: "GU", logo: "/gu.jpg" },
                { name: "MUJI", logo: "/brands/muji.svg" },
                { name: "ZARA", logo: "https://cdn.simpleicons.org/zara/111111" },
                { name: "Onitsuka Tiger", logo: "/onitsuka.jpg" },
                { name: "New Balance", logo: "https://cdn.simpleicons.org/newbalance/BE0027" },
                { name: "Converse Japan", logo: "/converse.jpg" },
                { name: "Porter Yoshida", logo: "/porter.jpg" },
                { name: "Sanrio", logo: "/sanrio.jpeg" },
                { name: "Shiseido", logo: "/shiseido.jpg" },
                { name: "Senka", logo: "/senka.jpg" },
                { name: "Hada Labo", logo: "/hadalabo.jpg" },
              
                { name: "Pokémon Center", logo: "/pokemon.jpg" },
                { name: "Nintendo", logo: "https://upload.wikimedia.org/wikipedia/commons/0/0d/Nintendo.svg" },
              ].map((b) => (
                <CarouselItem key={b.name} className="basis-1/2 sm:basis-1/3 md:basis-1/5 lg:basis-1/6">
                  <div className="h-16 md:h-20 flex items-center justify-center rounded-xl border border-slate-800 bg-white px-3">
                    <img
                      src={b.logo}
                      alt={b.name}
                      className="max-h-10 md:max-h-12 object-contain"
                      crossOrigin="anonymous"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget as HTMLImageElement
                        target.style.display = 'none'
                        const sibling = target.nextElementSibling as HTMLElement | null
                        if (sibling) sibling.classList.remove('hidden')
                      }}
                    />
                    <span className="hidden text-black text-sm font-semibold">{b.name}</span>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="hidden sm:flex left-1 right-auto bg-slate-900/70 border-slate-700 hover:bg-slate-900" />
            <CarouselNext className="hidden sm:flex right-1 left-auto bg-slate-900/70 border-slate-700 hover:bg-slate-900" />
          </Carousel>
        </div>
      </section>
      
      {/* How it works */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <h2 className="text-2xl font-bold">How it works</h2>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-lg border border-slate-800 p-6 bg-slate-900/40">
            <span className="text-blue-400 font-semibold">01</span>
            <h3 className="mt-2 font-semibold">Send the details</h3>
            <p className="text-slate-300 text-sm">Send the link or product you want, with its specifications and quantity.</p>
          </div>
          <div className="rounded-lg border border-slate-800 p-6 bg-slate-900/40">
            <span className="text-blue-400 font-semibold">02</span>
            <h3 className="mt-2 font-semibold">Confirm & check out</h3>
            <p className="text-slate-300 text-sm">We calculate the cost, confirm with you, then check out from Japan.</p>
          </div>
          <div className="rounded-lg border border-slate-800 p-6 bg-slate-900/40">
            <span className="text-blue-400 font-semibold">03</span>
            <h3 className="mt-2 font-semibold">Ship to Indonesia</h3>
            <p className="text-slate-300 text-sm">Safe packing and careful delivery to your door.</p>
          </div>
        </div>
      </section>

      {/* Kalkulator fee dan form order */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <FeeCalculator />
          <OrderForm />
        </div>
      </section>

      {/* List Keberangkatanku */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">Departures</h2>
          {/* <Button 
            variant="outline" 
            className="border-blue-600 text-blue-400 hover:bg-blue-600 hover:text-white"
            asChild
          >
            <a href="https://wa.me/6287700600208?text=Halo%20saya%20ingin%20tanya%20tentang%20jadwal%20keberangkatan" target="_blank" rel="noopener noreferrer">
              Tanya Jadwal
            </a>
          </Button> */}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <OsakaTripCard />
          {tripsLoading ? (
            // Loading skeleton
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-slate-700 bg-slate-900/50 p-6 animate-pulse">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-slate-600 rounded-full" />
                    <div className="h-4 w-20 bg-slate-600 rounded" />
                  </div>
                  <div className="h-4 w-24 bg-slate-600 rounded" />
                </div>
                
                <div className="mb-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-slate-600 rounded-full" />
                    <div className="space-y-2">
                      <div className="h-5 w-32 bg-slate-600 rounded" />
                      <div className="h-4 w-24 bg-slate-600 rounded" />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="h-4 w-20 bg-slate-600 rounded" />
                      <div className="h-4 w-24 bg-slate-600 rounded" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="h-4 w-16 bg-slate-600 rounded" />
                      <div className="h-4 w-24 bg-slate-600 rounded" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="h-4 w-16 bg-slate-600 rounded" />
                      <div className="h-4 w-16 bg-slate-600 rounded" />
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : trips.length > 0 ? (
            trips.map((trip) => {
              const getStatusInfo = (status: string) => {
                switch (status) {
                  case 'upcoming':
                    return { label: 'Upcoming', color: 'text-green-400', bgColor: 'bg-green-400', pulse: true };
                  case 'planning':
                    return { label: 'Planning', color: 'text-yellow-400', bgColor: 'bg-yellow-400', pulse: false };
                  case 'completed':
                    return { label: 'Completed', color: 'text-slate-400', bgColor: 'bg-slate-400', pulse: false };
                  default:
                    return { label: status, color: 'text-slate-400', bgColor: 'bg-slate-400', pulse: false };
                }
              };

              const calculateDuration = (departureDate: string, returnDate: string) => {
                const start = new Date(departureDate);
                const end = new Date(returnDate);
                const diffTime = Math.abs(end.getTime() - start.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return diffDays;
              };

              const formatDate = (dateString: string) => {
                const date = new Date(dateString);
                return date.toLocaleDateString('en-GB', { 
                  day: 'numeric', 
                  month: 'long', 
                  year: 'numeric' 
                });
              };

              const statusInfo = getStatusInfo(trip.status);
              const duration = calculateDuration(trip.departureDate, trip.returnDate);
              const isUpcoming = trip.status === 'upcoming';
              const isCompleted = trip.status === 'completed';

              return (
                <div 
                  key={trip.id}
                  className={`rounded-xl border p-6 relative overflow-hidden ${
                    isUpcoming 
                      ? 'border-blue-600/30 bg-gradient-to-br from-blue-600/10 to-indigo-600/10' 
                      : isCompleted 
                        ? 'border-slate-700 bg-slate-900/50'
                        : 'border-slate-700 bg-slate-900/50'
                  }`}
                >
                  {isUpcoming && (
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/20 rounded-full -translate-y-16 translate-x-16 blur-2xl" />
                  )}
                  
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 ${statusInfo.bgColor} rounded-full ${statusInfo.pulse ? 'animate-pulse' : ''}`} />
                        <span className={`text-sm font-medium ${statusInfo.color}`}>{statusInfo.label}</span>
                      </div>
                      <div className={`text-xs px-2 py-1 rounded-full ${
                        isUpcoming 
                          ? 'text-blue-400 bg-blue-600/20' 
                          : 'text-slate-400 bg-slate-700'
                      }`}>
                        {new Date(trip.departureDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                      </div>
                    </div>
                    
                    <div className="mb-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          isUpcoming ? 'bg-blue-600/20' : 'bg-slate-700'
                        }`}>
                          <svg className={`w-5 h-5 ${
                            isUpcoming ? 'text-blue-400' : 'text-slate-400'
                          }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                          </svg>
                        </div>
                        <div>
                          <h3 className="font-semibold text-white">{trip.title}</h3>
                          <p className="text-sm text-slate-300">{trip.route}</p>
                        </div>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Departs:</span>
                          <span className="text-white font-medium">{formatDate(trip.departureDate)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Returns:</span>
                          <span className="text-white font-medium">{formatDate(trip.returnDate)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Duration:</span>
                          <span className={`font-medium ${isUpcoming ? 'text-blue-400' : 'text-slate-400'}`}>
                            {plural(duration, "day")}
                          </span>
                        </div>
                        {trip.orderDeadline && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Order deadline:</span>
                            <span className="text-white font-medium">{formatDate(trip.orderDeadline)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {trip.description && (
                      <div className="mb-3 text-sm text-slate-300">
                        {trip.description}
                      </div>
                    )}
                    
                    {trip.notes && (
                      <div className="text-xs text-slate-400">
                        <span className="text-blue-400">📝</span> {trip.notes}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 bg-slate-700 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">No trips yet</h3>
              <p className="text-slate-400 text-sm">
                There are no scheduled departures right now.
              </p>
            </div>
          )}
        </div>

        <div className="mt-8 text-center">
          <p className="text-slate-400 text-sm mb-4">
            Want the latest departure schedule, or have a question about a trip?
          </p>
          <Button className="bg-blue-600 hover:bg-blue-700 text-white" asChild>
            <a href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20the%20departure%20schedule%20and%20place%20a%20jastip%20order" target="_blank" rel="noopener noreferrer">
              Ask about dates & order now
            </a>
          </Button>
        </div>
      </section>

      <ProductCatalog />
      {/* Proof Gallery */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
      
        <div
          className="relative rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
          onMouseEnter={() => {
            if (autoTimerRef.current) clearInterval(autoTimerRef.current)
          }}
          onMouseLeave={() => {
            if (carouselApi) {
              autoTimerRef.current = setInterval(() => carouselApi.scrollNext(), 3000)
            }
          }}
        >
          <Carousel setApi={setCarouselApi} className="px-8" opts={{ loop: true, align: "center" }}>
            <CarouselContent>
              {galleryImages.map((src, idx) => (
                <CarouselItem key={`${src}-${idx}`} className="basis-full sm:basis-1/2 md:basis-1/3">
                  <div className="relative aspect-[3/4] w-full max-w-sm mx-auto overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                    <Image src={src} alt={`Delivery proof ${idx + 1}`} fill className="object-cover" priority={idx === 0} />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="hidden sm:flex left-1 right-auto bg-slate-900/70 border-slate-700 hover:bg-slate-900" />
            <CarouselNext className="hidden sm:flex right-1 left-auto bg-slate-900/70 border-slate-700 hover:bg-slate-900" />
          </Carousel>
        </div>
      </section>

      {/* Learn & Join */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 md:p-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h2 className="text-2xl font-bold">Learn jastip & become a jastiper</h2>
              <p className="mt-3 text-slate-300">
                Want to learn how to run a jastip business from scratch, or join our network as a jastiper? We provide guides, calculation templates and mentoring so you can start quickly and work safely.
              </p>
              <ul className="mt-4 space-y-2 text-slate-300 text-sm">
                <li className="flex items-start gap-2"><Sparkles className="h-4 w-4 text-blue-400 mt-0.5" /> Basic to advanced material (sourcing, pricing, workflow)</li>
                <li className="flex items-start gap-2"><Sparkles className="h-4 w-4 text-blue-400 mt-0.5" /> Templates for profit, shipping costs and period management</li>
                <li className="flex items-start gap-2"><Sparkles className="h-4 w-4 text-blue-400 mt-0.5" /> Group access & order opportunities as a jastiper</li>
              </ul>
            </div>
            <div className="flex w-full md:items-end md:justify-end">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white w-full md:w-auto" asChild>
                <a href="https://wa.me/6287700600208" target="_blank" rel="noopener noreferrer">
                  Become a jastiper <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Safety */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 md:p-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-green-600/30 bg-green-600/10 px-3 py-1 text-xs text-green-400">
                <span className="inline-block size-1.5 rounded-full bg-green-400" />
                No scams • Transparent
              </div>
              <h2 className="mt-3 text-2xl font-bold">Safety & transparency</h2>
              <p className="mt-2 text-slate-300 text-sm">
                We work professionally and openly. Every transaction has proof, and we message you the order status on WhatsApp at each stage. We never ask for OTP codes or any sensitive data.
              </p>
              <ul className="mt-4 space-y-2 text-slate-300 text-sm">
                <li className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-blue-400 mt-0.5" /> Payment & delivery proof provided</li>
                <li className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-blue-400 mt-0.5" /> Clear communication, realistic estimates</li>
                <li className="flex items-start gap-2"><ShieldCheck className="h-4 w-4 text-blue-400 mt-0.5" /> We never ask for OTPs / secret data</li>
              </ul>
              <div className="mt-5">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white" asChild>
                  <a href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20confirm%20a%20payment" target="_blank" rel="noopener noreferrer">
                    Ask/verify on WhatsApp <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
            <div>
              <div className="rounded-xl border border-slate-700 bg-slate-950 p-5">
                <div className="text-xs text-slate-400">Pay only to the account in the name of</div>
                <div className="mt-1 text-lg font-semibold">Bayu Darmawan</div>
                <div className="mt-4 grid grid-cols-1 gap-3 text-sm">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                    <div className="text-slate-400">Payment methods</div>
                    <div className="mt-1 text-slate-200">Bank transfer / e-wallet</div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                    <div className="text-slate-400">Confirmation</div>
                    <div className="mt-1 text-slate-200">Send proof of transfer on WhatsApp</div>
                  </div>
                </div>
                <p className="mt-4 text-xs text-slate-400">Note: do not pay to any name other than the one above.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Join Group Live Shopping */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-indigo-600/15 to-blue-600/15 p-8 md:p-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <h2 className="text-2xl font-bold">Join the jastip group (live shopping)</h2>
              <p className="mt-3 text-slate-300 text-sm">
                Follow live shopping during the current period, see item updates in real time and get priority offers. We only share official links here.
              </p>
              <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-300 text-sm">
                <li className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">Quick stock & discount alerts</li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">Live photo/video updates</li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">Direct Q&A with the admin</li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">Estimate & delivery info</li>
              </ul>
              <div className="mt-6">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white" asChild>
                  <a href="https://chat.whatsapp.com/EgdUCttb8r68vylNdW5OX1?mode=ems_copy_c" target="_blank" rel="noopener noreferrer">
                    Join the WhatsApp group <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              </div>
              <p className="mt-3 text-xs text-slate-400">Note: the group link may change each period to keep it safe.</p>
            </div>
            <div className="hidden md:block">
              <div className="relative h-56 md:h-64 rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(59,130,246,0.35),transparent_45%),radial-gradient(ellipse_at_bottom_left,rgba(99,102,241,0.35),transparent_40%)]" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-sm text-slate-400">Preview</div>
                    <div className="mt-1 text-xl font-semibold">Live shopping period</div>
                    <div className="mt-2 text-slate-400 text-xs">Items, prices and status are updated during the live session</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 pb-24">
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 p-8 md:p-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold">Ready to order from Japan?</h3>
              <p className="text-slate-300">Send us the details of the items you want and we will handle them from Japan.</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white" asChild>
                <a href="https://wa.me/6287700600208" target="_blank" rel="noopener noreferrer">
                  Start your order
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950/50 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-12">
          {/* Main Footer Content */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Company Info */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <Image src="/jastipdigw.png" alt="JastipdiGW" width={48} height={48} className="rounded-lg" />
                <span className="text-xl font-bold">JastipdiGW</span>
              </div>
              <p className="text-slate-300 text-sm mb-4">
                Jastip personal shopping from Japan to Indonesia and back. Safe, trusted and transparent, with years of experience.
              </p>
              <div className="flex items-center gap-4">
                <a
                  href="https://www.facebook.com/bayu.darmawan02/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="group inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-800 hover:bg-blue-600 transition-all duration-300 hover:scale-110"
                >
                  <img
                    src="https://cdn.simpleicons.org/facebook/ffffff"
                    alt="Facebook"
                    className="h-5 w-5 opacity-80 group-hover:opacity-100 transition"
                  />
                </a>
                <a
                  href="https://wa.me/6287700600208"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="group inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-800 hover:bg-green-600 transition-all duration-300 hover:scale-110"
                >
                  <img
                    src="https://cdn.simpleicons.org/whatsapp/ffffff"
                    alt="WhatsApp"
                    className="h-5 w-5 opacity-80 group-hover:opacity-100 transition"
                  />
                </a>
                <a
                  href="https://www.instagram.com/jastipdigw/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="group inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-800 hover:bg-pink-600 transition-all duration-300 hover:scale-110"
                >
                  <img
                    src="https://cdn.simpleicons.org/instagram/ffffff"
                    alt="Instagram"
                    className="h-5 w-5 opacity-80 group-hover:opacity-100 transition"
                  />
                </a>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="font-semibold text-white mb-4">Services</h3>
              <ul className="space-y-2 text-sm text-slate-300">
                <li>
                  <a 
                    href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20the%20Japan%20jastip%20service" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="hover:text-blue-400 transition-colors flex items-center gap-2 group"
                  >
                    <span>Japan jastip</span>
                    <svg className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </li>
                <li>
                  <a 
                    href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20the%20Japanese%20marketplace%20checkout%20service" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="hover:text-blue-400 transition-colors flex items-center gap-2 group"
                  >
                    <span>Marketplace checkout</span>
                    <svg className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </li>
                <li>
                  <a 
                    href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20Indonesia%20%E2%87%84%20Japan%20delivery" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="hover:text-blue-400 transition-colors flex items-center gap-2 group"
                  >
                    <span>ID ⇄ JP delivery</span>
                    <svg className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </li>
                <li>
                  <a 
                    href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20the%20live%20shopping%20service" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="hover:text-blue-400 transition-colors flex items-center gap-2 group"
                  >
                    <span>Live shopping</span>
                    <svg className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </li>
                <li>
                  <a 
                    href="/jastipers"
                    className="hover:text-blue-400 transition-colors flex items-center gap-2 group"
                  >
                    <span>Jastiper list</span>
                    <svg className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </li>
              </ul>
            </div>

            {/* Contact Info */}
            <div>
              <h3 className="font-semibold text-white mb-4">Contact</h3>
              <ul className="space-y-2 text-sm text-slate-300">
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                  <a href="https://wa.me/6287700600208" target="_blank" rel="noopener noreferrer" className="hover:text-blue-400 transition-colors">
                    +62 877-0060-0208
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                  <span>Bayu Darmawan</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                  <span>Admin JastipdiGW</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Footer */}
          <div className="pt-8 border-t border-slate-800">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="text-slate-400 text-sm">
                © {year} JastipdiGW. All rights reserved.
              </div>
              <div className="flex items-center gap-6 text-sm text-slate-400">
                <a href="/privacy" className="hover:text-blue-400 transition-colors">
                  Privacy Policy
                </a>
                <a href="/terms" className="hover:text-blue-400 transition-colors">
                  Terms of Service
                </a>
                <a href="/faq" className="hover:text-blue-400 transition-colors">
                  FAQ
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
