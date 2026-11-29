import { useRef, useEffect, useState } from 'react'

const INACTIVE_POINTER = { x: -9999, y: -9999 }

export default function ParticleLogo() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mousePositionRef = useRef(INACTIVE_POINTER)
  const isTouchingRef = useRef(false)
  const isDarkRef = useRef(true)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const syncTheme = () => {
      isDarkRef.current = document.documentElement.classList.contains('dark')
    }
    syncTheme()

    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    })

    const canvas = canvasRef.current
    if (!canvas) {
      observer.disconnect()
      return
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) {
      observer.disconnect()
      return
    }

    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let cssWidth = canvas.offsetWidth
    let cssHeight = canvas.offsetHeight

    const updateCanvasSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      cssWidth = canvas.offsetWidth
      cssHeight = canvas.offsetHeight
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr))
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr))
      setIsMobile(window.innerWidth < 768)
    }

    updateCanvasSize()

    let particles: {
      x: number
      y: number
      baseX: number
      baseY: number
      sizeScale: number
      scatteredColor: string
      life: number
    }[] = []

    let textImageData: ImageData | null = null

    function createTextImage() {
      if (!ctx || !canvas) return 0

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssWidth, cssHeight)
      ctx.fillStyle = 'white'
      ctx.save()

      let fontSize = isMobile ? 22 : 25
      const text = 'lightningwave'
      ctx.font = `bold ${fontSize}px Inter, sans-serif`
      let textWidth = ctx.measureText(text).width
      const maxWidth = Math.max(1, cssWidth - 8)
      if (textWidth > maxWidth) {
        fontSize = Math.floor(fontSize * (maxWidth / textWidth))
        ctx.font = `bold ${fontSize}px Inter, sans-serif`
        textWidth = ctx.measureText(text).width
      }

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, cssWidth / 2, cssHeight / 2)
      ctx.restore()

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      textImageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      return fontSize
    }

    function createParticle() {
      if (!canvas || !textImageData) return null

      const data = textImageData.data
      for (let attempt = 0; attempt < 100; attempt++) {
        const x = Math.floor(Math.random() * canvas.width)
        const y = Math.floor(Math.random() * canvas.height)

        if (data[(y * canvas.width + x) * 4 + 3] > 128) {
          const isWave = x > canvas.width / 2
          return {
            x,
            y,
            baseX: x,
            baseY: y,
            sizeScale: Math.random() * 0.65 + 0.85,
            scatteredColor: isWave ? '#2563EB' : '#1E40AF',
            life: Math.random() * 140 + 80
          }
        }
      }

      return null
    }

    function createInitialParticles() {
      const targetCount = Math.max(1200, Math.floor(cssWidth * cssHeight * 0.26))
      for (let i = 0; i < targetCount; i++) {
        const particle = createParticle()
        if (particle) particles.push(particle)
      }
    }

    let animationFrameId: number
    let lastTime = 0
    const frameInterval = 1000 / 60

    function animate(currentTime: number) {
      if (!ctx || !canvas) return

      if (currentTime - lastTime < frameInterval) {
        animationFrameId = requestAnimationFrame(animate)
        return
      }
      lastTime = currentTime

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const { x: mouseX, y: mouseY } = mousePositionRef.current
      const maxDistance = 75 * dpr
      const maxMove = 18 * dpr
      const isDark = isDarkRef.current
      const baseColor = isDark ? '#FFFFFF' : '#09090B'
      const themeSizeBoost = isDark ? 0.9 : 1.15

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        const dx = mouseX - p.x
        const dy = mouseY - p.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        if (distance < maxDistance && (isTouchingRef.current || !('ontouchstart' in window))) {
          const force = (maxDistance - distance) / maxDistance
          const angle = Math.atan2(dy, dx)
          p.x = p.baseX - Math.cos(angle) * force * maxMove
          p.y = p.baseY - Math.sin(angle) * force * maxMove
          ctx.fillStyle = p.scatteredColor
        } else {
          p.x += (p.baseX - p.x) * 0.15
          p.y += (p.baseY - p.y) * 0.15
          ctx.fillStyle = baseColor
        }

        const size = p.sizeScale * themeSizeBoost * dpr
        ctx.fillRect(p.x, p.y, size, size)

        p.life--
        if (p.life <= 0) {
          const newParticle = createParticle()
          if (newParticle) {
            particles[i] = newParticle
          } else {
            particles.splice(i, 1)
            i--
          }
        }
      }

      animationFrameId = requestAnimationFrame(animate)
    }

    createTextImage()
    createInitialParticles()
    animationFrameId = requestAnimationFrame(animate)

    const handleResize = () => {
      updateCanvasSize()
      createTextImage()
      particles = []
      createInitialParticles()
    }

    const handleMove = (x: number, y: number) => {
      const rect = canvas.getBoundingClientRect()
      mousePositionRef.current = {
        x: (x - rect.left) * dpr,
        y: (y - rect.top) * dpr
      }
    }

    const handleMouseMove = (e: MouseEvent) => {
      handleMove(e.clientX, e.clientY)
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        e.preventDefault()
        handleMove(e.touches[0].clientX, e.touches[0].clientY)
      }
    }

    const handleTouchStart = () => {
      isTouchingRef.current = true
    }

    const handleTouchEnd = () => {
      isTouchingRef.current = false
      mousePositionRef.current = INACTIVE_POINTER
    }

    const handleMouseLeave = () => {
      if (!('ontouchstart' in window)) {
        mousePositionRef.current = INACTIVE_POINTER
      }
    }

    window.addEventListener('resize', handleResize)
    canvas.addEventListener('mousemove', handleMouseMove)
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false })
    canvas.addEventListener('mouseleave', handleMouseLeave)
    canvas.addEventListener('touchstart', handleTouchStart)
    canvas.addEventListener('touchend', handleTouchEnd)

    return () => {
      window.removeEventListener('resize', handleResize)
      canvas.removeEventListener('mousemove', handleMouseMove)
      canvas.removeEventListener('touchmove', handleTouchMove)
      canvas.removeEventListener('mouseleave', handleMouseLeave)
      canvas.removeEventListener('touchstart', handleTouchStart)
      canvas.removeEventListener('touchend', handleTouchEnd)
      cancelAnimationFrame(animationFrameId)
      observer.disconnect()
    }
  }, [isMobile])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full absolute top-0 left-0 touch-none"
      aria-label="Interactive particle effect with lightningwave logo"
    />
  )
}
