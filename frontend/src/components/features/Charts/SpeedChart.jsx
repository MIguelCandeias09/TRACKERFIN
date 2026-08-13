import { useState, useMemo, useRef, useCallback } from 'react'
import { format } from 'date-fns'
import { pt } from 'date-fns/locale'
import { formatSpeed } from '../../../utils/formatters'

const CHART_PADDING = { top: 20, right: 16, bottom: 32, left: 48 }
const MAX_POINTS = 120

/**
 * SVG-based speed chart. Renders an area + line chart with interactive
 * hover tooltip. No external charting library — pure SVG.
 */
function SpeedChart({ trackingPoints = [], className = '' }) {
  const svgRef = useRef(null)
  const [hover, setHover] = useState(null) // { index, x, y }

  // Downsample and extract data
  const { points, maxSpeed, minTime, maxTime } = useMemo(() => {
    if (trackingPoints.length === 0) return { points: [], maxSpeed: 0, minTime: 0, maxTime: 0 }

    let sampled = trackingPoints
    if (sampled.length > MAX_POINTS) {
      // Bucket averaging
      const bucketSize = Math.ceil(sampled.length / MAX_POINTS)
      const buckets = []
      for (let i = 0; i < sampled.length; i += bucketSize) {
        const slice = sampled.slice(i, i + bucketSize)
        const avgSpeed = slice.reduce((s, p) => s + (p.speed || 0), 0) / slice.length
        const midPoint = slice[Math.floor(slice.length / 2)]
        buckets.push({
          speed: avgSpeed,
          time: new Date(midPoint.recordedAt).getTime(),
        })
      }
      sampled = buckets
    } else {
      sampled = sampled.map((p) => ({
        speed: p.speed || 0,
        time: new Date(p.recordedAt).getTime(),
      }))
    }

    const max = Math.max(...sampled.map((p) => p.speed), 1)
    return {
      points: sampled,
      maxSpeed: max,
      minTime: sampled[0]?.time || 0,
      maxTime: sampled[sampled.length - 1]?.time || 0,
    }
  }, [trackingPoints])

  // Map data to SVG coordinates
  const toSvg = useCallback(
    (index, width, height) => {
      if (points.length <= 1) return { x: CHART_PADDING.left, y: height - CHART_PADDING.bottom }
      const plotW = width - CHART_PADDING.left - CHART_PADDING.right
      const plotH = height - CHART_PADDING.top - CHART_PADDING.bottom
      const x = CHART_PADDING.left + (index / (points.length - 1)) * plotW
      const y = CHART_PADDING.top + plotH - (points[index].speed / maxSpeed) * plotH
      return { x, y }
    },
    [points, maxSpeed]
  )

  const handleMouseMove = useCallback(
    (e) => {
      const svg = svgRef.current
      if (!svg || points.length === 0) return
      const rect = svg.getBoundingClientRect()
      const mouseX = e.clientX - rect.left
      const width = rect.width
      const plotW = width - CHART_PADDING.left - CHART_PADDING.right
      const relX = mouseX - CHART_PADDING.left
      const ratio = Math.max(0, Math.min(1, relX / plotW))
      const index = Math.round(ratio * (points.length - 1))
      const { x, y } = toSvg(index, width, rect.height)
      setHover({ index, x, y })
    },
    [points, toSvg]
  )

  const handleMouseLeave = useCallback(() => setHover(null), [])

  if (points.length === 0) {
    return (
      <div className={`flex items-center justify-center h-48 bg-gray-50 rounded-lg ${className}`}>
        <p className="text-sm text-gray-400">Sem dados de velocidade.</p>
      </div>
    )
  }

  // Build SVG path strings
  const viewBox = '0 0 600 200'
  const W = 600
  const H = 200
  const plotBottom = H - CHART_PADDING.bottom

  const linePoints = points.map((_, i) => toSvg(i, W, H))
  const linePath = linePoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${linePoints[linePoints.length - 1].x.toFixed(1)},${plotBottom} L${linePoints[0].x.toFixed(1)},${plotBottom} Z`

  // Y-axis labels
  const yLabels = [0, maxSpeed / 2, maxSpeed]
  const yPositions = yLabels.map((v) => CHART_PADDING.top + (H - CHART_PADDING.top - CHART_PADDING.bottom) - (v / maxSpeed) * (H - CHART_PADDING.top - CHART_PADDING.bottom))

  // X-axis labels
  const xLabels = minTime !== maxTime
    ? [
        { time: minTime, x: CHART_PADDING.left },
        { time: minTime + (maxTime - minTime) / 2, x: CHART_PADDING.left + (W - CHART_PADDING.left - CHART_PADDING.right) / 2 },
        { time: maxTime, x: W - CHART_PADDING.right },
      ]
    : [{ time: minTime, x: W / 2 }]

  // Hover data
  const hoverPoint = hover ? points[hover.index] : null
  const hoverSvg = hover ? toSvg(hover.index, W, H) : null

  return (
    <div className={`relative ${className}`}>
      <svg
        ref={svgRef}
        viewBox={viewBox}
        className="w-full h-full"
        preserveAspectRatio="none"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ minHeight: '192px' }}
      >
        <defs>
          <linearGradient id="speedAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yPositions.map((y, i) => (
          <line
            key={i}
            x1={CHART_PADDING.left}
            y1={y}
            x2={W - CHART_PADDING.right}
            y2={y}
            stroke="#e5e7eb"
            strokeWidth="0.5"
            strokeDasharray={i === 0 ? 'none' : '4 3'}
          />
        ))}

        {/* Area fill */}
        <path d={areaPath} fill="url(#speedAreaGrad)" />

        {/* Line */}
        <path d={linePath} fill="none" stroke="#0891b2" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {/* Y-axis labels */}
        {yLabels.map((v, i) => (
          <text
            key={i}
            x={CHART_PADDING.left - 8}
            y={yPositions[i] + 4}
            textAnchor="end"
            fontSize="10"
            fill="#9ca3af"
            fontFamily="monospace"
          >
            {v.toFixed(0)}
          </text>
        ))}

        {/* X-axis labels */}
        {xLabels.map((l, i) => (
          <text
            key={i}
            x={l.x}
            y={H - 8}
            textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}
            fontSize="10"
            fill="#9ca3af"
            fontFamily="monospace"
          >
            {format(new Date(l.time), 'HH:mm', { locale: pt })}
          </text>
        ))}

        {/* Hover vertical line + dot */}
        {hoverSvg && (
          <>
            <line
              x1={hoverSvg.x}
              y1={CHART_PADDING.top}
              x2={hoverSvg.x}
              y2={plotBottom}
              stroke="#06b6d4"
              strokeWidth="1"
              strokeDasharray="3 2"
              opacity="0.5"
            />
            <circle cx={hoverSvg.x} cy={hoverSvg.y} r="4" fill="#0891b2" stroke="white" strokeWidth="2" />
          </>
        )}

        {/* Transparent overlay for mouse events */}
        <rect
          x={CHART_PADDING.left}
          y={CHART_PADDING.top}
          width={W - CHART_PADDING.left - CHART_PADDING.right}
          height={H - CHART_PADDING.top - CHART_PADDING.bottom}
          fill="transparent"
          style={{ cursor: 'crosshair' }}
        />
      </svg>

      {/* Hover tooltip */}
      {hoverPoint && hover && (
        <div
          className="absolute pointer-events-none bg-gray-900 text-white px-2.5 py-1.5 rounded-lg text-xs shadow-lg z-20"
          style={{
            left: `${(hover.x / W) * 100}%`,
            top: `${(hover.y / H) * 100}%`,
            transform: 'translate(-50%, -130%)',
          }}
        >
          <span className="font-bold font-mono">{formatSpeed(hoverPoint.speed)}</span>
          <span className="text-gray-400 ml-1.5">
            {format(new Date(hoverPoint.time), 'HH:mm:ss', { locale: pt })}
          </span>
        </div>
      )}

      {/* Y-axis unit label */}
      <div className="absolute top-1 left-1 text-[9px] text-gray-400 font-mono">km/h</div>
    </div>
  )
}

export default SpeedChart
