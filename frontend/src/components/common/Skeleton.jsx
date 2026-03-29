/**
 * Skeleton loading placeholder with shimmer animation.
 * Variants: text, card, chart, map, circle
 */
function Skeleton({ variant = 'text', className = '', count = 1 }) {
  const base = 'skeleton'

  const variants = {
    text: `${base} h-4 w-full`,
    'text-sm': `${base} h-3 w-3/4`,
    card: `${base} h-32 w-full rounded-xl`,
    chart: `${base} h-48 w-full rounded-xl`,
    map: `${base} h-80 w-full rounded-xl`,
    circle: `${base} w-10 h-10 rounded-full`,
    stat: `${base} h-24 w-full rounded-xl`,
  }

  const cls = variants[variant] || variants.text

  if (count === 1) {
    return <div className={`${cls} ${className}`} />
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={cls} />
      ))}
    </div>
  )
}

export default Skeleton
