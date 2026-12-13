import { useEffect, useRef } from "react"

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  hue: "ember" | "ash"
  alpha: number
}

export default function AmbientBloodCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches

    let width = 0
    let height = 0
    let raf = 0
    const pointer = { x: -9999, y: -9999, active: false }

    const particles: Particle[] = []
    const COUNT = 44

    function resize() {
      if (!canvas) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function seedParticles() {
      particles.length = 0
      for (let i = 0; i < COUNT; i++) {
        particles.push({
          x: Math.random() * (width || 1200),
          y: Math.random() * (height || 700),
          vx: (Math.random() - 0.5) * 0.28,
          vy: (Math.random() - 0.5) * 0.24,
          radius: i % 5 === 0 ? 3.4 : 1.6 + Math.random() * 1.4,
          hue: i % 4 === 0 ? "ember" : "ash",
          alpha: i % 4 === 0 ? 0.55 : 0.22,
        })
      }
    }

    function drawFrame() {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)

      // Subtle ember core glow near lower center
      const grad = ctx.createRadialGradient(
        width * 0.72,
        height * 0.38,
        10,
        width * 0.72,
        height * 0.38,
        Math.max(width, height) * 0.45,
      )
      grad.addColorStop(0, "rgba(255, 77, 0, 0.14)")
      grad.addColorStop(0.5, "rgba(255, 77, 0, 0.03)")
      grad.addColorStop(1, "rgba(0, 0, 0, 0)")
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        if (!reducedMotion) {
          p.x += p.vx
          p.y += p.vy
          if (p.x < -20) p.x = width + 20
          if (p.x > width + 20) p.x = -20
          if (p.y < -20) p.y = height + 20
          if (p.y > height + 20) p.y = -20

          if (pointer.active) {
            const dx = pointer.x - p.x
            const dy = pointer.y - p.y
            const dist = Math.hypot(dx, dy)
            if (dist < 180 && dist > 1) {
              p.x -= (dx / dist) * 0.35
              p.y -= (dy / dist) * 0.35
            }
          }
        }

        // Subtle connecting vectors
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]
          const dist = Math.hypot(p.x - q.x, p.y - q.y)
          if (dist < 135) {
            const lineAlpha = (1 - dist / 135) * 0.12
            ctx.strokeStyle =
              p.hue === "ember" || q.hue === "ember"
                ? `rgba(255, 92, 34, ${lineAlpha})`
                : `rgba(230, 230, 230, ${lineAlpha * 0.7})`
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.stroke()
          }
        }

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fillStyle =
          p.hue === "ember"
            ? `rgba(255, 77, 0, ${p.alpha})`
            : `rgba(230, 230, 230, ${p.alpha})`
        ctx.fill()
      }
    }

    function tick() {
      drawFrame()
      if (!reducedMotion) {
        raf = window.requestAnimationFrame(tick)
      }
    }

    function onMove(event: PointerEvent) {
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      pointer.x = event.clientX - rect.left
      pointer.y = event.clientY - rect.top
      pointer.active = true
    }

    function onLeave() {
      pointer.active = false
    }

    resize()
    seedParticles()
    tick()

    window.addEventListener("resize", resize)
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerleave", onLeave)

    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerleave", onLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}
