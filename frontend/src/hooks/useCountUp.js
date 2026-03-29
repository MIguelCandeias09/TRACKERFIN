import { useState, useEffect, useRef } from 'react'

/**
 * Animates a number from 0 to `target` over `duration` ms.
 * Returns the current animated value as a string (formatted with `format` fn).
 */
export default function useCountUp(target, { duration = 600, format = (v) => v.toString() } = {}) {
  const [value, setValue] = useState(0)
  const rafRef = useRef(null)
  const startRef = useRef(null)

  useEffect(() => {
    if (target === 0 || target == null) {
      setValue(0)
      return
    }

    const numTarget = typeof target === 'string' ? parseFloat(target) : target
    if (isNaN(numTarget)) {
      setValue(target)
      return
    }

    startRef.current = null

    const step = (timestamp) => {
      if (!startRef.current) startRef.current = timestamp
      const elapsed = timestamp - startRef.current
      const progress = Math.min(elapsed / duration, 1)
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(eased * numTarget)

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        setValue(numTarget)
      }
    }

    rafRef.current = requestAnimationFrame(step)

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [target, duration])

  const numValue = typeof value === 'number' ? value : 0
  return format(numValue)
}
