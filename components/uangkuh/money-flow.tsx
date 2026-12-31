"use client"

import { useEffect, useRef } from "react"
import type { BudgetLevel } from "./plans"
import { RollingMoney } from "./rolling-money"
import { categoryLabel } from "./shared"

const ROW_HEIGHT = 56
const MAX_ROW_BAND = 40
const MAX_SOURCE = 190
const MIN_BAND = 1.5
const PARTICLES_WIDE = 150
const PARTICLES_NARROW = 70
const BURST_SIZE = 28
const COLOR_STEPS = 16
// Sama dengan --in, --out, --near, dan --over; canvas butuh angka RGB untuk mencampur warna
const FROM = [87, 220, 255]
const TO: Record<BudgetLevel, number[]> = { ok: [255, 111, 156], near: [255, 192, 77], over: [255, 85, 51] }

const mix = (level: BudgetLevel, t: number) => FROM.map((c, i) => Math.round(c + (TO[level][i] - c) * t)).join(",")
const particleColors = (level: BudgetLevel) => Array.from({ length: COLOR_STEPS }, (_, i) => `rgb(${mix(level, i / (COLOR_STEPS - 1))})`)
const PARTICLE_COLORS = { ok: particleColors("ok"), near: particleColors("near"), over: particleColors("over") }

export interface FlowPulse {
  id: number
  category: string
}

interface MoneyFlowProps {
  items: [name: string, amount: number][]
  levels: Record<string, BudgetLevel>
  selected: string
  pulse: FlowPulse | null
  onSelect: (name: string) => void
}

interface Band {
  name: string
  share: number
  row: number
  light: number
}

interface Particle {
  band: string
  t: number
  speed: number
  lane: number
  size: number
  burst: boolean
}

export function MoneyFlow({ items, levels, selected, pulse, onSelect }: MoneyFlowProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rowRefs = useRef(new Map<string, HTMLButtonElement>())
  const latest = useRef({ items, levels, selected, pulse })
  const redraw = useRef<() => void>(() => {})
  const total = items.reduce((sum, [, amount]) => sum + amount, 0)

  useEffect(() => {
    latest.current = { items, levels, selected, pulse }
    redraw.current()
  }, [items, levels, selected, pulse])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
    const bands = new Map<string, Band>()
    let particles: Particle[] = []
    let handledPulse = latest.current.pulse?.id ?? 0
    let width = 0
    let height = 0
    let frame = 0
    let last = 0
    let visible = true

    const draw = (dt: number) => {
      const { items, levels, selected, pulse } = latest.current
      const total = items.reduce((sum, [, amount]) => sum + amount, 0)
      const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 6)

      items.forEach(([name, amount], row) => {
        const band = bands.get(name) ?? { name, share: 0, row, light: 1 }
        band.share += (amount / total - band.share) * ease
        band.row += (row - band.row) * ease
        band.light += ((selected === "Semua" || selected === name ? 1 : 0.2) - band.light) * ease
        bands.set(name, band)
      })
      for (const name of bands.keys()) if (!items.some(([n]) => n === name)) bands.delete(name)

      ctx.clearRect(0, 0, width, height)
      const source = Math.min(height * 0.55, MAX_SOURCE)
      let top = (height - source) / 2
      const shapes = new Map<string, { y0: number; h0: number; y1: number; h1: number }>()

      ctx.fillStyle = `rgb(${FROM.join(",")})`
      ctx.fillRect(0, top, 3, source)

      for (const band of [...bands.values()].sort((a, b) => a.row - b.row)) {
        const level = levels[band.name] ?? "ok"
        const h0 = Math.max(MIN_BAND, band.share * source)
        const h1 = Math.min(MAX_ROW_BAND, h0)
        const y0 = top + h0 / 2
        const y1 = (band.row + 0.5) * ROW_HEIGHT
        top += band.share * source
        shapes.set(band.name, { y0, h0, y1, h1 })

        const fill = ctx.createLinearGradient(0, 0, width, 0)
        fill.addColorStop(0, `rgba(${mix(level, 0)},${0.34 * band.light})`)
        fill.addColorStop(1, `rgba(${mix(level, 1)},${0.42 * band.light})`)
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.moveTo(3, y0 - h0 / 2)
        ctx.bezierCurveTo(width / 2, y0 - h0 / 2, width / 2, y1 - h1 / 2, width, y1 - h1 / 2)
        ctx.lineTo(width, y1 + h1 / 2)
        ctx.bezierCurveTo(width / 2, y1 + h1 / 2, width / 2, y0 + h0 / 2, 3, y0 + h0 / 2)
        ctx.fill()
        ctx.fillStyle = `rgba(${mix(level, 1)},${band.light})`
        ctx.fillRect(width - 3, y1 - h1 / 2, 3, h1)
      }
      if (reduced.matches) return

      if (pulse && pulse.id !== handledPulse && bands.has(pulse.category)) {
        handledPulse = pulse.id
        for (let i = 0; i < BURST_SIZE; i++) {
          particles.push({ band: pulse.category, t: -Math.random() * 0.45, speed: 1.1, lane: Math.random() - 0.5, size: 2, burst: true })
        }
      }

      const target = width < 200 ? PARTICLES_NARROW : PARTICLES_WIDE
      const counts = new Map<string, number>()
      for (const p of particles) if (!p.burst) counts.set(p.band, (counts.get(p.band) ?? 0) + 1)
      for (const band of bands.values()) {
        const missing = Math.max(1, Math.round(band.share * target)) - (counts.get(band.name) ?? 0)
        for (let i = 0; i < missing; i++) {
          particles.push({ band: band.name, t: Math.random(), speed: 0.1 + Math.random() * 0.12, lane: Math.random() - 0.5, size: Math.random() < 0.3 ? 3 : 2, burst: false })
        }
        if (missing < 0) {
          let extra = -missing
          particles = particles.filter((p) => p.burst || p.band !== band.name || extra-- <= 0)
        }
      }

      particles = particles.filter((p) => {
        const shape = shapes.get(p.band)
        const band = bands.get(p.band)
        if (!shape || !band) return false
        const before = p.t
        p.t += p.speed * dt
        if (p.t >= 1) {
          if (p.burst) {
            if (before < 1) flash(p.band)
            return false
          }
          p.t -= 1
        }
        if (p.t < 0) return true
        const t = p.t
        const k = t * t * (3 - 2 * t)
        const x = width * (1.5 * t * (1 - t) + t * t * t)
        const h = Math.max(4, shape.h0 + (shape.h1 - shape.h0) * k)
        const y = shape.y0 + (shape.y1 - shape.y0) * k + p.lane * h * 0.8
        ctx.globalAlpha = (p.burst ? 1 : 0.85) * band.light
        ctx.fillStyle = p.burst ? "#fff" : PARTICLE_COLORS[levels[p.band] ?? "ok"][Math.min(COLOR_STEPS - 1, Math.floor(t * COLOR_STEPS))]
        ctx.fillRect(x, y - p.size / 2, p.burst ? 7 : p.size, p.size)
        return true
      })
      ctx.globalAlpha = 1
    }

    let flashedAt = 0
    const flash = (name: string) => {
      const now = performance.now()
      if (now - flashedAt < 900) return
      flashedAt = now
      rowRefs.current.get(name)?.animate([{ backgroundColor: "rgba(255,111,156,.55)" }, { backgroundColor: "rgba(255,111,156,0)" }], { duration: 900, easing: "ease-out" })
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      draw(dt)
      frame = requestAnimationFrame(tick)
    }

    // Berhenti saat tidak terlihat atau saat pengguna mengurangi gerakan, supaya hemat baterai
    const update = () => {
      cancelAnimationFrame(frame)
      if (reduced.matches) draw(1)
      else if (visible) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    redraw.current = () => reduced.matches && draw(1)

    const resize = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      height = entry.contentRect.height
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw(0)
    })
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    resize.observe(canvas)
    intersection.observe(canvas)
    reduced.addEventListener("change", update)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      intersection.disconnect()
      reduced.removeEventListener("change", update)
    }
  }, [])

  return (
    <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] min-[360px]:grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <canvas ref={canvasRef} aria-hidden className="block w-full" style={{ height: items.length * ROW_HEIGHT }} />
      <ul>
        {items.map(([name, amount]) => (
          <li key={name}>
            <button
              ref={(el) => {
                if (el) rowRefs.current.set(name, el)
                else rowRefs.current.delete(name)
              }}
              type="button"
              aria-pressed={selected === name}
              onClick={() => onSelect(name)}
              style={{ height: ROW_HEIGHT }}
              className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-r pl-2.5 pr-1 text-left sm:gap-3 sm:px-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${selected === name ? "bg-accent" : ""}`}
            >
              <span className="line-clamp-2 break-words leading-tight">{categoryLabel(name)}</span>
              <span className="text-right leading-tight">
                <span className="block font-semibold"><RollingMoney value={amount} /></span>
                {levels[name] === "over" ? (
                  <span className="text-sm text-[color:var(--over)]">Over budget</span>
                ) : levels[name] === "near" ? (
                  <span className="text-sm text-[color:var(--near)]">Almost used up</span>
                ) : (
                  <span className="text-sm text-muted-foreground">{Math.round((amount / total) * 100)}%</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
